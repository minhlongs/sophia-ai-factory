/**
 * POST /api/publish/retry
 *
 * Retries a failed publish job for any provider scoped to the active workspace.
 * Auth: session cookie via getCurrentUser() + resolveRequestWorkspace({ isMutation: true })
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';

const MAX_RETRIES = 4;

const retrySchema = z.object({ jobId: z.string().min(1, 'jobId is required') });

interface RetryJobRow {
  id: string;
  video_id: string;
  channel_id: string;
  provider: string;
  status: string;
  retry_count: number;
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
  if (!workspace.isSolo && !hasMinimumRole(workspace.role, 'OPERATOR')) {
    return NextResponse.json(
      { code: 'INSUFFICIENT_WORKSPACE_ROLE', error: 'Operator or admin role required to retry publishing jobs' },
      { status: 403 },
    );
  }
  const { workspaceId } = workspace;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = retrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.issues.map((e) => e.message) },
      { status: 400 },
    );
  }

  const { jobId } = parsed.data;

  try {
    const job = await db
      .prepare(
        `SELECT id, video_id, channel_id, provider, status, retry_count
         FROM publishing_jobs
         WHERE id = ?1 AND tenant_id = ?2
         LIMIT 1`,
      )
      .bind(jobId, workspaceId)
      .first<RetryJobRow>();

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    if (job.status !== 'failed') {
      return NextResponse.json(
        { code: 'JOB_NOT_FAILED', error: 'Only failed jobs can be retried' },
        { status: 409 },
      );
    }

    if (job.retry_count >= MAX_RETRIES) {
      return NextResponse.json(
        { code: 'MAX_RETRIES_EXCEEDED', error: 'Maximum retry attempts exceeded' },
        { status: 422 },
      );
    }

    const activeDuplicate = await db
      .prepare(
        `SELECT id FROM publishing_jobs
         WHERE tenant_id = ?1 AND video_id = ?2 AND channel_id = ?3
           AND id != ?4
           AND status IN ('pending', 'scheduled', 'uploading', 'processing', 'pending_approval')
         LIMIT 1`,
      )
      .bind(workspaceId, job.video_id, job.channel_id, job.id)
      .first<{ id: string }>();

    if (activeDuplicate) {
      return NextResponse.json(
        {
          code: 'ACTIVE_JOB_ALREADY_EXISTS',
          error: 'An active publish job already exists for this video and channel',
        },
        { status: 409 },
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const newRetryCount = job.retry_count + 1;

    await db
      .prepare(
        `UPDATE publishing_jobs
         SET status = 'scheduled', retry_count = ?1, scheduled_at = ?2, error = NULL
         WHERE id = ?3 AND tenant_id = ?4`,
      )
      .bind(newRetryCount, now, job.id, workspaceId)
      .run();

    if (job.provider !== 'whatsapp') {
      await inngest.send({
        id: `publish-manual-retry-${job.id}-r${newRetryCount}`,
        name: 'publish.scheduled',
        data: {
          jobId: job.id,
          tenantId: workspaceId,
          userId: user.id,
        },
      });
    }

    return NextResponse.json({ success: true, jobId: job.id, retryCount: newRetryCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Retry failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
