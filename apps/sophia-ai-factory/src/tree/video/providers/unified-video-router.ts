/**
 * @module tree/video/providers/unified-video-router
 * Unified BYOK Video Router with Circuit Breaker, quality-tier preference, and automatic failover.
 */

import { lookupUserApiKey, type UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';
import { rankModelsForTask } from '@/tree/video/radar/model-radar-scorer';
import { submitFalVideoJob } from './fal-aggregator-client';
import { submitReplicateVideoJob } from './replicate-aggregator-client';
import { resolveWaveSpeedModelSlug, submitWaveSpeedJob } from './wavespeed-ssrf-client';
import { failure, success, type Result } from '@/seed/types/result';
import type { VideoGenerationJobRequest, VideoGenerationJobResponse } from '@/seed/ai/video-model-radar-types';
import {
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
} from '@/tree/video/realism';

interface RankedCandidate {
  aggregator: string;
  modelId: string;
}

type VideoJobResult = Result<VideoGenerationJobResponse, { code: string; message: string }>;

function normalizeLookup(result: UserApiKeyLookupResult | undefined): UserApiKeyLookupResult {
  return result ?? { status: 'NOT_CONFIGURED' };
}

function orderCandidatesForQualityTier(
  candidates: RankedCandidate[],
  request: VideoGenerationJobRequest,
): RankedCandidate[] {
  if (request.sceneTask !== 'AVATAR_TALKING_HEAD') return candidates;

  const preferredFalModel =
    request.qualityTier === 'cost_optimized'
      ? FAL_KLING_AVATAR_V2_STANDARD_MODEL
      : FAL_KLING_AVATAR_V2_PRO_MODEL;

  return [...candidates].sort((a, b) => {
    const aPreferred = a.modelId === preferredFalModel ? 1 : 0;
    const bPreferred = b.modelId === preferredFalModel ? 1 : 0;
    return bPreferred - aPreferred;
  });
}

async function resolveVideoByokCredentials(userId: string): Promise<
  Result<
    { falKey: string | null; wavespeedKey: string | null; replicateKey: string | null },
    { code: string; message: string }
  >
> {
  const [rawFal, rawWs, rawRep] = await Promise.all([
    lookupUserApiKey(userId, 'fal-ai'),
    lookupUserApiKey(userId, 'wavespeed'),
    lookupUserApiKey(userId, 'replicate'),
  ]);

  const falLookup = normalizeLookup(rawFal);
  const wavespeedLookup = normalizeLookup(rawWs);
  const replicateLookup = normalizeLookup(rawRep);

  const broken = [falLookup, wavespeedLookup, replicateLookup].find(
    (l) => l.status !== 'FOUND' && l.status !== 'NOT_CONFIGURED',
  );
  if (broken) {
    return failure({
      code: `BYOK_${broken.status}`,
      message: 'Unable to load stored BYOK credentials',
    });
  }

  return success({
    falKey: falLookup.status === 'FOUND' ? falLookup.key : null,
    wavespeedKey: wavespeedLookup.status === 'FOUND' ? wavespeedLookup.key : null,
    replicateKey: replicateLookup.status === 'FOUND' ? replicateLookup.key : null,
  });
}

async function trySubmitWaveSpeedFailover(
  wavespeedKey: string,
  request: VideoGenerationJobRequest,
): Promise<VideoJobResult> {
  const intent = request.sceneTask === 'AVATAR_TALKING_HEAD' ? 'talking_head' : 'cinema_broll';
  const modelSlug = resolveWaveSpeedModelSlug(intent, { qualityTier: request.qualityTier });
  const payload: Record<string, unknown> = {
    prompt: request.prompt,
    duration: request.durationSec,
    aspect_ratio: request.aspectRatio,
    ...(request.imageUrl ? { image: request.imageUrl } : {}),
    ...(request.audioUrl ? { audio: request.audioUrl } : {}),
  };
  const submitted = await submitWaveSpeedJob({
    apiKey: wavespeedKey,
    modelSlug,
    payload,
    userId: request.userId,
  });
  if (!submitted.ok) {
    return failure({ code: submitted.error.code, message: submitted.error.message });
  }
  return success({
    jobId: submitted.value.predictionId,
    aggregator: 'wavespeed',
    modelId: submitted.value.modelSlug,
    status: submitted.value.status,
    videoUrl: submitted.value.outputUrl,
    statusUrl: submitted.value.pollUrl,
    responseUrl: submitted.value.pollUrl,
    estimatedCostUsd: 0.05 * Math.max(1, request.durationSec || 5),
  });
}

async function tryRankedAggregator(
  ranked: RankedCandidate[],
  aggregator: 'fal-ai' | 'replicate',
  apiKey: string | null,
  request: VideoGenerationJobRequest,
): Promise<VideoJobResult | null> {
  if (!apiKey) return null;
  const submit = aggregator === 'fal-ai' ? submitFalVideoJob : submitReplicateVideoJob;
  for (const candidate of ranked) {
    if (candidate.aggregator !== aggregator) continue;
    const res = await submit(apiKey, candidate.modelId, request);
    if (res.ok) return res;
  }
  return null;
}

export async function routeVideoGenerationJob(
  request: VideoGenerationJobRequest,
): Promise<VideoJobResult> {
  const ranked = orderCandidatesForQualityTier(rankModelsForTask(request.sceneTask), request);
  if (ranked.length === 0) {
    return failure({ code: 'NO_ACTIVE_MODELS', message: `No active models for ${request.sceneTask}` });
  }

  const creds = await resolveVideoByokCredentials(request.userId);
  if (!creds.ok) return creds;
  const { falKey, wavespeedKey, replicateKey } = creds.value;

  const falRes = await tryRankedAggregator(ranked, 'fal-ai', falKey, request);
  if (falRes) return falRes;

  if (wavespeedKey) {
    const wsRes = await trySubmitWaveSpeedFailover(wavespeedKey, request);
    if (wsRes.ok) return wsRes;
  }

  const repRes = await tryRankedAggregator(ranked, 'replicate', replicateKey, request);
  if (repRes) return repRes;

  if (!falKey && !wavespeedKey && !replicateKey) {
    return failure({
      code: 'BYOK_KEY_MISSING',
      message: 'No fal-ai, wavespeed, or replicate BYOK key found for user',
    });
  }

  return failure({ code: 'ALL_PROVIDERS_FAILED', message: 'All candidate models/providers failed' });
}
