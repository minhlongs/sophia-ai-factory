/**
 * OmniRouter-Style Multi-Provider Video Router for Sophia Core.
 *
 * Eliminates single-provider deadlocks (e.g. HeyGen hanging or failing with 402/429/5xx)
 * by applying OmniRouter's 4 core resilience principles:
 * 1. Priority Failover Chain (`heygen` -> `did` -> `kling` -> `browser_h264_mp4` guaranteed fallback)
 * 2. Per-User Isolated Circuit Breakers (`byok:${userId}`)
 * 3. Classified Failure Handling (`AUTH_FAILURE`, `RATE_LIMIT`, `TIMEOUT`, `SERVER_ERROR`)
 * 4. Full Attempt Telemetry (`attempts[]` recorded honestly without swallowing errors)
 *
 * @module tree/video/providers/omni-video-router
 */

import {
  recordFailure,
  recordSuccess,
  shouldAllowRequest,
} from '@/seed/security/circuit-breaker';
import { classifyError, FailureKind } from '@/seed/types/failure-kind';

export type OmniVideoProviderId = 'heygen' | 'did' | 'kling' | 'browser_h264_mp4';

export interface OmniVideoRenderRequest {
  readonly userId: string;
  readonly title: string;
  readonly script: string;
  readonly aspectRatio: '9:16' | '16:9';
}

export interface OmniVideoProviderAdapter {
  readonly id: OmniVideoProviderId;
  readonly isConfigured: () => boolean;
  readonly submit: (
    req: OmniVideoRenderRequest,
  ) => Promise<{ readonly jobId: string; readonly mode: 'async_provider' | 'client_fallback' }>;
}

export interface OmniVideoAttempt {
  readonly provider: OmniVideoProviderId;
  readonly outcome: 'succeeded' | 'skipped_unconfigured' | 'skipped_breaker_open' | 'failed';
  readonly failureKind?: FailureKind;
  readonly errorMessage?: string;
}

export interface OmniVideoRouteResult {
  readonly selectedProvider: OmniVideoProviderId;
  readonly jobId: string;
  readonly mode: 'async_provider' | 'client_fallback';
  readonly failoverOccurred: boolean;
  readonly attempts: readonly OmniVideoAttempt[];
}

export const DEFAULT_VIDEO_PROVIDER_ORDER: readonly OmniVideoProviderId[] = [
  'heygen',
  'did',
  'kling',
  'browser_h264_mp4',
];

async function submitWithBreakerTracking(
  adapter: OmniVideoProviderAdapter,
  req: OmniVideoRenderRequest,
  breakerScope: string,
): Promise<
  | { ok: true; jobId: string; mode: 'async_provider' | 'client_fallback' }
  | { ok: false; attempt: OmniVideoAttempt }
> {
  const trackBreaker = adapter.id !== 'browser_h264_mp4';
  try {
    const res = await adapter.submit(req);
    if (trackBreaker) {
      recordSuccess(adapter.id, breakerScope);
    }
    return { ok: true, jobId: res.jobId, mode: res.mode };
  } catch (err) {
    const failureKind = classifyError(err);
    if (trackBreaker) {
      recordFailure(adapter.id, failureKind, breakerScope);
    }
    return {
      ok: false,
      attempt: {
        provider: adapter.id,
        outcome: 'failed',
        failureKind,
        errorMessage: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export async function routeVideoRenderWithFailover(
  req: OmniVideoRenderRequest,
  adapters: readonly OmniVideoProviderAdapter[],
): Promise<OmniVideoRouteResult> {
  const breakerScope = `byok:${req.userId}`;
  const attempts: OmniVideoAttempt[] = [];
  let hadProviderFailure = false;

  for (const adapter of adapters) {
    if (!adapter.isConfigured()) {
      attempts.push({ provider: adapter.id, outcome: 'skipped_unconfigured' });
      continue;
    }

    if (adapter.id !== 'browser_h264_mp4' && !shouldAllowRequest(adapter.id, breakerScope)) {
      hadProviderFailure = true;
      attempts.push({
        provider: adapter.id,
        outcome: 'skipped_breaker_open',
        errorMessage: `Circuit breaker open for ${adapter.id}`,
      });
      continue;
    }

    const outcome = await submitWithBreakerTracking(adapter, req, breakerScope);
    if (outcome.ok) {
      attempts.push({ provider: adapter.id, outcome: 'succeeded' });
      return {
        selectedProvider: adapter.id,
        jobId: outcome.jobId,
        mode: outcome.mode,
        failoverOccurred: hadProviderFailure,
        attempts,
      };
    }

    hadProviderFailure = true;
    attempts.push(outcome.attempt);
  }

  return {
    selectedProvider: 'browser_h264_mp4',
    jobId: `browser-fallback-${Date.now()}`,
    mode: 'client_fallback',
    failoverOccurred: true,
    attempts,
  };
}
