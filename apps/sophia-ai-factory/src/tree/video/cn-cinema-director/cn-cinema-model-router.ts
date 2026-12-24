/**
 * Multi-Model Chinese HD Cinema Router & Failover Client (BYOK `FAL_KEY`)
 *
 * Routes each cinematic intent to the optimal Chinese HD engine and fails over
 * deterministically on `429`/`5xx`/network faults using the shared SSRF-guarded
 * fal.ai queue client.
 *
 * Layer: tree (imports seed + sibling tree/video/realism SSRF client only)
 * @module tree/video/cn-cinema-director/cn-cinema-model-router
 */

import { success, failure, type Result } from '@/seed/types/result';
import {
  isAllowedFalMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  CN_CINEMA_MODELS,
  buildCnCinemaFalPayload,
  estimateCnCinemaCostCents,
  estimateCnCinemaCostUsd,
  resolveBilledDurationSec,
  type CinemaAspectRatio,
  type CnCinemaJobIntent,
  type CnCinemaJobRequest,
  type CnCinemaModelId,
  type ViduMovementAmplitude,
} from './cn-cinema-payload-builder';

export {
  CN_CINEMA_MODELS,
  buildCnCinemaFalPayload,
  estimateCnCinemaCostCents,
  estimateCnCinemaCostUsd,
  resolveBilledDurationSec,
  type CinemaAspectRatio,
  type CnCinemaJobIntent,
  type CnCinemaJobRequest,
  type CnCinemaModelId,
  type ViduMovementAmplitude,
};

export interface CnCinemaJobResponse {
  jobId: string;
  modelId: CnCinemaModelId;
  attemptedModels: CnCinemaModelId[];
  status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  videoUrl?: string;
  statusUrl?: string;
  responseUrl?: string;
  estimatedCostUsd: number;
  estimatedCostCents: number;
}

function extractValidatedFalVideoUrl(raw: Record<string, unknown>): string | undefined {
  const video = raw.video;
  if (!video || typeof video !== 'object') return undefined;
  const candidate = (video as { url?: unknown }).url;
  if (typeof candidate !== 'string') return undefined;
  return isAllowedFalMediaUrl(candidate) ? new URL(candidate.trim()).toString() : undefined;
}

export function resolveCnCinemaRoute(
  intent: CnCinemaJobIntent,
  hasImage: boolean,
  hasReferences: boolean,
): { primaryModel: CnCinemaModelId; failoverModels: CnCinemaModelId[] } {
  const seedanceFast = hasImage
    ? CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V
    : CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_T2V;
  const hailuo = hasImage ? CN_CINEMA_MODELS.HAILUO_02_PRO_I2V : CN_CINEMA_MODELS.HAILUO_02_PRO_T2V;
  const klingV3 = hasImage ? CN_CINEMA_MODELS.KLING_V3_PRO_I2V : CN_CINEMA_MODELS.KLING_V3_PRO_T2V;

  switch (intent) {
    case 'multi_shot_story':
      return { primaryModel: seedanceFast, failoverModels: [klingV3, hailuo] };
    case 'precision_camera_blocking':
      return { primaryModel: hailuo, failoverModels: [seedanceFast, klingV3] };
    case 'multi_entity_consistency':
      return hasReferences
        ? { primaryModel: CN_CINEMA_MODELS.VIDU_Q2_REF2V, failoverModels: [seedanceFast, hailuo] }
        : { primaryModel: seedanceFast, failoverModels: [klingV3, hailuo] };
    case 'human_physics_realism':
      return { primaryModel: klingV3, failoverModels: [seedanceFast, hailuo] };
    case 'logo_text_preservation':
      return hasImage
        ? {
            primaryModel: CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V,
            failoverModels: [CN_CINEMA_MODELS.KLING_V4_PRO_I2V, seedanceFast],
          }
        : { primaryModel: klingV3, failoverModels: [seedanceFast, hailuo] };
    case 'vietnamese_native_hero':
      return hasImage
        ? {
            primaryModel: CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V,
            failoverModels: [CN_CINEMA_MODELS.KLING_V4_PRO_I2V, CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V],
          }
        : { primaryModel: seedanceFast, failoverModels: [klingV3, hailuo] };
  }
}

function isRetryableFailoverError(err: FalClientError): boolean {
  if (err.statusCode === 401 || err.statusCode === 403) return false;
  if (
    err.code === 'CIRCUIT_BREAKER_OPEN' ||
    err.code === 'INVALID_MEDIA_URL' ||
    err.code === 'INVALID_MODEL_ID' ||
    err.code === 'INVALID_PROMPT' ||
    err.code === 'INVALID_REFERENCE_COUNT' ||
    err.code === 'SEEDANCE_25_REAL_FACE_PROHIBITED'
  ) {
    return false;
  }
  return (
    err.statusCode === 429 ||
    (err.statusCode !== undefined && err.statusCode >= 500) ||
    err.code === 'NETWORK_ERROR'
  );
}

export async function submitCnCinemaJobWithFailover(
  request: CnCinemaJobRequest,
): Promise<Result<CnCinemaJobResponse, FalClientError>> {
  const hasReferences = Boolean(request.referenceImageUrls && request.referenceImageUrls.length > 0);
  const effectiveImageUrl = request.imageUrl ?? request.referenceImageUrls?.[0];
  const { primaryModel, failoverModels } = resolveCnCinemaRoute(
    request.intent,
    Boolean(effectiveImageUrl),
    hasReferences,
  );
  const candidates: CnCinemaModelId[] = [primaryModel, ...failoverModels];
  const attemptedModels: CnCinemaModelId[] = [];
  let lastError: FalClientError = { code: 'UNKNOWN', message: 'No cinema model candidates available' };

  for (const modelId of candidates) {
    attemptedModels.push(modelId);
    const built = buildCnCinemaFalPayload(modelId, { ...request, imageUrl: effectiveImageUrl });
    if (!built.ok) return built;

    const submitted = await submitFalQueueJob({
      apiKey: request.apiKey,
      modelId,
      payload: built.value,
      userId: request.userId,
    });

    if (submitted.ok) {
      const videoUrl = extractValidatedFalVideoUrl(submitted.value.raw);
      const billedSec = resolveBilledDurationSec(modelId, request.durationSec);
      return success({
        jobId: submitted.value.requestId,
        modelId,
        attemptedModels,
        status: videoUrl ? 'COMPLETED' : submitted.value.status,
        videoUrl,
        statusUrl: submitted.value.statusUrl,
        responseUrl: submitted.value.responseUrl,
        estimatedCostUsd: estimateCnCinemaCostUsd(modelId, billedSec) ?? 0,
        estimatedCostCents: estimateCnCinemaCostCents(modelId, billedSec) ?? 0,
      });
    }

    lastError = submitted.error;
    if (!isRetryableFailoverError(submitted.error)) {
      return failure(submitted.error);
    }
  }

  return failure(lastError);
}

export async function pollCnCinemaJobStatus(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<{ videoUrl?: string; raw: Record<string, unknown> }, FalClientError>> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;
  const videoUrl = extractValidatedFalVideoUrl(polled.value);
  return success({ videoUrl, raw: polled.value });
}
