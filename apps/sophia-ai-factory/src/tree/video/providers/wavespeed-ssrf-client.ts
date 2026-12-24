/**
 * SSRF-Guarded WaveSpeedAI v3 Async Client (TRIAD Pillar #2)
 * Auth `Bearer` is ONLY ever sent to `https://api.wavespeed.ai/api/v3/...`, never to CDN hosts.
 * @module tree/video/providers/wavespeed-ssrf-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { validatePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export const WAVESPEED_API_BASE = 'https://api.wavespeed.ai/api/v3';
const BREAKER_KEY = 'wavespeed';
const SLUG_RE = /^[a-z0-9._-]+(?:\/[a-z0-9._-]+){1,4}$/i;
const PRED_ID_RE = /^[a-z0-9._-]{4,128}$/i;
const DEFAULT_TIMEOUT_MS = 10_000;

export type WaveSpeedTaskIntent = 'talking_head' | 'cinema_broll' | 'tts_audio' | 'portrait_image';
export const WAVESPEED_TASK_MODELS: Readonly<Record<WaveSpeedTaskIntent, string>> = {
  talking_head: 'bytedance/omnihuman',
  cinema_broll: 'bytedance/seedance-v1-pro',
  tts_audio: 'minimax/speech-02-turbo',
  portrait_image: 'wavespeed-ai/flux-schnell',
};

export interface WaveSpeedClientError { code: string; message: string; statusCode?: number; }
export interface WaveSpeedSubmitResult {
  predictionId: string; modelSlug: string; status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  outputUrl?: string; pollUrl?: string;
}

export function resolveWaveSpeedModelSlug(
  intent: WaveSpeedTaskIntent,
  options?: { qualityTier?: 'cost_optimized' | 'balanced' | 'premium' },
): string {
  if (intent === 'talking_head') {
    return options?.qualityTier === 'cost_optimized' ? 'kwaivgi/kling-avatar' : 'bytedance/omnihuman';
  }
  if (intent === 'cinema_broll') {
    if (options?.qualityTier === 'cost_optimized') return 'alibaba/wan-2.2-i2v-720p';
    if (options?.qualityTier === 'balanced') return 'minimax/hailuo-02-pro';
    return 'bytedance/seedance-v1-pro';
  }
  return WAVESPEED_TASK_MODELS[intent];
}

export function isAllowedWaveSpeedApiUrl(rawUrl: string): boolean {
  const checked = validatePublicHttpsUrl(rawUrl);
  if (!checked.ok || checked.url.port !== '') return false;
  return checked.url.hostname.toLowerCase() === 'api.wavespeed.ai' && checked.url.pathname.startsWith('/api/v3/');
}

export function isAllowedWaveSpeedMediaUrl(rawUrl: string): boolean {
  const checked = validatePublicHttpsUrl(rawUrl);
  if (!checked.ok || checked.url.port !== '') return false;
  const host = checked.url.hostname.toLowerCase();
  return host === 'wavespeed.ai' || host.endsWith('.wavespeed.ai') || host.endsWith('.cloudfront.net');
}

async function fetchTimed(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('TimeoutError: WaveSpeedAI request timed out')), timeoutMs);
  try {
    return await fetchRejectRedirects(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface WsBody { id?: string; status?: string; outputs?: unknown; urls?: { get?: string }; error?: string; }
function parseEnvelope(raw: WsBody & { data?: WsBody }) {
  const b = raw.data ?? raw;
  const outputs = Array.isArray(b.outputs) ? b.outputs : [];
  return {
    id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `ws_${Date.now()}`,
    status: String(b.status ?? '').toLowerCase(),
    firstOutput: typeof outputs[0] === 'string' ? outputs[0] : undefined,
    rawPollUrl: typeof b.urls?.get === 'string' ? b.urls.get : undefined,
    error: typeof b.error === 'string' ? b.error : undefined,
  };
}

function failNetwork(err: unknown, keyRef?: string): Result<never, WaveSpeedClientError> {
  recordFailure(BREAKER_KEY, classifyError(err), keyRef);
  const message = err instanceof Error ? err.message : String(err);
  return failure({ code: message.includes('TimeoutError') ? 'TIMEOUT' : 'NETWORK_ERROR', message });
}

function validateSubmitInput(modelSlug: string, payload: Record<string, unknown>): WaveSpeedClientError | null {
  if (!SLUG_RE.test(modelSlug) || modelSlug.split('/').some((s) => s === '.' || s === '..')) {
    return { code: 'INVALID_MODEL_ID', message: `Invalid WaveSpeedAI model slug: ${modelSlug}` };
  }
  for (const field of ['image_url', 'image', 'audio_url', 'audio']) {
    const val = payload[field];
    if (typeof val !== 'string' || !val.trim()) continue;
    const checked = validatePublicHttpsUrl(val);
    if (!checked.ok) return { code: 'INVALID_MEDIA_URL', message: `Invalid ${field}: ${checked.reason}` };
  }
  return null;
}

function toSubmitResult(modelSlug: string, raw: WsBody & { data?: WsBody }): Result<WaveSpeedSubmitResult, WaveSpeedClientError> {
  const parsed = parseEnvelope(raw);
  if (parsed.firstOutput && !isAllowedWaveSpeedMediaUrl(parsed.firstOutput)) {
    return failure({ code: 'WAVESPEED_SSRF_BLOCKED', message: 'WaveSpeedAI returned disallowed media output URL' });
  }
  const fallbackPoll = PRED_ID_RE.test(parsed.id) ? `${WAVESPEED_API_BASE}/predictions/${encodeURIComponent(parsed.id)}/result` : undefined;
  const pollUrl = parsed.rawPollUrl && isAllowedWaveSpeedApiUrl(parsed.rawPollUrl) ? parsed.rawPollUrl : fallbackPoll;
  const status = parsed.firstOutput || parsed.status === 'completed' ? 'COMPLETED' : parsed.status === 'processing' ? 'IN_PROGRESS' : 'QUEUED';
  return success({ predictionId: parsed.id, modelSlug, status, outputUrl: parsed.firstOutput, pollUrl });
}

function shouldTripBreaker(status: number, keyRef?: string): boolean {
  return status === 429 || status >= 500 || Boolean(keyRef && (status === 401 || status === 403));
}

export async function submitWaveSpeedJob(params: {
  apiKey: string; modelSlug: string; payload: Record<string, unknown>; userId?: string; timeoutMs?: number;
}): Promise<Result<WaveSpeedSubmitResult, WaveSpeedClientError>> {
  const { apiKey, modelSlug, payload, userId, timeoutMs = DEFAULT_TIMEOUT_MS } = params;
  const inputErr = validateSubmitInput(modelSlug, payload);
  if (inputErr) return failure(inputErr);

  const keyRef = userId?.trim() || undefined;
  if (!shouldAllowRequest(BREAKER_KEY, keyRef)) {
    return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'WaveSpeedAI circuit breaker open' });
  }

  const targetUrl = `${WAVESPEED_API_BASE}/${modelSlug}`;
  if (!isAllowedWaveSpeedApiUrl(targetUrl)) {
    return failure({ code: 'WAVESPEED_SSRF_BLOCKED', message: 'Disallowed WaveSpeedAI submit URL' });
  }

  try {
    const res = await fetchTimed(
      targetUrl,
      { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
      timeoutMs,
    );
    if (!res.ok) {
      if (shouldTripBreaker(res.status, keyRef)) recordFailure(BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
      return failure({ code: `HTTP_${res.status}`, message: `WaveSpeedAI request failed: ${res.status}`, statusCode: res.status });
    }
    const body = (await res.json()) as WsBody & { data?: WsBody };
    recordSuccess(BREAKER_KEY, keyRef);
    return toSubmitResult(modelSlug, body);
  } catch (err) {
    return failNetwork(err, keyRef);
  }
}

type PollStep = { done: false } | { done: true; result: Result<{ outputUrl: string; predictionId: string }, WaveSpeedClientError> };

async function pollWaveSpeedOnce(targetUrl: string, apiKey: string, timeoutMs: number, keyRef?: string): Promise<PollStep> {
  const res = await fetchTimed(targetUrl, { method: 'GET', headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } }, timeoutMs);
  if (!res.ok) {
    if (shouldTripBreaker(res.status, keyRef)) recordFailure(BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
    return { done: true, result: failure({ code: `HTTP_${res.status}`, message: `WaveSpeedAI poll failed: ${res.status}`, statusCode: res.status }) };
  }
  const parsed = parseEnvelope((await res.json()) as WsBody & { data?: WsBody });
  recordSuccess(BREAKER_KEY, keyRef);
  if (parsed.status === 'completed') {
    if (!parsed.firstOutput || !isAllowedWaveSpeedMediaUrl(parsed.firstOutput)) {
      return { done: true, result: failure({ code: 'WAVESPEED_SSRF_BLOCKED', message: 'WaveSpeedAI completed without allowlisted output URL' }) };
    }
    return { done: true, result: success({ outputUrl: parsed.firstOutput, predictionId: parsed.id }) };
  }
  if (parsed.status === 'failed' || parsed.status === 'error') {
    return { done: true, result: failure({ code: 'WAVESPEED_JOB_FAILED', message: parsed.error ?? 'WaveSpeedAI prediction failed' }) };
  }
  return { done: false };
}

export async function pollWaveSpeedPrediction(params: {
  apiKey: string; predictionId?: string; pollUrl?: string; userId?: string;
  timeoutMs?: number; maxWaitMs?: number; pollIntervalMs?: number;
}): Promise<Result<{ outputUrl: string; predictionId: string }, WaveSpeedClientError>> {
  const { apiKey, predictionId, pollUrl, userId, timeoutMs = DEFAULT_TIMEOUT_MS, maxWaitMs = 120_000, pollIntervalMs = 2_000 } = params;
  const targetUrl =
    pollUrl?.trim() || (predictionId && PRED_ID_RE.test(predictionId) ? `${WAVESPEED_API_BASE}/predictions/${encodeURIComponent(predictionId)}/result` : '');
  if (!isAllowedWaveSpeedApiUrl(targetUrl)) {
    return failure({ code: 'WAVESPEED_SSRF_BLOCKED', message: 'pollUrl must target https://api.wavespeed.ai/api/v3/...' });
  }
  const keyRef = userId?.trim() || undefined;
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() <= deadline) {
    if (!shouldAllowRequest(BREAKER_KEY, keyRef)) {
      return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'WaveSpeedAI circuit breaker open' });
    }
    try {
      const remaining = Math.min(timeoutMs, Math.max(1, deadline - Date.now()));
      const step = await pollWaveSpeedOnce(targetUrl, apiKey, remaining, keyRef);
      if (step.done) return step.result;
    } catch (err) {
      return failNetwork(err, keyRef);
    }
    if (Date.now() + pollIntervalMs > deadline) break;
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
  return failure({ code: 'TIMEOUT', message: `WaveSpeedAI poll timed out after ${maxWaitMs}ms` });
}
