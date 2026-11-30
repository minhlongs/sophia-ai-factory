/**
 * Publishing execution standard provider processor (3-phase durable steps).
 * @module land/video/publishing/publish-standard-processor
 */

import { createServerClient } from '@/seed/db/client';
import type { PublishingChannel, PublishingJob, ProvenanceInput } from '@/seed/types';
import type { PublishApprovalCompliance } from '@/tree/publishing/approval';
import type { Step, ClaimResult } from './publish-types';
import { fetchChannelForJob, ensureFreshToken, uploadToProvider, pollStatusUntilFinal } from './publish-upload';
import { assertSafeVideoUrl } from './publish-url-utils';
import { finalizePublishResult } from './publish-finalize';
import { revalidateBeforeProviderDispatch } from './publish-pre-dispatch-guard';

export interface ProcessStandardProviderArgs {
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  job: PublishingJob;
  tenantId: string;
  userId: string;
  step: Step;
  now: number;
  eventId?: string;
  executionToken?: string;
  /** Resolved and verified before the approval gate, so the media is known. */
  videoUrl: string;
  compliance?: PublishApprovalCompliance;
  provenance?: ProvenanceInput;
  scheduleRetry: (jobId: string, tenantId: string, userId: string, attempt: number, delayMs?: number) => Promise<void>;
  refreshToken?: (channel: PublishingChannel) => Promise<number>;
}

type DispatchStepOutcome =
  | { kind: 'dispatched'; externalPostId: string; provider: string }
  | { kind: 'reconciliation_required'; error?: string }
  | { kind: 'retry'; delayMs?: number; error?: string }
  | { kind: 'deferred'; reason: string }
  | { kind: 'stop'; error?: string };

export async function processStandardProvider(args: ProcessStandardProviderArgs): Promise<ClaimResult> {
  const {
    db,
    jobId,
    job,
    tenantId,
    userId,
    step,
    now,
    eventId,
    executionToken,
    scheduleRetry,
    videoUrl,
    compliance,
    provenance,
    refreshToken,
  } = args;

  const effectiveTenant = tenantId || job.tenant_id || userId;
  const retryCount = job.retry_count + 1;

  // Phase 1: Pre-dispatch revalidation + provider upload inside a memoized step
  const dispatch = (await step.run(`publish-dispatch-${jobId}-r${job.retry_count}`, async (): Promise<DispatchStepOutcome> => {
    const guard = await revalidateBeforeProviderDispatch({
      db,
      jobId,
      tenantId: effectiveTenant,
      approvedVideoUrl: videoUrl,
      executionToken,
    });

    if (guard.kind === 'already_dispatched') {
      return { kind: 'dispatched', externalPostId: guard.externalPostId, provider: job.provider };
    }
    if (guard.kind === 'deferred') {
      return { kind: 'deferred', reason: guard.reason };
    }
    if (guard.kind === 'stop') {
      return { kind: 'stop', error: guard.error };
    }

    const channel = await fetchChannelForJob(db, job, tenantId);
    const accessToken = await ensureFreshToken(db, channel, now, refreshToken);
    assertSafeVideoUrl(videoUrl);

    const uploadResult = await uploadToProvider({
      channel,
      accessToken,
      videoUrl,
      job: guard.job,
      db,
      jobId,
      retryCount,
      scheduleRetry,
      tenantId,
      userId,
      compliance,
      provenance,
      deferRetryScheduling: true,
    });

    if (uploadResult.reconciliationRequired) {
      return { kind: 'reconciliation_required', error: uploadResult.error };
    }
    if (uploadResult.shouldRetry) {
      return { kind: 'retry', delayMs: uploadResult.retryDelayMs, error: uploadResult.error };
    }
    if (!uploadResult.externalPostId) {
      return { kind: 'stop', error: uploadResult.error };
    }

    // Best-effort persist external_post_id immediately after upload succeeds; never throw.
    try {
      await db
        .from('publishing_jobs')
        .update({ status: 'processing', external_post_id: uploadResult.externalPostId })
        .eq('id', jobId);
    } catch {
      // Non-fatal: step return value carries externalPostId to Phase 2 & 3
    }

    return { kind: 'dispatched', externalPostId: uploadResult.externalPostId, provider: channel.provider };
  })) as DispatchStepOutcome;

  if (dispatch.kind === 'deferred') {
    return {
      skipped: false,
      jobId,
      status: 'scheduled',
      externalPostId: '',
      provider: '',
      deferred: true,
      error: dispatch.reason,
    };
  }

  if (dispatch.kind === 'retry') {
    await scheduleRetry(jobId, tenantId, userId, retryCount + 1, dispatch.delayMs);
    return { skipped: false, jobId, status: 'scheduled', externalPostId: '', provider: '', error: dispatch.error };
  }

  if (dispatch.kind !== 'dispatched') {
    return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '', error: dispatch.error };
  }

  // Phase 2: Durable polling
  const finalStatus = await pollStatusUntilFinal({
    step,
    tenantId,
    provider: dispatch.provider,
    channelId: job.channel_id,
    externalPostId: dispatch.externalPostId,
  });

  // Phase 3: Durable finalization
  await finalizePublishResult({
    step,
    db,
    jobId,
    tenantId,
    provider: dispatch.provider,
    channelId: job.channel_id,
    externalPostId: dispatch.externalPostId,
    finalStatus,
    eventId,
    executionToken,
  });

  if (finalStatus === 'live') {
    return { skipped: false, jobId, status: 'live', externalPostId: dispatch.externalPostId, provider: dispatch.provider };
  }
  return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '' };
}
