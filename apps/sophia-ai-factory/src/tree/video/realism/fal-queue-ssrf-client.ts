/**
 * SSRF-Guarded fal.ai Async Queue Client
 *
 * Shared across Veo 3.1 Fast, Kling AI Avatar v2, OmniHuman v1.5,
 * MMAudio v2, and Flux UGC thumbnails.
 *
 * Security invariant: `Authorization: Key ...` is ONLY ever sent to
 * allowlisted `*.fal.run` queue API hosts — NEVER to `*.fal.media` CDN hosts.
 *
 * Layer: tree (reusable domain logic — imports seed only)
 * @module tree/video/realism/fal-queue-ssrf-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import {
  compileFalRtkQueuePayload,
  type FalRtkCompileOptions,
  type FalRtkSavingsReceipt,
} from '@/tree/video/fal-rtk';

export const FAL_QUEUE_BASE = 'https://queue.fal.run';
const FAL_BREAKER_KEY = 'fal-ai';
const FAL_MODEL_SLUG_PATTERN = /^[a-z0-9._-]+(?:\/[a-z0-9._-]+){1,5}$/i;
const PRIVATE_IPV4_OR_LOCAL_PATTERN =
  /^(localhost|0\.|10\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/i;
const PRIVATE_IPV6_LITERAL_PATTERN =
  /^\[(::|::1|::ffff:|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i;

export interface FalClientError {
  code: string;
  message: string;
  statusCode?: number;
  providerRequestDispatched?: boolean;
  outcomeUncertain?: boolean;
}

export interface FalQueueSubmitResult {
  requestId: string;
  status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  statusUrl?: string;
  responseUrl?: string;
  raw: Record<string, unknown>;
  rtkReceipt?: FalRtkSavingsReceipt;
}

function isPrivateOrLoopbackHost(host: string): boolean {
  if (host.startsWith('[') && host.endsWith(']')) {
    return PRIVATE_IPV6_LITERAL_PATTERN.test(host);
  }
  return PRIVATE_IPV4_OR_LOCAL_PATTERN.test(host);
}

function isValidFalModelSlug(modelId: string): boolean {
  if (!FAL_MODEL_SLUG_PATTERN.test(modelId)) return false;
  return !modelId.split('/').some((seg) => seg === '.' || seg === '..');
}

function parseStrictHttpsHost(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username || parsed.password) {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host.startsWith('.') || host.endsWith('.') || isPrivateOrLoopbackHost(host)) {
    return null;
  }
  return host;
}

/**
 * Strict SSRF allowlist for authenticated fal.ai queue API endpoints (`*.fal.run` ONLY).
 * These are the ONLY hosts permitted to receive `Authorization: Key ...`.
 */
export function isAllowedFalQueueApiUrl(rawUrl: string): boolean {
  const host = parseStrictHttpsHost(rawUrl);
  if (!host) return false;
  return host === 'queue.fal.run' || host === 'fal.run' || host.endsWith('.fal.run');
}

/**
 * Strict SSRF allowlist for public fal.ai CDN media outputs (`*.fal.media` ONLY).
 * Never attach `Authorization` headers to requests targeting these hosts.
 */
export function isAllowedFalMediaUrl(rawUrl: string): boolean {
  const host = parseStrictHttpsHost(rawUrl);
  if (!host) return false;
  return host === 'fal.media' || host.endsWith('.fal.media');
}

/**
 * Combined allowlist for any fal.ai queue API or public media CDN URL.
 */
export function isAllowedFalUrl(rawUrl: string): boolean {
  return isAllowedFalQueueApiUrl(rawUrl) || isAllowedFalMediaUrl(rawUrl);
}

export function assertAllowedFalQueueApiUrl(rawUrl: string, label = 'fal_queue_url'): string {
  if (!isAllowedFalQueueApiUrl(rawUrl)) {
    throw new Error(
      `FAL_SSRF_BLOCKED: ${label} must target an allowlisted https://*.fal.run queue API host (never *.fal.media)`,
    );
  }
  return new URL(rawUrl.trim()).toString();
}

export function assertAllowedFalUrl(rawUrl: string, label = 'fal_url'): string {
  if (!isAllowedFalUrl(rawUrl)) {
    throw new Error(`FAL_SSRF_BLOCKED: ${label} must target an allowlisted https://*.fal.run or *.fal.media host`);
  }
  return new URL(rawUrl.trim()).toString();
}

export function assertHttpsMediaUrl(rawUrl: string, label = 'media_url'): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase().startsWith('data:')) {
    throw new Error(`INVALID_MEDIA_URL: ${label} must be a public https:// URL`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`INVALID_MEDIA_URL: ${label} is not a valid URL`);
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error(`INVALID_MEDIA_URL: ${label} must use https:// without embedded credentials`);
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host.startsWith('.') || host.endsWith('.') || isPrivateOrLoopbackHost(host)) {
    throw new Error(`INVALID_MEDIA_URL: ${label} cannot target private or loopback hosts`);
  }
  return parsed.toString();
}

