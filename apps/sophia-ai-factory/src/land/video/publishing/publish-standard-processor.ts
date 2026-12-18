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
import { tryDispatchViaSocialRelay } from './publish-social-relay-helper';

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
  | {
      kind: 'dispatched';
      externalPostId: string;
      provider: string;
      viaRelay?: boolean;
      relayPostUrl?: string;
      publishMode?: 'direct' | 'inbox_draft';
      effectivePrivacyLevel?: string;
      downgradeWarning?: string;
    }
  | { kind: 'reconciliation_required'; error?: string }
  | { kind: 'retry'; delayMs?: number; error?: string }
  | { kind: 'deferred'; reason: string }
  | { kind: 'stop'; error?: string };

async function resolveNativeChannelAndToken(args: {
  db: ReturnType<typeof createServerClient>;
  job: PublishingJob;
  tenantId: string;
  now: number;
  refreshToken?: (channel: PublishingChannel) => Promise<number>;
}): Promise<{ ok: true; channel: PublishingChannel; accessToken: string } | { ok: false; error: unknown }> {
  try {
    const channel = await fetchChannelForJob(args.db, args.job, args.tenantId);
    const accessToken = await ensureFreshToken(args.db, channel, args.now, args.refreshToken);
    return { ok: true, channel, accessToken };
  } catch (error) {
    return { ok: false, error };
  }
}

async function persistProcessingPostId(
  db: ReturnType<typeof createServerClient>,
  jobId: string,
  externalPostId: string,
): Promise<void> {
  try {
    await db
      .from('publishing_jobs')
      .update({ status: 'processing', external_post_id: externalPostId })
      .eq('id', jobId);
  } catch {
    // Non-fatal: step return value carries externalPostId to Phase 2 & 3
  }
}

async function handleRelayFallback(args: {
  db: ReturnType<typeof createServerClient>;
  userId: string;
  tenantId: string;
  jobId: string;
  job: PublishingJob;
  videoUrl: string;
  now: number;
  nativeError: unknown;
}): Promise<DispatchStepOutcome> {
  const relay = await tryDispatchViaSocialRelay({
    userId: args.userId,
    tenantId: args.tenantId,
    jobId: args.jobId,
    job: args.job,
    videoUrl: args.videoUrl,
  });
  if (!relay.attempted) {
    throw args.nativeError;
  }
  if (!relay.ok) {
    await args.db
      .from('publishing_jobs')
      .update({ status: 'failed', error: relay.error, finished_at: args.now })
      .eq('id', args.jobId);
    return { kind: 'stop', error: relay.error };
  }
  await persistProcessingPostId(args.db, args.jobId, relay.externalPostId);
  return {
    kind: 'dispatched',
    externalPostId: relay.externalPostId,
    provider: args.job.provider,
    viaRelay: true,
    ...(relay.postUrl ? { relayPostUrl: relay.postUrl } : {}),
  };
}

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
      return {
        kind: 'dispatched',
        externalPostId: guard.externalPostId,
        provider: job.provider,
        ...(job.channel_id === 'byok_social_relay' ? { viaRelay: true } : {}),
      };
    }
    if (guard.kind === 'deferred') {
      return { kind: 'deferred', reason: guard.reason };
    }
    if (guard.kind === 'stop') {
      return { kind: 'stop', error: guard.error };
    }

    if (job.channel_id === 'byok_social_relay') {
      return handleRelayFallback({
        db,
        userId,
        tenantId: effectiveTenant,
        jobId,
        job: guard.job,
        videoUrl,
        now,
        nativeError: new Error('BYOK_SOCIAL_RELAY_NOT_CONFIGURED'),
      });
    }

    const native = await resolveNativeChannelAndToken({ db, job, tenantId, now, refreshToken });
    if (!native.ok) {
      return handleRelayFallback({
        db,
        userId,
        tenantId: effectiveTenant,
        jobId,
        job: guard.job,
        videoUrl,
        now,
        nativeError: native.error,
      });
    }
    const { channel, accessToken } = native;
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

    await persistProcessingPostId(db, jobId, uploadResult.externalPostId);
    return {
      kind: 'dispatched',
      externalPostId: uploadResult.externalPostId,
      provider: channel.provider,
      ...(uploadResult.publishMode ? { publishMode: uploadResult.publishMode } : {}),
      ...(uploadResult.effectivePrivacyLevel
        ? { effectivePrivacyLevel: uploadResult.effectivePrivacyLevel }
        : {}),
      ...(uploadResult.downgradeWarning ? { downgradeWarning: uploadResult.downgradeWarning } : {}),
    };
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

  const uploadMeta =
    dispatch.publishMode || dispatch.effectivePrivacyLevel || dispatch.downgradeWarning
      ? {
          publishMode: dispatch.publishMode,
          effectivePrivacyLevel: dispatch.effectivePrivacyLevel as
            | 'PUBLIC_TO_EVERYONE'
            | 'MUTUAL_FOLLOW_FRIENDS'
            | 'SELF_ONLY'
            | 'INBOX_DRAFT'
            | undefined,
          downgradeWarning: dispatch.downgradeWarning,
        }
      : undefined;

  // Phase 2: Durable polling (skipped for BYOK Social Relay since relay has no native OAuth channel to poll)
  const finalStatus = dispatch.viaRelay
    ? ('live' as const)
    : await pollStatusUntilFinal({
        step,
        tenantId,
        provider: dispatch.provider,
        channelId: job.channel_id,
        externalPostId: dispatch.externalPostId,
        ...(uploadMeta ? { uploadMeta } : {}),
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
    ...(dispatch.relayPostUrl ? { postUrlOverride: dispatch.relayPostUrl } : {}),
    ...(dispatch.downgradeWarning ? { downgradeWarning: dispatch.downgradeWarning } : {}),
  });

  if (
    finalStatus === 'live' ||
    finalStatus === 'draft_pending_manual' ||
    finalStatus === 'live_private'
  ) {
    // Narrow cast satisfies external ClaimResult union while preserving the honest runtime status.
    return {
      skipped: false,
      jobId,
      status: finalStatus as 'live',
      externalPostId: dispatch.externalPostId,
      provider: dispatch.provider,
    };
  }
  return { skipped: false, jobId, status: 'failed', externalPostId: '', provider: '' };
}
