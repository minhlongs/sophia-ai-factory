/**
 * Async Submit & Single-Poll Client for Shotstack Cloud Multi-Layer NLE (BYOK).
 *
 * Layer: tree (imports seed + sibling modules only)
 * @module tree/video/cloud-nle-byok/shotstack-multilayer-client
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { success, failure, type Result } from '@/seed/types/result';
import { createLogger } from '@/seed/utils/logger-utility';
import {
  executeNoRedirectFetch,
  redactSecret,
  resolveTenantBreakerRef,
  type CloudNleError,
  type ShotstackEditPayload,
} from './cloud-nle-types';

const log = createLogger('tree/video/cloud-nle-byok/shotstack-client');

export const SHOTSTACK_PROD_RENDER_ENDPOINT = 'https://api.shotstack.io/edit/v1/render';
export const SHOTSTACK_STAGE_RENDER_ENDPOINT = 'https://api.shotstack.io/edit/stage/render';

const SHOTSTACK_BREAKER_SERVICE = 'shotstack';
const RENDER_ID_PATTERN = /^[a-zA-Z0-9_-]{4,128}$/;

export interface SubmitShotstackRenderParams {
  readonly apiKey: string;
  readonly payload: ShotstackEditPayload;
  readonly sandbox?: boolean;
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

export interface ShotstackSubmitResult {
  readonly renderId: string;
  readonly status: 'queued';
  readonly endpoint: string;
}

export interface PollShotstackRenderParams {
  readonly apiKey: string;
  readonly renderId: string;
  readonly sandbox?: boolean;
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

export type ShotstackNormalizedStatus = 'queued' | 'rendering' | 'done' | 'failed';

export interface ShotstackPollResult {
  readonly renderId: string;
  readonly status: ShotstackNormalizedStatus;
  readonly videoUrl?: string;
  readonly errorDetail?: string;
}

const getShotstackEndpoint = (sandbox?: boolean): string =>
  sandbox ? SHOTSTACK_STAGE_RENDER_ENDPOINT : SHOTSTACK_PROD_RENDER_ENDPOINT;

function normalizeShotstackStatus(rawStatus: unknown): ShotstackNormalizedStatus {
  const s = typeof rawStatus === 'string' ? rawStatus.toLowerCase() : '';
  if (s === 'done') return 'done';
  if (s === 'failed') return 'failed';
  return s === 'fetching' || s === 'rendering' || s === 'saving' ? 'rendering' : 'queued';
}

async function parseShotstackPollBody(
  res: Response,
  renderId: string,
  apiKey: string,
  breakerRef: string,
): Promise<Result<ShotstackPollResult, CloudNleError>> {
  const parsed = (await res.json()) as {
    response?: { status?: unknown; url?: unknown; error?: unknown };
  };
  const status = normalizeShotstackStatus(parsed?.response?.status);

  if (status === 'done') {
    const rawUrl = typeof parsed?.response?.url === 'string' ? parsed.response.url.trim() : '';
    if (!rawUrl) {
      return failure({ code: 'MISSING_OUTPUT_URL', message: 'Shotstack done response missing output url' });
    }
    if (rawUrl.includes(apiKey) || rawUrl.includes(encodeURIComponent(apiKey))) {
      return failure({ code: 'SECRET_LEAK_BLOCKED', message: 'Shotstack output URL contains credentials' });
    }
    try {
      const safeUrl = assertSafePublicHttpsUrl(rawUrl).toString();
      recordSuccess(SHOTSTACK_BREAKER_SERVICE, breakerRef);
      return success({ renderId, status: 'done', videoUrl: safeUrl });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return failure({ code: 'INVALID_OUTPUT_URL', message: redactSecret(msg, apiKey) });
    }
  }

  recordSuccess(SHOTSTACK_BREAKER_SERVICE, breakerRef);
  const errorDetail =
    status === 'failed' && typeof parsed?.response?.error === 'string'
      ? redactSecret(parsed.response.error, apiKey)
      : undefined;
  return success({ renderId, status, ...(errorDetail ? { errorDetail } : {}) });
}

/** Submits a compiled Shotstack Edit v1 render job using the tenant's BYOK key. */
export async function submitShotstackRenderJob(
  params: SubmitShotstackRenderParams,
): Promise<Result<ShotstackSubmitResult, CloudNleError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return failure({ code: 'MISSING_API_KEY', message: 'Shotstack BYOK API key is required' });
  const breakerRef = resolveTenantBreakerRef('byok', params.userId, apiKey);
  if (!shouldAllowRequest(SHOTSTACK_BREAKER_SERVICE, breakerRef)) {
    return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'Shotstack circuit breaker is open' });
  }

  const endpoint = getShotstackEndpoint(params.sandbox);
  try {
    const res = await executeNoRedirectFetch(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        body: JSON.stringify(params.payload),
        signal: AbortSignal.timeout(params.timeoutMs ?? 30_000),
      },
      params.fetchImpl,
    );

    if (!res.ok) {
      const errSnippet = redactSecret((await res.text().catch(() => '')).slice(0, 200), apiKey);
      recordFailure(SHOTSTACK_BREAKER_SERVICE, classifyHttpStatus(res.status), breakerRef);
      return failure({
        code: 'SHOTSTACK_HTTP_ERROR',
        statusCode: res.status,
        message: `Shotstack submit failed with HTTP ${res.status}${errSnippet ? `: ${errSnippet}` : ''}`,
      });
    }

    const parsed = (await res.json()) as { response?: { id?: unknown } };
    const renderId = typeof parsed?.response?.id === 'string' ? parsed.response.id.trim() : '';
    if (!RENDER_ID_PATTERN.test(renderId)) {
      recordFailure(SHOTSTACK_BREAKER_SERVICE, FailureKind.SERVER_ERROR, breakerRef);
      return failure({ code: 'INVALID_RENDER_ID', message: 'Shotstack response missing valid render id' });
    }

    recordSuccess(SHOTSTACK_BREAKER_SERVICE, breakerRef);
    log.info('Submitted Shotstack render job', { renderId, sandbox: Boolean(params.sandbox) });
    return success({ renderId, status: 'queued', endpoint });
  } catch (err) {
    recordFailure(SHOTSTACK_BREAKER_SERVICE, classifyError(err), breakerRef);
    const rawMsg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'SHOTSTACK_SUBMIT_FAILED', message: redactSecret(rawMsg, apiKey) });
  }
}

