/**
 * GET /api/repurpose/jobs
 * List current user's repurpose jobs, or inspect one owned job + clips via `?jobId=<id>`.
 */
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import {
  getRepurposeClips,
  getRepurposeJob,
  listRepurposeJobs,
} from '@/seed/db/repositories/repurpose-jobs-repo';

export async function GET(request?: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const jobId = request
    ? new URL(request.url).searchParams.get('jobId')?.trim() || null
    : null;

  if (jobId) {
    const job = await getRepurposeJob(jobId);
    if (!job || job.user_id !== user.id) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }
    const clips = await getRepurposeClips(jobId);
    return NextResponse.json({ job, clips });
  }

  const jobs = await listRepurposeJobs(user.id);
  return NextResponse.json({ jobs });
}
