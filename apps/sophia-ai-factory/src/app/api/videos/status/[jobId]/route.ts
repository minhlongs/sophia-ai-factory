/**
 * GET /api/videos/status/[jobId]
 *
 * Returns { status, progressPct, error? }
 * Tenant- and user-scoped — returns 404 without leaking existence for unauthorized access.
 */

import { NextResponse } from 'next/server';
import { getCurrentUserOrOpenClaw, isAuthError } from '@/seed/auth/get-current-user-or-openclaw';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { STATUS_PROGRESS } from '@/land/video/generation/video-job-fsm';
import type { VideoJobStatus } from '@/land/video/generation/video-job-fsm';
import { isInvalidTenantId } from '@/tree/queue/scheduler/job-lookup-cancel';

const FORBIDDEN_TENANT_QUERY_PARAMS = new Set([
  'tenantid',
  'tenant_id',
  'orgid',
  'org_id',
  'orgidoverride',
  'tenantidoverride',
]);

function hasManipulatedTenantParam(url: URL): boolean {
  for (const key of url.searchParams.keys()) {
    if (FORBIDDEN_TENANT_QUERY_PARAMS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

interface VideoJobStatusRow {
  status: VideoJobStatus;
  tenant_id: string;
  user_id: string;
  error: string | null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<NextResponse> {
  const url = new URL(request.url, 'http://localhost');
  if (hasManipulatedTenantParam(url)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const auth = await getCurrentUserOrOpenClaw(request, { requiredScope: 'video:read' });
  if (isAuthError(auth)) return auth.toNextResponse();

  const { jobId } = await params;

  const db = createServerClient();
  const orgId = await resolveOrgId(auth.userId, db);
  if (isInvalidTenantId(orgId)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const validOrgId = orgId!.trim();

  const { data, error } = await db
    .from('video_jobs')
    .select('status, tenant_id, user_id, error')
    .eq('id', jobId)
    .eq('tenant_id', validOrgId)
    .eq('user_id', auth.userId)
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
