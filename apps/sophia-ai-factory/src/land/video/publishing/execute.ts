/**
 * Pure publish workflow — no Inngest dependencies.
 * Main entry point: executePublishWorkflow().
 * Sub-modules: publish-types, publish-url-utils, publish-claim,
 *              publish-telegram-flow, publish-upload, publish-finalize.
 * @module land/video/publishing/execute
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import type { PublishingJob } from '@/seed/types';
import {
  assertYouTubeProvenanceAllowed,
  resolveSyntheticMediaDisclosure,
} from '@/tree/publishing/synthetic-media-disclosure';
import { producePublishProvenance } from '@/tree/youtube-strategy/provenance-producer';
import type { ExecutePublishWorkflowArgs, ClaimResult } from './publish-types';
import { findJobById, checkAndMarkMaxRetries, atomicClaimJob } from './publish-claim';
import { handleTelegramFlow } from './publish-telegram-flow';
import { processStandardProvider } from './publish-standard-processor';
import { runPublishApprovalGate } from './publish-approval-guard';
import { sanitizeError } from './publish-url-utils';

// Re-export public API for external consumers
export type { Step, ExecutePublishWorkflowArgs, ClaimResult } from './publish-types';
export { sanitizeError, assertSafeVideoUrl, resolveVideoUrlOrFail, buildPostUrl } from './publish-url-utils';
export { buildPublisher, uploadToProvider, pollStatusUntilFinal } from './publish-upload';
export { processStandardProvider } from './publish-standard-processor';
export { runPublishApprovalGate, type PublishApprovalGateOutcome } from './publish-approval-guard';

async function failIfYouTubeProvenanceBlocked(
  db: ReturnType<typeof createServerClient>,
  jobId: string,
  jobProvider: string,
  provenance: ExecutePublishWorkflowArgs['provenance'],
  now: number,
): Promise<ClaimResult | null> {
  if (jobProvider !== 'youtube') return null;
  try {
    assertYouTubeProvenanceAllowed(resolveSyntheticMediaDisclosure({ provenance }));
    return null;
  } catch (provErr) {
    const errorMsg = sanitizeError(provErr);
    await db
      .from('publishing_jobs')
      .update({ status: 'failed', error: errorMsg, finished_at: now })
      .eq('id', jobId);
    return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '', error: errorMsg };
  }
}

export async function executePublishWorkflow(args: ExecutePublishWorkflowArgs): Promise<ClaimResult> {
  const { jobId, tenantId, userId, step, scheduleRetry, refreshToken } = args;
  const db = createServerClient();
  const now = Math.floor(Date.now() / 1000);

  const job = await findJobById(db, jobId);
  if (!job) {
    logger.warn('[publishExecute] Job not found', { jobId });
    return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '', error: 'Job not found' };
  }

  const maxRetriesExceeded = await checkAndMarkMaxRetries(db, jobId, job);
  if (maxRetriesExceeded) {
    return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '' };
  }

  // Defer execution if job is scheduled for a future audience slot
  if (job.scheduled_at && job.scheduled_at > now) {
    const delaySec = job.scheduled_at - now;
    logger.info('[publishExecute] Deferring execution until scheduled slot', {
      jobId,
      scheduledAt: job.scheduled_at,
      delaySec,
    });
    await step.sleep(`wait-for-slot-${jobId}`, `${delaySec}s`);
  }

  // Re-evaluate workspace & platform-wide emergency kill switch immediately before claim/upload.
  // Fail closed: an unreadable halt state aborts the publish, it never releases it.
  const effectiveTenant = tenantId || job.tenant_id || userId;
  const killState = await getAffiliateKillSwitchState(effectiveTenant);
  if (killState.active || !killState.known) {
    const error = killState.known ? 'KILL_SWITCH_ACTIVE' : 'KILL_SWITCH_UNKNOWN';
    logger.warn('[publishExecute] Aborted scheduled publish due to kill switch (active or unreadable)', {
      jobId,
      tenantId: effectiveTenant,
      known: killState.known,
    });
    await db
      .from('publishing_jobs')
      .update({
        status: 'failed',
        error: killState.known
          ? 'Aborted by emergency kill switch'
          : 'Aborted: emergency kill switch state unreadable',
      })
      .eq('id', jobId);
    return {
      skipped: false,
      jobId,
      status: 'failed',
      externalPostId: '',
      provider: '',
      error,
    };
  }

  const jobProvider = job.provider ?? '';
  const effectiveProvenance = producePublishProvenance({
    title: (job as PublishingJob).title ?? undefined,
    caption: (job as PublishingJob).caption ?? undefined,
    provenance: args.provenance,
  });

  const alreadyClaimed = args.alreadyClaimed === true;
  let isClaimed = alreadyClaimed;
  if (!alreadyClaimed) {
    const { claimed } = await atomicClaimJob(db, jobId, args.executionToken);
    isClaimed = claimed;
  }

  if (!isClaimed) {
    logger.info('[publishExecute] Already claimed by another worker', { jobId, status: job.status });
    return { skipped: true, jobId, status: job.status as string, externalPostId: '', provider: '' };
  }

  const provenanceFailure = await failIfYouTubeProvenanceBlocked(
    db,
    jobId,
    jobProvider,
    effectiveProvenance,
    now,
  );
  if (provenanceFailure) return provenanceFailure;

  // A publish to a public channel cannot be taken back, so a human decides it
  // here — after the claim proved this delivery owns the job, and before any
  // media reaches a provider (including Telegram outbound broadcasts). The gate
  // resolves and verifies the media too, so an untrusted or missing video fails
  // before a human is asked about it and the upload receives the same URL the
  // decision was made against.
  const gate = await runPublishApprovalGate({
    db,
    jobId,
    job,
    tenantId: effectiveTenant,
    // The caller's user id, or nothing. Substituting the workspace here would
    // hand the ledger a tenant in a column that names a person, which is what
    // the reviewer's self-approval check compares against.
    requesterId: userId,
    step,
    eventTools: args.eventTools,
    skipHumanPublishApproval: args.skipHumanPublishApproval,
  });
  if (gate.kind === 'stop') {
    return gate.result;
  }

  if (jobProvider === 'telegram') {
    return await handleTelegramFlow({
      db,
      job,
      jobId,
      tenantId: effectiveTenant,
      step,
      eventId: args.eventId,
      executionToken: args.executionToken,
      videoUrl: gate.videoUrl,
    });
  }

  return await processStandardProvider({
    db,
    jobId,
    job,
    tenantId,
    userId,
    step,
    now,
    eventId: args.eventId,
    executionToken: args.executionToken,
    videoUrl: gate.videoUrl,
    compliance: gate.compliance,
    provenance: effectiveProvenance,
    scheduleRetry,
    refreshToken,
  });
}
