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
  reconciliation_state?: string | null;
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
    const now = Math.floor(Date.now() / 1000);

    const updateResult = await db
      .prepare(
        `UPDATE publishing_jobs
         SET status = 'scheduled',
             retry_count = retry_count + 1,
             scheduled_at = ?1,
             error = NULL,
             claim_token = NULL,
             claimed_at = NULL,
             started_at = NULL,
             finished_at = NULL,
             external_post_id = NULL,
             reconciliation_state = CASE
               WHEN reconciliation_state = 'reconciled_failed' THEN NULL
               ELSE reconciliation_state
             END
         WHERE id = ?2
           AND tenant_id = ?3
           AND status = 'failed'
           AND (reconciliation_state IS NULL OR reconciliation_state IN ('reconciled_retry_safe', 'reconciled_failed'))
           AND retry_count < ?4
           AND NOT EXISTS (
             SELECT 1 FROM publishing_jobs AS active
             WHERE active.video_id = publishing_jobs.video_id
               AND active.channel_id = publishing_jobs.channel_id
               AND active.id != publishing_jobs.id
               AND active.status IN ('pending', 'scheduled', 'uploading', 'processing', 'pending_approval')
           )`,
      )
      .bind(now, jobId, workspaceId, MAX_RETRIES)
      .run();

    const changes = Number(updateResult?.meta?.changes ?? 0);

    if (changes !== 1) {
      const existing = await db
        .prepare(
          `SELECT id, video_id, channel_id, provider, status, retry_count, reconciliation_state
           FROM publishing_jobs
           WHERE id = ?1 AND tenant_id = ?2
           LIMIT 1`,
        )
        .bind(jobId, workspaceId)
        .first<RetryJobRow>();

      if (!existing) {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 });
      }

      if (
        existing.reconciliation_state &&
        existing.reconciliation_state !== 'reconciled_retry_safe' &&
        existing.reconciliation_state !== 'reconciled_failed'
      ) {
        return NextResponse.json(
          {
            code: 'RECONCILIATION_REQUIRED',
            error: 'This publish job requires reconciliation before it can be retried',
          },
          { status: 409 },
        );
      }

      if (existing.status !== 'failed') {
        return NextResponse.json(
          { code: 'JOB_NOT_FAILED', error: 'Only failed jobs can be retried' },
          { status: 409 },
        );
      }

      if (existing.retry_count >= MAX_RETRIES) {
        return NextResponse.json(
          { code: 'MAX_RETRIES_EXCEEDED', error: 'Maximum retry attempts exceeded' },
          { status: 422 },
        );
      }

      const activeDuplicate = await db
        .prepare(
          `SELECT id FROM publishing_jobs
           WHERE video_id = ?1 AND channel_id = ?2
             AND id != ?3
             AND status IN ('pending', 'scheduled', 'uploading', 'processing', 'pending_approval')
           LIMIT 1`,
        )
        .bind(existing.video_id, existing.channel_id, existing.id)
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

      return NextResponse.json(
        { code: 'RETRY_CONFLICT', error: 'Publish job state changed concurrently; retry aborted' },
        { status: 409 },
      );
    }

    const updatedJob = await db
      .prepare(
        `SELECT id, video_id, channel_id, provider, status, retry_count
         FROM publishing_jobs
         WHERE id = ?1 AND tenant_id = ?2
         LIMIT 1`,
      )
      .bind(jobId, workspaceId)
      .first<RetryJobRow>();

    if (!updatedJob) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    const newRetryCount = updatedJob.retry_count;

    if (updatedJob.provider !== 'whatsapp') {
      try {
        await inngest.send({
          id: `publish-manual-retry-${updatedJob.id}-r${newRetryCount}`,
          name: 'publish.scheduled',
          data: {
            jobId: updatedJob.id,
            tenantId: workspaceId,
            userId: user.id,
          },
        });
      } catch (dispatchErr) {
        const dispatchMessage =
          dispatchErr instanceof Error ? dispatchErr.message : 'Retry event dispatch failed';
        const rollbackRes = await db
          .prepare(
            `UPDATE publishing_jobs
             SET status = 'failed',
                 retry_count = CASE WHEN retry_count > 0 THEN retry_count - 1 ELSE 0 END,
                 error = ?1
             WHERE id = ?2
               AND tenant_id = ?3
               AND status = 'scheduled'
               AND retry_count = ?4
               AND claim_token IS NULL`,
          )
          .bind(dispatchMessage, updatedJob.id, workspaceId, newRetryCount)
          .run();

        if (Number(rollbackRes?.meta?.changes ?? 0) === 0) {
          const current = await db
            .prepare(
              `SELECT status FROM publishing_jobs WHERE id = ?1 AND tenant_id = ?2 LIMIT 1`,
            )
            .bind(updatedJob.id, workspaceId)
            .first<{ status: string }>();
          if (
            current &&
            (current.status === 'uploading' ||
              current.status === 'processing' ||
              current.status === 'live')
          ) {
            return NextResponse.json({
              success: true,
              jobId: updatedJob.id,
              retryCount: newRetryCount,
            });
          }
        }

        return NextResponse.json({ error: dispatchMessage }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, jobId: updatedJob.id, retryCount: newRetryCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Retry failed';
    if (/UNIQUE constraint/i.test(message)) {
      return NextResponse.json(
        {
          code: 'ACTIVE_JOB_ALREADY_EXISTS',
          error: 'An active publish job already exists for this video and channel',
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
