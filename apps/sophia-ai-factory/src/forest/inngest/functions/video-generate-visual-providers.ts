/**
 * D-ID and Wan Video visual generation providers for the video pipeline.
 *
 * @module forest/inngest/functions/video-generate-visual-providers
 */

import { logger } from '@/seed/utils/logger-utility';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getDIDAuthHeaders } from '@/tree/byok/key-format-validators';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyHttpStatus, classifyError } from '@/seed/types/failure-kind';
import { createDidTalk } from '@/forest/did/did-client';
import { POLL_INTERVAL_MS, POLL_MAX_ATTEMPTS } from './video-generate-helpers';

export interface VisualProviderResult {
  videoUrl: string | null;
  provider: string;
  /** The job/prediction ID assigned by the provider (only set for Wan 2.1). */
  wanJobId?: string;
}

export type SleepFn = (label: string, ms: number) => Promise<void>;
export type RunStepFn = <T>(label: string, fn: () => Promise<T>) => Promise<T>;

const defaultRunStep: RunStepFn = (_label, fn) => fn();

// ── D-ID ──────────────────────────────────────────────────────────────────

type DidPollStepResult =
  | { state: 'done'; videoUrl: string }
  | { state: 'pending' }
  | { state: 'abort' };

async function pollDidTalkOnce(
  talkId: string,
  headers: Record<string, string>,
): Promise<DidPollStepResult> {
  if (!shouldAllowRequest('did')) {
    logger.warn('[videoGenerate] D-ID circuit breaker open during poll loop');
    return { state: 'abort' };
  }

  try {
    const pollRes = await fetch(`https://api.d-id.com/talks/${talkId}`, {
      headers,
      signal: AbortSignal.timeout(30_000),
    });

    if (!pollRes.ok) {
      const kind = classifyHttpStatus(pollRes.status);
      recordFailure('did', kind);
      logger.warn('[videoGenerate] D-ID poll response not ok', { status: pollRes.status, kind });
      return { state: 'abort' };
    }

    recordSuccess('did');
    const pollData = (await pollRes.json()) as { status?: string; result_url?: string };
    if (pollData.status === 'done' && pollData.result_url) {
      return { state: 'done', videoUrl: pollData.result_url };
    }
    if (pollData.status === 'failed' || pollData.status === 'error') {
      logger.warn('[videoGenerate] D-ID talk failed', { talkId, status: pollData.status });
      return { state: 'abort' };
    }
    return { state: 'pending' };
  } catch (err) {
    const kind = classifyError(err);
    recordFailure('did', kind);
    logger.warn('[videoGenerate] D-ID poll fetch error', { error: err, kind });
    return { state: 'abort' };
  }
}

export async function pollDidVideo(
  userId: string,
  prompt: string,
  sleep: SleepFn,
  runStep: RunStepFn = defaultRunStep,
): Promise<VisualProviderResult> {
  // Security: return only the opaque talkId from did-submit so customer BYOK
  // Authorization headers are NEVER serialized into Inngest step state.
  const talkId = await runStep('did-submit', async () => {
    if (!shouldAllowRequest('did')) {
      logger.warn('[videoGenerate] Circuit breaker open for D-ID');
      return null;
    }

    const didLookup = await lookupUserApiKey(userId, 'd-id');
    if (didLookup.status !== 'FOUND') {
      if (didLookup.status !== 'NOT_CONFIGURED') {
        logger.warn('[videoGenerate] D-ID credential lookup failed', { status: didLookup.status });
      }
      return null;
    }
    const headers = getDIDAuthHeaders(didLookup.key);
    if (!headers) return null;

    try {
      const talk = await createDidTalk(didLookup.key, {
        sourceUrl: 'https://studio.d-id.com/agents/default-avatar.png',
        script: prompt,
      });
      return talk.id;
    } catch (err) {
      logger.warn('[videoGenerate] D-ID talk initialization failed', { error: err });
      return null;
    }
  });

  if (!talkId) return { videoUrl: null, provider: 'd-id' };

  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    await sleep(`did-poll-${attempt}`, POLL_INTERVAL_MS);
    const step = await runStep(`did-poll-check-${attempt}`, async () => {
      const didLookup = await lookupUserApiKey(userId, 'd-id');
      if (didLookup.status !== 'FOUND') return { state: 'abort' as const };
      const headers = getDIDAuthHeaders(didLookup.key);
      if (!headers) return { state: 'abort' as const };
      return pollDidTalkOnce(talkId, headers);
    });
    if (step.state === 'done') return { videoUrl: step.videoUrl, provider: 'd-id' };
    if (step.state === 'abort') break;
  }

  return { videoUrl: null, provider: 'd-id' };
}

// ── Wan Video ─────────────────────────────────────────────────────────────

export async function pollWanVideo(
  prompt: string,
  sleep: SleepFn,
): Promise<VisualProviderResult> {
  const { getWanClient } = await import('./video-generate-helpers');
  const wanClient = getWanClient();
  const { jobId } = await wanClient.generateVideo({ prompt, duration: 5 });

  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    await sleep(`poll-wait-${attempt}`, POLL_INTERVAL_MS);
    const status = await wanClient.getJobStatus(jobId);

    if (status.status === 'succeeded' && status.videoUrl) {
      return { videoUrl: status.videoUrl, provider: 'wan-video', wanJobId: jobId };
    }
    if (status.status === 'failed' || status.status === 'canceled') {
      throw new Error(
        `[videoGenerate] Wan job ${jobId} ended with status: ${status.status} — ${status.error ?? ''}`,
      );
    }
  }

  throw new Error(`[videoGenerate] Wan job ${jobId} did not complete after ${POLL_MAX_ATTEMPTS} polls`);
}
