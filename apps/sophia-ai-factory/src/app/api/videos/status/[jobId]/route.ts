/**
 * GET /api/videos/status/[jobId]
 *
 * Returns { status, progressPct, error? }
 * Tenant-scoped — returns 403 if job belongs to another tenant.
 */

import { NextResponse } from 'next/server';
import { getCurrentUserOrOpenClaw, isAuthError } from '@/seed/auth/get-current-user-or-openclaw';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { STATUS_PROGRESS } from '@/land/video/generation/video-job-fsm';
import type { VideoJobStatus } from '@/land/video/generation/video-job-fsm';

interface VideoJobStatusRow {
  status: VideoJobStatus;
  tenant_id: string;
  error: string | null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<NextResponse> {
  const auth = await getCurrentUserOrOpenClaw(request, { requiredScope: 'video:read' });
  if (isAuthError(auth)) return auth.toNextResponse();

  const { jobId } = await params;

  const db = createServerClient();
  const orgId = await resolveOrgId(auth.userId, db);
  if (!orgId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data, error } = await db
    .from('video_jobs')
    .select('status, tenant_id, error')
    .eq('id', jobId)
    .eq('tenant_id', orgId)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  const row = data as unknown as VideoJobStatusRow;

  return NextResponse.json({
    status: row.status,
    progressPct: STATUS_PROGRESS[row.status],
    ...(row.error ? { error: row.error } : {}),
  });
}
