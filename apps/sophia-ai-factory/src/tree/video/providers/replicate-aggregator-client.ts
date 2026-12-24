/**
 * @module tree/video/providers/replicate-aggregator-client
 * SSRF-hardened client for Replicate official models (`/v1/models/{owner}/{name}/predictions`)
 * and version-hash predictions (`/v1/predictions`) with tenant-scoped circuit breaking.
 */

import { success, failure, type Result } from '@/seed/types/result';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { validatePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import type { VideoGenerationJobRequest, VideoGenerationJobResponse } from '@/seed/ai/video-model-radar-types';

const REPLICATE_API_BASE = 'https://api.replicate.com/v1';
const REPLICATE_PREDICTIONS_URL = `${REPLICATE_API_BASE}/predictions`;
const BREAKER_KEY = 'replicate';
const OFFICIAL_SLUG_RE = /^[a-z0-9._-]+\/[a-z0-9._-]+$/i;
const VERSION_ID_RE = /^[a-z0-9._:-]{2,128}$/i;
const PRED_ID_RE = /^[a-z0-9._-]{4,128}$/i;
const DEFAULT_TIMEOUT_MS = 10_000;

export function isAllowedReplicateApiUrl(rawUrl: string): boolean {
  const checked = validatePublicHttpsUrl(rawUrl);
  if (!checked.ok || checked.url.port !== '') return false;
  return checked.url.hostname.toLowerCase() === 'api.replicate.com' && checked.url.pathname.startsWith('/v1/');
}

export function isAllowedReplicateMediaUrl(rawUrl: string): boolean {
  const checked = validatePublicHttpsUrl(rawUrl);
  if (!checked.ok || checked.url.port !== '') return false;
  const host = checked.url.hostname.toLowerCase();
  return host === 'replicate.delivery' || host.endsWith('.replicate.delivery');
}

function resolveTarget(modelId: string): { url: string; mode: 'official' | 'version' } | null {
  const trimmed = modelId.trim();
  if (trimmed.includes('/')) {
    if (!OFFICIAL_SLUG_RE.test(trimmed) || trimmed.split('/').some((s) => s === '.' || s === '..')) return null;
    return { url: `${REPLICATE_API_BASE}/models/${trimmed}/predictions`, mode: 'official' };
  }
  return VERSION_ID_RE.test(trimmed) ? { url: REPLICATE_PREDICTIONS_URL, mode: 'version' } : null;
}

async function fetchTimed(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('TimeoutError: Replicate request timed out')), timeoutMs);
  try {
    return await fetchRejectRedirects(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function extractOutput(output: unknown): string | undefined {
  if (typeof output === 'string') return output;
  return Array.isArray(output) && typeof output[0] === 'string' ? output[0] : undefined;
}

function failNetwork(err: unknown, keyRef?: string): Result<never, { code: string; message: string }> {
  recordFailure(BREAKER_KEY, classifyError(err), keyRef);
  const message = err instanceof Error ? err.message : String(err);
  return failure({ code: message.includes('TimeoutError') ? 'TIMEOUT' : 'NETWORK_ERROR', message });
}

function buildInput(request: VideoGenerationJobRequest): Result<Record<string, unknown>, { code: string; message: string }> {
  const input: Record<string, unknown> = { prompt: request.prompt, aspect_ratio: request.aspectRatio, duration: request.durationSec };
  if (request.imageUrl) {
    const img = validatePublicHttpsUrl(request.imageUrl);
    if (!img.ok) return failure({ code: 'INVALID_MEDIA_URL', message: `Invalid imageUrl: ${img.reason}` });
    input.image = img.url.toString();
  }
  if (request.audioUrl) {
    const aud = validatePublicHttpsUrl(request.audioUrl);
    if (!aud.ok) return failure({ code: 'INVALID_MEDIA_URL', message: `Invalid audioUrl: ${aud.reason}` });
    input.audio = aud.url.toString();
  }
  return success(input);
}

function shouldTripBreaker(status: number, keyRef?: string): boolean {
  return status === 429 || status >= 500 || Boolean(keyRef && (status === 401 || status === 403));
}

export async function submitReplicateVideoJob(
  apiKey: string,
  modelId: string,
  request: VideoGenerationJobRequest,
): Promise<Result<VideoGenerationJobResponse, { code: string; message: string }>> {
  const target = resolveTarget(modelId);
  if (!target || !isAllowedReplicateApiUrl(target.url)) {
    return failure({ code: 'INVALID_MODEL_ID', message: `Invalid Replicate model identifier: ${modelId}` });
  }
  const built = buildInput(request);
  if (!built.ok) return built;

  const keyRef = request.userId?.trim() || undefined;
  if (!shouldAllowRequest(BREAKER_KEY, keyRef)) {
    return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'Replicate circuit breaker open' });
  }

  const body = target.mode === 'official' ? { input: built.value } : { version: modelId.trim(), input: built.value };
  try {
    const res = await fetchTimed(
      target.url,
      { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      DEFAULT_TIMEOUT_MS,
    );
    if (!res.ok) {
      if (shouldTripBreaker(res.status, keyRef)) recordFailure(BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
      return failure({ code: `HTTP_${res.status}`, message: `Replicate request failed: ${res.status}` });
    }
    const data = (await res.json()) as { id?: string; output?: unknown; urls?: { get?: string } };
    recordSuccess(BREAKER_KEY, keyRef);
    const videoUrl = extractOutput(data.output);
    if (videoUrl && !isAllowedReplicateMediaUrl(videoUrl)) {
      return failure({ code: 'REPLICATE_SSRF_BLOCKED', message: 'Replicate returned disallowed media output URL' });
    }
    const statusUrl = data.urls?.get && isAllowedReplicateApiUrl(data.urls.get) ? data.urls.get : undefined;
    return success({
      jobId: data.id ?? `rep_${Date.now()}`,
      aggregator: 'replicate',
      modelId,
      status: videoUrl ? 'COMPLETED' : 'QUEUED',
      videoUrl,
      statusUrl,
      estimatedCostUsd: Math.round(request.durationSec * 0.025 * 1000) / 1000,
    });
  } catch (err) {
    return failNetwork(err, keyRef);
  }
}

type PollStep = { done: false } | { done: true; result: Result<{ outputUrl: string; predictionId: string }, { code: string; message: string }> };

async function pollReplicateOnce(targetUrl: string, apiKey: string, timeoutMs: number, fallbackId?: string, keyRef?: string): Promise<PollStep> {
  const res = await fetchTimed(targetUrl, { method: 'GET', headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } }, timeoutMs);
  if (!res.ok) {
    if (shouldTripBreaker(res.status, keyRef)) recordFailure(BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
    return { done: true, result: failure({ code: `HTTP_${res.status}`, message: `Replicate poll failed: ${res.status}` }) };
  }
  const data = (await res.json()) as { id?: string; status?: string; output?: unknown; error?: string };
  recordSuccess(BREAKER_KEY, keyRef);
  const status = String(data.status ?? '').toLowerCase();
  if (status === 'succeeded') {
    const outputUrl = extractOutput(data.output);
    if (!outputUrl || !isAllowedReplicateMediaUrl(outputUrl)) {
      return { done: true, result: failure({ code: 'REPLICATE_SSRF_BLOCKED', message: 'Replicate succeeded without allowlisted delivery URL' }) };
    }
    return { done: true, result: success({ outputUrl, predictionId: data.id ?? fallbackId ?? `rep_${Date.now()}` }) };
  }
  if (status === 'failed' || status === 'canceled') {
    return { done: true, result: failure({ code: 'REPLICATE_JOB_FAILED', message: data.error ?? `Replicate prediction ${status}` }) };
  }
  return { done: false };
}

export async function pollReplicatePrediction(params: {
  apiKey: string; predictionId?: string; pollUrl?: string; userId?: string;
  timeoutMs?: number; maxWaitMs?: number; pollIntervalMs?: number;
}): Promise<Result<{ outputUrl: string; predictionId: string }, { code: string; message: string }>> {
  const { apiKey, predictionId, pollUrl, userId, timeoutMs = DEFAULT_TIMEOUT_MS, maxWaitMs = 120_000, pollIntervalMs = 2_000 } = params;
  const targetUrl =
    pollUrl?.trim() || (predictionId && PRED_ID_RE.test(predictionId) ? `${REPLICATE_PREDICTIONS_URL}/${encodeURIComponent(predictionId)}` : '');
  if (!isAllowedReplicateApiUrl(targetUrl)) {
    return failure({ code: 'REPLICATE_SSRF_BLOCKED', message: 'pollUrl must target https://api.replicate.com/v1/...' });
  }
  const keyRef = userId?.trim() || undefined;
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() <= deadline) {
    if (!shouldAllowRequest(BREAKER_KEY, keyRef)) {
      return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'Replicate circuit breaker open' });
    }
    try {
      const remaining = Math.min(timeoutMs, Math.max(1, deadline - Date.now()));
      const step = await pollReplicateOnce(targetUrl, apiKey, remaining, predictionId, keyRef);
      if (step.done) return step.result;
    } catch (err) {
      return failNetwork(err, keyRef);
    }
    if (Date.now() + pollIntervalMs > deadline) break;
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }
  return failure({ code: 'TIMEOUT', message: `Replicate poll timed out after ${maxWaitMs}ms` });
}
