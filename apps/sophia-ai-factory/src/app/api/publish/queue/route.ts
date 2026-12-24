/**
 * GET /api/publish/queue
 * DELETE /api/publish/queue
 *
 * Returns or cancels entries in the current workspace's omnichannel publishing queue
 * (optional `?provider=`, `?videoId=`, `?campaignId=` filters on GET).
 * Auth: session cookie via getCurrentUser() + resolveRequestWorkspace()
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import {
  hasMinimumRole,
  resolveRequestWorkspace,
  verifyWorkspaceAccess,
} from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';

const deleteQueueJobSchema = z.object({
  jobId: z.string().trim().min(1).max(128),
  workspaceId: z.string().trim().min(1).max(128).optional(),
});

interface QueueRow {
  id: string;
  videoId: string;
  target: string;
  provider: string;
  status: string;
  caption: string | null;
  scheduledAt: number;
  createdAt: number;
  retryCount: number;
  errorDetail: string | null;
  reconciliationState?: string | null;
  videoTitle: string | null;
  templateName: string | null;
  pendingApprovalPlatform: string | null;
}

async function checkEntityWorkspaceAccess(
  ownerUserId: string,
  callerUserId: string,
  workspaceId: string,
  db: D1Database,
): Promise<boolean> {
  if (ownerUserId === callerUserId) return true;
  return verifyWorkspaceAccess(workspaceId, ownerUserId, db).catch(() => false);
}

async function resolveCampaignVideoIds(
  db: D1Database,
  campaignId: string,
  videoUrl: string | null,
): Promise<Set<string>> {
  const videoIds = new Set<string>();

  try {
    const runRows = await db
      .prepare(
        `SELECT DISTINCT video_id FROM affiliate_execution_runs
         WHERE campaign_id = ?1 AND video_id IS NOT NULL`,
      )
      .bind(campaignId)
      .all<{ video_id: string }>();
    for (const r of runRows.results ?? []) {
      if (r.video_id) videoIds.add(r.video_id);
    }
  } catch {
    // affiliate_execution_runs may not exist in minimal test schemas
  }

  if (videoUrl) {
    const matchedVideos = await db
      .prepare('SELECT id FROM videos WHERE video_url = ?1')
      .bind(videoUrl)
      .all<{ id: string }>();
    for (const v of matchedVideos.results ?? []) {
      if (v.id) videoIds.add(v.id);
    }
  }

  return videoIds;
}

async function resolveAllowedVideoIds(
  db: D1Database,
  userId: string,
  workspaceId: string,
  videoIdFilter: string,
  campaignIdFilter: string,
): Promise<{ ok: true; ids: string[] | null } | { ok: false; response: NextResponse }> {
  let allowedVideoIds: string[] | null = null;

  if (videoIdFilter) {
    const videoRow = await db
      .prepare('SELECT id, user_id FROM videos WHERE id = ?1 LIMIT 1')
      .bind(videoIdFilter)
      .first<{ id: string; user_id: string }>();
    if (!videoRow) {
      return { ok: false, response: NextResponse.json({ error: 'Video not found' }, { status: 404 }) };
    }
    const allowed = await checkEntityWorkspaceAccess(videoRow.user_id, userId, workspaceId, db);
    if (!allowed) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
    }
    allowedVideoIds = [videoIdFilter];
  }

  if (campaignIdFilter) {
    const campaignRow = await db
      .prepare('SELECT id, user_id, video_url FROM campaigns WHERE id = ?1 LIMIT 1')
      .bind(campaignIdFilter)
      .first<{ id: string; user_id: string; video_url: string | null }>();
    if (!campaignRow) {
      return { ok: false, response: NextResponse.json({ error: 'Campaign not found' }, { status: 404 }) };
    }
    const allowed = await checkEntityWorkspaceAccess(campaignRow.user_id, userId, workspaceId, db);
    if (!allowed) {
      return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
    }
    const campaignVideoIdSet = await resolveCampaignVideoIds(db, campaignIdFilter, campaignRow.video_url);
    allowedVideoIds =
      allowedVideoIds !== null
        ? allowedVideoIds.filter((id) => campaignVideoIdSet.has(id))
        : Array.from(campaignVideoIdSet);
  }

  return { ok: true, ids: allowedVideoIds };
}

export async function GET(request?: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const workspace = await resolveRequestWorkspace({
    userId: user.id,
    headers: request?.headers,
    cookies: request?.cookies,
    isMutation: false,
    db,
  });
  if (!workspace.ok) {
    return NextResponse.json(
      { code: workspace.code, error: workspace.error },
      { status: workspace.status },
    );
  }
  const { workspaceId } = workspace;

  const providerFilter = request?.nextUrl?.searchParams.get('provider')?.trim().toLowerCase() || '';
  const videoIdFilter = request?.nextUrl?.searchParams.get('videoId')?.trim() || '';
  const campaignIdFilter = request?.nextUrl?.searchParams.get('campaignId')?.trim() || '';

  try {
    const resolved = await resolveAllowedVideoIds(db, user.id, workspaceId, videoIdFilter, campaignIdFilter);
    if (!resolved.ok) return resolved.response;
    const allowedVideoIds = resolved.ids;

    // Check if user has approved WhatsApp sends
    const approvalRow = await db
      .prepare(
        `SELECT whatsapp_approved FROM whatsapp_templates
         WHERE user_id = ?1 ORDER BY is_default DESC LIMIT 1`,
      )
      .bind(user.id)
      .first<{ whatsapp_approved: number }>();

    const showApprovalBanner = !approvalRow || approvalRow.whatsapp_approved !== 1;

    if (allowedVideoIds !== null && allowedVideoIds.length === 0) {
      return NextResponse.json({ jobs: [], showApprovalBanner });
    }

    const whereClauses: string[] = ['pj.tenant_id = ?'];
    const bindParams: Array<string | number> = [workspaceId];

    if (providerFilter) {
      whereClauses.push('pj.provider = ?');
      bindParams.push(providerFilter);
    }

    if (allowedVideoIds !== null && allowedVideoIds.length > 0) {
      const placeholders = allowedVideoIds.map(() => '?').join(',');
      whereClauses.push(`pj.video_id IN (${placeholders})`);
      bindParams.push(...allowedVideoIds);
    }

    const buildQueueSql = (includeReconciliation: boolean) => `SELECT
           pj.id, pj.video_id AS videoId, pj.channel_id AS target,
           pj.provider, pj.status, pj.caption, pj.scheduled_at AS scheduledAt,
           pj.created_at AS createdAt, pj.retry_count AS retryCount,
           pj.error AS errorDetail,
           ${includeReconciliation ? 'pj.reconciliation_state AS reconciliationState,' : 'NULL AS reconciliationState,'}
           v.title AS videoTitle,
           wt.provider_id AS templateName,
           pl.platform AS pendingApprovalPlatform
         FROM publishing_jobs pj
         LEFT JOIN videos v ON v.id = pj.video_id
         LEFT JOIN whatsapp_templates wt ON pj.provider = 'whatsapp' AND wt.id = CAST(pj.caption AS INTEGER)
         LEFT JOIN (
           SELECT DISTINCT tenant_id, channel_id, platform
           FROM publish_ledger
           WHERE decision = 'pending'
         ) pl ON pl.tenant_id = pj.tenant_id AND pl.channel_id = pj.channel_id AND pl.platform = pj.provider
         WHERE ${whereClauses.join(' AND ')}
         ORDER BY pj.created_at DESC
         LIMIT 100`;

    let jobs: { results: QueueRow[] };
    try {
      jobs = await db.prepare(buildQueueSql(true)).bind(...bindParams).all<QueueRow>();
    } catch {
      jobs = await db.prepare(buildQueueSql(false)).bind(...bindParams).all<QueueRow>();
    }

    const formatted = jobs.results.map((r) => {
      const isTerminal = r.status === 'live' || r.status === 'sent' || r.status === 'failed';
      const effectiveStatus = !isTerminal && r.pendingApprovalPlatform ? 'pending_approval' : r.status;
      return {
        id: r.id,
        videoId: r.videoId,
        videoTitle: r.videoTitle || r.caption?.slice(0, 60) || r.target,
        provider: r.provider,
        templateId: r.provider === 'whatsapp' ? parseInt(r.caption || '0', 10) : 0,
        templateName: r.templateName || r.provider,
        target: r.target,
        status: effectiveStatus,
        createdAt: r.createdAt,
        sentAt: effectiveStatus === 'live' || effectiveStatus === 'sent' ? r.scheduledAt : undefined,
        errorMessage: effectiveStatus === 'failed' ? (r.errorDetail || 'Failed') : undefined,
        reconciliationState: r.reconciliationState ?? null,
      };
    });

    return NextResponse.json({ jobs: formatted, showApprovalBanner });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load queue';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function isLegacyPublishingJobsSchemaError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    /no such column:\s*updated_at/i.test(message) ||
    /CHECK constraint failed/i.test(message) ||
    /SQLITE_CONSTRAINT/i.test(message)
  );
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = deleteQueueJobSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid jobId' }, { status: 400 });
  }

  const { jobId, workspaceId: requestedWorkspaceId } = parsed.data;

  const workspace = await resolveRequestWorkspace({
    userId: user.id,
    headers: request.headers,
    cookies: request.cookies,
    explicitWorkspaceId:
      requestedWorkspaceId && requestedWorkspaceId !== user.id
        ? requestedWorkspaceId
        : undefined,
    isMutation: true,
    db,
  });
  if (!workspace.ok) {
    return NextResponse.json(
      { code: workspace.code, error: workspace.error },
      { status: workspace.status },
    );
  }
  if (!workspace.isSolo && !hasMinimumRole(workspace.role, 'OPERATOR')) {
    return NextResponse.json(
      {
        code: 'INSUFFICIENT_WORKSPACE_ROLE',
        error: 'Operator or admin role required to cancel publishing jobs',
      },
      { status: 403 },
    );
  }
  const { workspaceId } = workspace;

  try {
    let result: { meta?: { changes?: number } };
    try {
      result = await db
        .prepare(
          `UPDATE publishing_jobs
           SET status = 'cancelled', updated_at = unixepoch()
           WHERE id = ?1 AND tenant_id = ?2 AND status = 'scheduled'`,
        )
        .bind(jobId, workspaceId)
        .run();
    } catch (err) {
      if (!isLegacyPublishingJobsSchemaError(err)) {
        throw err;
      }
      // Production publishing_jobs currently enforces CHECK(status IN
      // ('scheduled','uploading','processing','live','failed')) without an
      // updated_at column; delete the scheduled row strictly within the same
      // tenant + scheduled quiescence boundary.
      result = await db
        .prepare(
          `DELETE FROM publishing_jobs
           WHERE id = ?1 AND tenant_id = ?2 AND status = 'scheduled'`,
        )
        .bind(jobId, workspaceId)
        .run();
    }

    if ((result.meta?.changes ?? 0) === 0) {
      return NextResponse.json(
        { error: 'Scheduled job not found' },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, id: jobId }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to cancel scheduled job';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
