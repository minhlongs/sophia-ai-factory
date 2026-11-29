/**
 * GET /api/publish/queue
 *
 * Returns the current workspace's omnichannel publishing queue
 * (optional `?provider=`, `?videoId=`, `?campaignId=` filters).
 * Auth: session cookie via getCurrentUser() + resolveRequestWorkspace()
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveRequestWorkspace, verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';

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
    let allowedVideoIds: string[] | null = null;

    if (videoIdFilter) {
      const videoRow = await db
        .prepare('SELECT id, user_id FROM videos WHERE id = ?1 LIMIT 1')
        .bind(videoIdFilter)
        .first<{ id: string; user_id: string }>();

      if (!videoRow) {
        return NextResponse.json({ error: 'Video not found' }, { status: 404 });
      }
      if (videoRow.user_id !== user.id) {
        const hasAccess = await verifyWorkspaceAccess(workspaceId, videoRow.user_id, db).catch(() => false);
        if (!hasAccess) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
      allowedVideoIds = [videoIdFilter];
    }

    if (campaignIdFilter) {
      const campaignRow = await db
        .prepare('SELECT id, user_id, video_url FROM campaigns WHERE id = ?1 LIMIT 1')
        .bind(campaignIdFilter)
        .first<{ id: string; user_id: string; video_url: string | null }>();

      if (!campaignRow) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }
      if (campaignRow.user_id !== user.id) {
        const hasAccess = await verifyWorkspaceAccess(workspaceId, campaignRow.user_id, db).catch(() => false);
        if (!hasAccess) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }

      const campaignVideoIdSet = new Set<string>();

      try {
        const runRows = await db
          .prepare(
            `SELECT DISTINCT video_id FROM affiliate_execution_runs
             WHERE campaign_id = ?1 AND video_id IS NOT NULL`,
          )
          .bind(campaignIdFilter)
          .all<{ video_id: string }>();
        for (const r of runRows.results ?? []) {
          if (r.video_id) campaignVideoIdSet.add(r.video_id);
        }
      } catch {
        // affiliate_execution_runs may not exist in minimal test schemas
      }

      if (campaignRow.video_url) {
        const matchedVideos = await db
          .prepare('SELECT id FROM videos WHERE video_url = ?1')
          .bind(campaignRow.video_url)
          .all<{ id: string }>();
        for (const v of matchedVideos.results ?? []) {
          if (v.id) campaignVideoIdSet.add(v.id);
        }
      }

      const campaignVideoIds = Array.from(campaignVideoIdSet);
      if (allowedVideoIds !== null) {
        allowedVideoIds = allowedVideoIds.filter((id) => campaignVideoIdSet.has(id));
      } else {
        allowedVideoIds = campaignVideoIds;
      }
    }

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
