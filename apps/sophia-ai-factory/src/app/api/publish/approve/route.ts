/**
 * POST /api/publish/approve
 *
 * Approves a publish job:
 * - For `whatsapp`: marks the user's WhatsApp templates as approved.
 * - For all other providers: resolves the canonical `publish_ledger` approval
 *   via `resolveAndAnnouncePublishApproval` (claiming first if needed).
 * Auth: session cookie via getCurrentUser() + resolveRequestWorkspace({ isMutation: true })
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveRequestWorkspace, verifyWorkspaceRole } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import {
  claimPublishApprovalRequest,
  resolveAndAnnouncePublishApproval,
} from '@/tree/publishing/approval';
import { getCanonicalVideoUrl } from '@/land/video/storage/get-canonical-video-url';

const complianceSchema = z
  .object({
    privacyLevel: z
      .enum(['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'])
      .optional(),
    brandOrganicToggle: z.boolean().optional(),
    brandContentToggle: z.boolean().optional(),
    musicUsageConfirmed: z.boolean().optional(),
    containsSyntheticMedia: z.boolean().optional(),
  })
  .optional();

const approveSchema = z.object({
  jobId: z.string().min(1, 'jobId is required'),
  comment: z.string().max(2000).optional(),
  compliance: complianceSchema,
});

interface PublishJobRow {
  id: string;
  video_id: string;
  channel_id: string;
  provider: string;
  status: string;
}

async function resolveJobMediaRef(
  db: D1Database,
  videoId: string,
  workspaceId: string,
): Promise<{ ok: true; mediaRef: string } | { ok: false; response: NextResponse }> {
  try {
    const mediaRef = await getCanonicalVideoUrl(videoId, workspaceId);
    return { ok: true, mediaRef };
  } catch (videoErr) {
    const errName = videoErr instanceof Error ? videoErr.name : '';
    if (errName === 'VideoUnauthorizedError') {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Video does not belong to authorized workspace' }, { status: 403 }),
      };
    }
    if (errName === 'VideoNotFoundError') {
      return { ok: false, response: NextResponse.json({ error: 'Video not found' }, { status: 404 }) };
    }
    const videoRow = await db
      .prepare('SELECT video_url FROM videos WHERE id = ?1 AND user_id = ?2 LIMIT 1')
      .bind(videoId, workspaceId)
      .first<{ video_url: string | null }>();
    return { ok: true, mediaRef: videoRow?.video_url ?? videoId };
  }
}

async function approveWhatsAppJob(
  db: D1Database,
  workspaceId: string,
  job: PublishJobRow,
): Promise<NextResponse> {
  const result = await db
    .prepare(`UPDATE whatsapp_templates SET whatsapp_approved = 1 WHERE user_id = ?1`)
    .bind(workspaceId)
    .run();

  if ((result.meta?.changes ?? 0) === 0) {
    return NextResponse.json(
      { error: 'No WhatsApp credentials found — please configure in Setup Wizard first' },
      { status: 400 },
    );
  }
  return NextResponse.json({ approved: true, jobId: job.id, provider: job.provider });
}

async function parseApproveRequest(
  request: NextRequest,
): Promise<z.infer<typeof approveSchema> | NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request body', details: parsed.error.issues.map((e) => e.message) },
      { status: 400 },
    );
  }
  return parsed.data;
}

async function resolveStandardPublishApproval(params: {
  db: D1Database;
  job: PublishJobRow;
  workspaceId: string;
  userId: string;
  comment?: string;
  compliance?: z.infer<typeof complianceSchema>;
}): Promise<NextResponse> {
  const { db, job, workspaceId, userId, comment, compliance } = params;
  if (job.provider.toLowerCase() === 'tiktok' && (!compliance?.privacyLevel || compliance.musicUsageConfirmed !== true)) {
    return NextResponse.json(
      {
        code: 'TIKTOK_COMPLIANCE_REQUIRED',
        error: 'TikTok publishing approval requires explicit privacyLevel and musicUsageConfirmed=true',
      },
      { status: 400 },
    );
  }

  const mediaRefRes = await resolveJobMediaRef(db, job.video_id, workspaceId);
  if (!mediaRefRes.ok) return mediaRefRes.response;
  const { mediaRef } = mediaRefRes;

  const existingLedger = await db
    .prepare(
      `SELECT media_ref FROM publish_ledger
       WHERE tenant_id = ?1 AND channel_id = ?2 AND platform = ?3 AND media_ref = ?4 AND decision = 'pending'
       LIMIT 1`,
    )
    .bind(workspaceId, job.channel_id, job.provider, mediaRef)
    .first<{ media_ref: string }>();

  if (!existingLedger) {
    await claimPublishApprovalRequest(
      {
        tenantId: workspaceId,
        channelId: job.channel_id,
        platform: job.provider,
        mediaRef,
        requesterId: userId,
        expiresAt: Math.floor(Date.now() / 1000) + 24 * 3600,
      },
      db,
    );
  }

  const outcome = await resolveAndAnnouncePublishApproval({
    tenantId: workspaceId,
    channelId: job.channel_id,
    platform: job.provider,
    mediaRef,
    decision: 'approved',
    reviewerId: userId,
    comment,
    compliance,
    db,
  });

  if (outcome.error) {
    return NextResponse.json({ error: outcome.error }, { status: 500 });
  }

  return NextResponse.json({
    approved: true,
    jobId: job.id,
    provider: job.provider,
    alreadyResolved: outcome.alreadyResolved,
  });
}

export async function POST(request: NextRequest) {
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
    headers: request.headers,
    cookies: request.cookies,
    isMutation: true,
    db,
  });
  if (!workspace.ok) {
    return NextResponse.json(
      { code: workspace.code, error: workspace.error },
      { status: workspace.status },
    );
  }
  const { workspaceId } = workspace;

  if (!workspace.isSolo && !(await verifyWorkspaceRole(workspaceId, user.id, 'ADMIN', db))) {
    return NextResponse.json(
      { error: 'Only workspace owner or admin can resolve publish approvals' },
      { status: 403 },
    );
  }

  const parsed = await parseApproveRequest(request);
  if (parsed instanceof NextResponse) return parsed;
  const { jobId, comment, compliance } = parsed;

  try {
    const job = await db
      .prepare(
        `SELECT id, video_id, channel_id, provider, status
         FROM publishing_jobs
         WHERE id = ?1 AND tenant_id = ?2
         LIMIT 1`,
      )
      .bind(jobId, workspaceId)
      .first<PublishJobRow>();

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    if (job.provider === 'whatsapp') {
      return await approveWhatsAppJob(db, workspaceId, job);
    }

    return await resolveStandardPublishApproval({
      db,
      job,
      workspaceId,
      userId: user.id,
      comment,
      compliance,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Approval failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