function shouldTripFalBreaker(status: number): boolean {
  return status === 429 || status >= 500;
}

function parseSubmitResult(raw: Record<string, unknown>): FalQueueSubmitResult {
  const requestId = typeof raw.request_id === 'string' && raw.request_id ? raw.request_id : `fal_${Date.now()}`;
  const rawStatusUrl = typeof raw.status_url === 'string' ? raw.status_url : undefined;
  const rawResponseUrl = typeof raw.response_url === 'string' ? raw.response_url : undefined;
  const hasMedia = Boolean(
    (raw.video as { url?: string } | undefined)?.url ||
      (raw.audio as { url?: string } | undefined)?.url ||
      (raw.images as Array<{ url?: string }> | undefined)?.[0]?.url,
  );
  return {
    requestId,
    status: hasMedia ? 'COMPLETED' : 'QUEUED',
    statusUrl: rawStatusUrl && isAllowedFalQueueApiUrl(rawStatusUrl) ? rawStatusUrl : undefined,
    responseUrl: rawResponseUrl && isAllowedFalQueueApiUrl(rawResponseUrl) ? rawResponseUrl : undefined,
    raw,
  };
}

export async function submitFalQueueJob(params: {
  apiKey: string;
  modelId: string;
  payload: Record<string, unknown>;
  userId?: string;
  timeoutMs?: number;
  skipRtk?: boolean;
  rtkOptions?: FalRtkCompileOptions;
}): Promise<Result<FalQueueSubmitResult, FalClientError>> {
  const { apiKey, modelId, payload, userId, timeoutMs = 30_000, skipRtk = false, rtkOptions } = params;
  if (!isValidFalModelSlug(modelId)) {
    return failure({
      code: 'INVALID_MODEL_ID',
      message: `Invalid fal.ai model slug: ${modelId}`,
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }

  const keyRef = userId?.trim() || undefined;
  if (!shouldAllowRequest(FAL_BREAKER_KEY, keyRef)) {
    return failure({
      code: 'CIRCUIT_BREAKER_OPEN',
      message: 'fal.ai circuit breaker open',
      providerRequestDispatched: false,
      outcomeUncertain: false,
    });
  }

  const targetUrl = assertAllowedFalQueueApiUrl(`${FAL_QUEUE_BASE}/${modelId}`, 'submit_url');
  const compiled = skipRtk ? null : await compileFalRtkQueuePayload(modelId, payload, rtkOptions);
  const outboundPayload = compiled ? compiled.payload : payload;

  try {
    const res = await fetchRejectRedirects(targetUrl, {
      method: 'POST',
      headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(outboundPayload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      if (shouldTripFalBreaker(res.status)) {
        recordFailure(FAL_BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
      }
      if (res.status >= 500) {
        return failure({
          code: 'UNKNOWN_REMOTE_STATE',
          message: `fal.ai POST returned ambiguous ${res.status}; remote job may have been accepted and billed — do not auto-resubmit`,
          statusCode: res.status,
          providerRequestDispatched: true,
          outcomeUncertain: true,
        });
      }
      return failure({
        code: `HTTP_${res.status}`,
        message: `fal.ai request failed with ${res.status}`,
        statusCode: res.status,
        providerRequestDispatched: true,
        outcomeUncertain: false,
      });
    }

    recordSuccess(FAL_BREAKER_KEY, keyRef);
    const raw = (await res.json()) as Record<string, unknown>;
    const parsed = parseSubmitResult(raw);
    return success(compiled ? { ...parsed, rtkReceipt: compiled.receipt } : parsed);
  } catch (err) {
    recordFailure(FAL_BREAKER_KEY, classifyError(err), keyRef);
    const message = err instanceof Error ? err.message : String(err);
    if (message.startsWith('HTTP redirect rejected:')) {
      return failure({
        code: 'NETWORK_ERROR',
        message,
        providerRequestDispatched: true,
        outcomeUncertain: false,
      });
    }
    return failure({
      code: 'UNKNOWN_REMOTE_STATE',
      message: `fal.ai POST transport interrupted (${message}); remote job state is uncertain — do not auto-resubmit`,
      providerRequestDispatched: true,
      outcomeUncertain: true,
    });
  }
}

async function fetchFalResultJson(
  apiKey: string,
  responseUrl: string,
  keyRef?: string,
): Promise<Result<Record<string, unknown>, FalClientError>> {
  if (!isAllowedFalQueueApiUrl(responseUrl)) {
    return failure({
      code: 'FAL_SSRF_BLOCKED',
      message:
        'FAL_SSRF_BLOCKED: response_url must target an allowlisted https://*.fal.run queue API host (never *.fal.media)',
    });
  }
  const safeFinalUrl = new URL(responseUrl.trim()).toString();
  const resultRes = await fetchRejectRedirects(safeFinalUrl, {
    method: 'GET',
    headers: { Authorization: `Key ${apiKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!resultRes.ok) {
    if (shouldTripFalBreaker(resultRes.status)) {
      recordFailure(FAL_BREAKER_KEY, classifyHttpStatus(resultRes.status), keyRef);
    }
    return failure({
      code: `HTTP_${resultRes.status}`,
      message: `fal.ai result fetch failed with ${resultRes.status}`,
      statusCode: resultRes.status,
    });
  }
  recordSuccess(FAL_BREAKER_KEY, keyRef);
  return success((await resultRes.json()) as Record<string, unknown>);
}

type PollStepOutcome =
  | { kind: 'PENDING' }
  | { kind: 'DONE'; result: Result<Record<string, unknown>, FalClientError> };

async function runSingleFalPollStep(params: {
  apiKey: string;
  safeStatusUrl: string;
  safeResponseUrl?: string;
  keyRef?: string;
}): Promise<PollStepOutcome> {
  const { apiKey, safeStatusUrl, safeResponseUrl, keyRef } = params;
  const statusRes = await fetchRejectRedirects(safeStatusUrl, {
    method: 'GET',
    headers: { Authorization: `Key ${apiKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });

  if (!statusRes.ok) {
    if (shouldTripFalBreaker(statusRes.status)) {
      recordFailure(FAL_BREAKER_KEY, classifyHttpStatus(statusRes.status), keyRef);
    }
    return {
      kind: 'DONE',
      result: failure({
        code: `HTTP_${statusRes.status}`,
        message: `fal.ai status poll failed with ${statusRes.status}`,
        statusCode: statusRes.status,
      }),
    };
  }

  recordSuccess(FAL_BREAKER_KEY, keyRef);
  const statusJson = (await statusRes.json()) as { status?: string; response_url?: string; error?: string };
  const status = String(statusJson.status ?? '').toUpperCase();

  if (status === 'COMPLETED') {
    const finalUrl = statusJson.response_url ?? safeResponseUrl;
    const result = finalUrl
      ? await fetchFalResultJson(apiKey, finalUrl, keyRef)
      : success(statusJson as Record<string, unknown>);
    return { kind: 'DONE', result };
  }

  if (status === 'FAILED' || status === 'ERROR') {
    return {
      kind: 'DONE',
      result: failure({ code: 'FAL_JOB_FAILED', message: statusJson.error ?? 'fal.ai queue job failed' }),
    };
  }

  return { kind: 'PENDING' };
}

function resolveSafePollUrls(
  statusUrl: string,
  responseUrl?: string,
): Result<{ safeStatusUrl: string; safeResponseUrl?: string }, FalClientError> {
  try {
    return success({
      safeStatusUrl: assertAllowedFalQueueApiUrl(statusUrl, 'status_url'),
      safeResponseUrl: responseUrl ? assertAllowedFalQueueApiUrl(responseUrl, 'response_url') : undefined,
    });
  } catch (err) {
    return failure({ code: 'FAL_SSRF_BLOCKED', message: err instanceof Error ? err.message : String(err) });
  }
}

export async function pollFalQueueStatus(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<Record<string, unknown>, FalClientError>> {
  const { apiKey, userId, maxWaitMs = 180_000, pollIntervalMs = 3_000 } = params;
  const resolved = resolveSafePollUrls(params.statusUrl, params.responseUrl);
  if (!resolved.ok) return resolved;

  const { safeStatusUrl, safeResponseUrl } = resolved.value;
  const keyRef = userId?.trim() || undefined;
  const deadline = Date.now() + maxWaitMs;

  while (Date.now() <= deadline) {
    if (!shouldAllowRequest(FAL_BREAKER_KEY, keyRef)) {
      return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'fal.ai circuit breaker open' });
    }

    try {
      const step = await runSingleFalPollStep({ apiKey, safeStatusUrl, safeResponseUrl, keyRef });
      if (step.kind === 'DONE') return step.result;
    } catch (err) {
      recordFailure(FAL_BREAKER_KEY, classifyError(err), keyRef);
      return failure({ code: 'NETWORK_ERROR', message: err instanceof Error ? err.message : String(err) });
    }

    if (Date.now() + pollIntervalMs > deadline) break;
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  return failure({ code: 'FAL_POLL_TIMEOUT', message: `fal.ai queue job timed out after ${maxWaitMs}ms` });
}
