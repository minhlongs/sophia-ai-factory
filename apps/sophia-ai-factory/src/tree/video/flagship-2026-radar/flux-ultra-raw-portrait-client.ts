/**
 * FLUX1.1 [pro] Ultra Raw Candid Portrait Client (BYOK `FAL_KEY`)
 *
 * Synthesizes photorealistic 2K candid smartphone KOL portraits via Black Forest Labs:
 * - Primary:  `fal-ai/flux-pro/v1.1-ultra` with `raw: true` (candid photography, zero AI plastic sheen)
 * - Failover: `fal-ai/flux-2-pro` on 429 / 5xx / network errors
 *
 * Security invariants:
 * - All queue requests run through SSRF-guarded `submitFalQueueJob` / `pollFalQueueStatus`.
 * - Returned `images[0].url` MUST pass `isAllowedFalMediaUrl` (`https://*.fal.media`).
 *
 * Layer: tree (imports seed + sibling tree/video/realism SSRF client only)
 * @module tree/video/flagship-2026-radar/flux-ultra-raw-portrait-client
 */

import { failure, success, type Result } from '@/seed/types/result';
import { getFalModelPriceCents } from '@/seed/config/fal-pricing';
import {
  isAllowedFalMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';

export const FAL_FLUX_11_PRO_ULTRA_MODEL = 'fal-ai/flux-pro/v1.1-ultra';
export const FAL_FLUX_2_PRO_MODEL = 'fal-ai/flux-2-pro';

export type FluxUltraAspectRatio = '9:16' | '16:9' | '1:1';

export interface FluxUltraRawImageParams {
  apiKey: string;
  prompt: string;
  aspectRatio?: FluxUltraAspectRatio;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}

export interface FluxUltraRawImageResult {
  imageUrl: string;
  modelId: string;
  requestId: string;
  usedFallbackModel: boolean;
  estimatedCostCents: number;
}

function extractValidatedImageUrl(raw: Record<string, unknown>): string | null {
  const images = raw.images;
  if (!Array.isArray(images) || images.length === 0) return null;
  const first = images[0] as { url?: unknown } | undefined;
  if (typeof first?.url !== 'string') return null;
  const trimmed = first.url.trim();
  if (!trimmed || !isAllowedFalMediaUrl(trimmed)) return null;
  return new URL(trimmed).toString();
}

function mapFlux2ProImageSize(aspectRatio: FluxUltraAspectRatio): string {
  if (aspectRatio === '16:9') return 'landscape_16_9';
  if (aspectRatio === '1:1') return 'square_hd';
  return 'portrait_16_9';
}

function isRetryableFluxFailoverError(err: FalClientError): boolean {
  if (
    err.statusCode === 401 ||
    err.statusCode === 403 ||
    err.code === 'CIRCUIT_BREAKER_OPEN' ||
    err.code === 'INVALID_MODEL_ID' ||
    err.code === 'INVALID_PROMPT'
  ) {
    return false;
  }
  return (
    err.statusCode === 429 ||
    (err.statusCode !== undefined && err.statusCode >= 500) ||
    err.code === 'NETWORK_ERROR'
  );
}

async function runSingleFluxModel(params: {
  apiKey: string;
  modelId: string;
  payload: Record<string, unknown>;
  usedFallbackModel: boolean;
  userId?: string;
  maxWaitMs: number;
  pollIntervalMs: number;
}): Promise<Result<FluxUltraRawImageResult, FalClientError>> {
  const submitted = await submitFalQueueJob({
    apiKey: params.apiKey,
    modelId: params.modelId,
    payload: params.payload,
    userId: params.userId,
    rtkOptions: { injectAntiGibberishNegative: false },
  });
  if (!submitted.ok) return submitted;

  const immediateUrl = extractValidatedImageUrl(submitted.value.raw);
  if (immediateUrl) {
    return success({
      imageUrl: immediateUrl,
      modelId: params.modelId,
      requestId: submitted.value.requestId,
      usedFallbackModel: params.usedFallbackModel,
      estimatedCostCents: getFalModelPriceCents(params.modelId) ?? 6,
    });
  }

  if (!submitted.value.statusUrl) {
    return failure({
      code: 'FAL_MISSING_IMAGE_URL',
      message: `fal.ai image job (${params.modelId}) returned neither images[0].url nor status_url`,
    });
  }

  const polled = await pollFalQueueStatus({
    apiKey: params.apiKey,
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    userId: params.userId,
    maxWaitMs: params.maxWaitMs,
    pollIntervalMs: params.pollIntervalMs,
  });
  if (!polled.ok) return polled;

  const polledUrl = extractValidatedImageUrl(polled.value);
  if (!polledUrl) {
    return failure({
      code: 'FAL_SSRF_OR_MISSING_IMAGE_URL',
      message: `fal.ai image job (${params.modelId}) completed without an allowlisted *.fal.media image URL`,
    });
  }

  return success({
    imageUrl: polledUrl,
    modelId: params.modelId,
    requestId: submitted.value.requestId,
    usedFallbackModel: params.usedFallbackModel,
    estimatedCostCents: getFalModelPriceCents(params.modelId) ?? 6,
  });
}

/**
 * Generates a 2K candid raw portrait image using `fal-ai/flux-pro/v1.1-ultra` (`raw: true`),
 * automatically failing over to `fal-ai/flux-2-pro` on 429 / 5xx / network faults.
 */
export async function generateFluxUltraRawImage(
  params: FluxUltraRawImageParams,
): Promise<Result<FluxUltraRawImageResult, FalClientError>> {
  const prompt = params.prompt.trim();
  if (!prompt) {
    return failure({ code: 'INVALID_PROMPT', message: 'Portrait prompt must not be empty' });
  }
  const aspectRatio: FluxUltraAspectRatio = params.aspectRatio ?? '9:16';
  const maxWaitMs =
    typeof params.maxWaitMs === 'number' && Number.isFinite(params.maxWaitMs)
      ? Math.max(0, Math.floor(params.maxWaitMs))
      : 60_000;
  const pollIntervalMs =
    typeof params.pollIntervalMs === 'number' && Number.isFinite(params.pollIntervalMs)
      ? Math.max(1, Math.floor(params.pollIntervalMs))
      : 2_000;

  const ultraRes = await runSingleFluxModel({
    apiKey: params.apiKey,
    modelId: FAL_FLUX_11_PRO_ULTRA_MODEL,
    payload: {
      prompt,
      aspect_ratio: aspectRatio,
      raw: true,
      output_format: 'jpeg',
      safety_tolerance: '2',
    },
    usedFallbackModel: false,
    userId: params.userId,
    maxWaitMs,
    pollIntervalMs,
  });

  if (ultraRes.ok || !isRetryableFluxFailoverError(ultraRes.error)) {
    return ultraRes;
  }

  return runSingleFluxModel({
    apiKey: params.apiKey,
    modelId: FAL_FLUX_2_PRO_MODEL,
    payload: {
      prompt,
      image_size: mapFlux2ProImageSize(aspectRatio),
    },
    usedFallbackModel: true,
    userId: params.userId,
    maxWaitMs,
    pollIntervalMs,
  });
}