/** Polls a Shotstack render job once and validates completed output URLs against SSRF. */
export async function pollShotstackRenderOnce(
  params: PollShotstackRenderParams,
): Promise<Result<ShotstackPollResult, CloudNleError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return failure({ code: 'MISSING_API_KEY', message: 'Shotstack BYOK API key is required' });
  const renderId = params.renderId.trim();
  if (!RENDER_ID_PATTERN.test(renderId)) {
    return failure({ code: 'INVALID_RENDER_ID', message: 'Invalid Shotstack renderId format' });
  }
  const breakerRef = resolveTenantBreakerRef('byok', params.userId, apiKey);
  if (!shouldAllowRequest(SHOTSTACK_BREAKER_SERVICE, breakerRef)) {
    return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'Shotstack circuit breaker is open' });
  }

  const pollUrl = `${getShotstackEndpoint(params.sandbox)}/${encodeURIComponent(renderId)}`;
  try {
    const res = await executeNoRedirectFetch(
      pollUrl,
      { method: 'GET', headers: { 'x-api-key': apiKey }, signal: AbortSignal.timeout(params.timeoutMs ?? 20_000) },
      params.fetchImpl,
    );

    if (!res.ok) {
      const errSnippet = redactSecret((await res.text().catch(() => '')).slice(0, 200), apiKey);
      recordFailure(SHOTSTACK_BREAKER_SERVICE, classifyHttpStatus(res.status), breakerRef);
      return failure({
        code: 'SHOTSTACK_HTTP_ERROR',
        statusCode: res.status,
        message: `Shotstack poll failed with HTTP ${res.status}${errSnippet ? `: ${errSnippet}` : ''}`,
      });
    }

    return await parseShotstackPollBody(res, renderId, apiKey, breakerRef);
  } catch (err) {
    recordFailure(SHOTSTACK_BREAKER_SERVICE, classifyError(err), breakerRef);
    const rawMsg = err instanceof Error ? err.message : String(err);
    return failure({ code: 'SHOTSTACK_POLL_FAILED', message: redactSecret(rawMsg, apiKey) });
  }
}
