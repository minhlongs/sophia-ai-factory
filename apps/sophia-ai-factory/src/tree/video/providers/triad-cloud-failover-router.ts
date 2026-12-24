/**
 * TRIAD-1 3-Pillar BYOK Multi-Cloud Survival Failover Router
 * (`fal-ai` -> `wavespeed` -> `replicate`)
 * @module tree/video/providers/triad-cloud-failover-router
 */

import { success, failure, type Result } from '@/seed/types/result';
import { shouldAllowRequest } from '@/seed/security/circuit-breaker';
import type { VideoGenerationJobRequest, VideoQualityTier, VideoSceneTaskType } from '@/seed/ai/video-model-radar-types';
import { lookupUserApiKey, type ByokProvider, type UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';
import { isAllowedFalMediaUrl, submitFalQueueJob } from '@/tree/video/realism';
import { submitFalVideoJob } from './fal-aggregator-client';
import { submitWaveSpeedJob, resolveWaveSpeedModelSlug, type WaveSpeedTaskIntent } from './wavespeed-ssrf-client';
import { submitReplicateVideoJob } from './replicate-aggregator-client';

export const TRIAD_CLOUD_PILLARS = ['fal-ai', 'wavespeed', 'replicate'] as const;
export type TriadCloudPillar = (typeof TRIAD_CLOUD_PILLARS)[number];
export type TriadMediaTaskIntent = WaveSpeedTaskIntent;

export interface TriadCloudMediaRequest {
  userId: string; campaignId: string; taskIntent: TriadMediaTaskIntent; prompt: string;
  durationSec?: number; aspectRatio?: '9:16' | '16:9' | '1:1';
  imageUrl?: string; audioUrl?: string; generateAudio?: boolean;
  qualityTier?: VideoQualityTier; modelOverrides?: Partial<Record<TriadCloudPillar, string>>;
}

export interface TriadCloudAttempt {
  pillar: TriadCloudPillar; modelId?: string;
  status: 'succeeded' | 'failed' | 'skipped_no_key' | 'skipped_breaker_open';
  code?: string; message?: string; latencyMs: number;
}

export interface TriadCloudRouteSuccess {
  selectedPillar: TriadCloudPillar; modelId: string; jobId: string;
  status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED'; outputUrl?: string; pollUrl?: string;
  failoverOccurred: boolean; attempts: TriadCloudAttempt[];
}

export interface TriadCloudRouteFailure { code: string; message: string; attempts: TriadCloudAttempt[]; }
export interface TriadCloudRouterDeps {
  lookupKey?: (userId: string, pillar: TriadCloudPillar) => Promise<UserApiKeyLookupResult>;
  isBreakerAllowed?: (pillar: TriadCloudPillar, userId: string) => boolean;
}

const NON_RETRYABLE_CODES = new Set(['INVALID_MEDIA_URL', 'INVALID_MODEL_ID', 'HTTP_400', 'HTTP_422']);
const FAILOVER_HTTP_CODES = new Set(['HTTP_401', 'HTTP_402', 'HTTP_403', 'HTTP_408', 'HTTP_429']);
const FAL_TASK_MODELS: Readonly<Record<TriadMediaTaskIntent, string>> = {
  talking_head: 'fal-ai/bytedance/omnihuman/v1.5',
  cinema_broll: 'fal-ai/veo3.1/fast',
  tts_audio: 'fal-ai/minimax/speech-02-turbo',
  portrait_image: 'fal-ai/flux/schnell',
};
const REPLICATE_TASK_MODELS: Readonly<Record<TriadMediaTaskIntent, string>> = {
  talking_head: 'kwaivgi/kling-v2.1',
  cinema_broll: 'bytedance/seedance-1-pro',
  tts_audio: 'minimax/speech-02-turbo',
  portrait_image: 'black-forest-labs/flux-schnell',
};

function isFailoverEligible(code: string): boolean {
  if (NON_RETRYABLE_CODES.has(code)) return false;
  if (code === 'CIRCUIT_BREAKER_OPEN' || code === 'NETWORK_ERROR' || code === 'TIMEOUT' || FAILOVER_HTTP_CODES.has(code)) {
    return true;
  }
  const match = /^HTTP_(\d{3})$/.exec(code);
  return match ? Number(match[1]) >= 500 : false;
}

function resolvePillarModel(pillar: TriadCloudPillar, req: TriadCloudMediaRequest): string {
  const override = req.modelOverrides?.[pillar];
  if (override) return override;
  if (pillar === 'wavespeed') return resolveWaveSpeedModelSlug(req.taskIntent, { qualityTier: req.qualityTier });
  if (pillar === 'fal-ai') {
    if (req.taskIntent === 'talking_head' && req.qualityTier === 'cost_optimized') return 'fal-ai/kling-video/ai-avatar/v2/standard';
    return FAL_TASK_MODELS[req.taskIntent];
  }
  if (req.taskIntent === 'cinema_broll') {
    if (req.qualityTier === 'cost_optimized') return 'wan-video/wan-2.2-i2v-a14b';
    if (req.qualityTier === 'balanced') return 'minimax/hailuo-02';
  }
  return REPLICATE_TASK_MODELS[req.taskIntent];
}

function toVideoRequest(req: TriadCloudMediaRequest): VideoGenerationJobRequest {
  const sceneTask: VideoSceneTaskType = req.taskIntent === 'talking_head' ? 'AVATAR_TALKING_HEAD' : 'BROLL_TECH_LOOP';
  return {
    userId: req.userId, campaignId: req.campaignId, sceneTask, prompt: req.prompt,
    durationSec: req.durationSec ?? 5, aspectRatio: req.aspectRatio ?? '9:16',
    imageUrl: req.imageUrl, audioUrl: req.audioUrl, generateAudio: req.generateAudio, qualityTier: req.qualityTier,
  };
}

type PillarDispatchResult = Result<Omit<TriadCloudRouteSuccess, 'failoverOccurred' | 'attempts'>, { code: string; message: string }>;

async function dispatchFalNonVideo(apiKey: string, modelId: string, req: TriadCloudMediaRequest): Promise<PillarDispatchResult> {
  const payload = req.taskIntent === 'tts_audio' ? { text: req.prompt } : { prompt: req.prompt, aspect_ratio: req.aspectRatio ?? '9:16' };
  const submitted = await submitFalQueueJob({ apiKey, modelId, payload, userId: req.userId });
  if (!submitted.ok) return failure({ code: submitted.error.code, message: submitted.error.message });
  const raw = submitted.value.raw;
  const candidateUrl =
    req.taskIntent === 'tts_audio'
      ? (raw.audio as { url?: string } | undefined)?.url
      : (raw.images as Array<{ url?: string }> | undefined)?.[0]?.url;
  if (candidateUrl && !isAllowedFalMediaUrl(candidateUrl)) {
    return failure({ code: 'FAL_SSRF_BLOCKED', message: 'fal.ai returned disallowed media output URL' });
  }
  return success({
    selectedPillar: 'fal-ai', modelId, jobId: submitted.value.requestId,
    status: candidateUrl ? 'COMPLETED' : submitted.value.status, outputUrl: candidateUrl, pollUrl: submitted.value.statusUrl,
  });
}

async function dispatchToPillar(pillar: TriadCloudPillar, apiKey: string, modelId: string, req: TriadCloudMediaRequest): Promise<PillarDispatchResult> {
  if (pillar === 'wavespeed') {
    const payload: Record<string, unknown> = {
      prompt: req.prompt, aspect_ratio: req.aspectRatio ?? '9:16', duration: req.durationSec ?? 5,
      ...(req.imageUrl ? { image: req.imageUrl } : {}), ...(req.audioUrl ? { audio: req.audioUrl } : {}),
    };
    const res = await submitWaveSpeedJob({ apiKey, modelSlug: modelId, payload, userId: req.userId });
    if (!res.ok) return failure({ code: res.error.code, message: res.error.message });
    return success({
      selectedPillar: 'wavespeed', modelId: res.value.modelSlug, jobId: res.value.predictionId,
      status: res.value.status, outputUrl: res.value.outputUrl, pollUrl: res.value.pollUrl,
    });
  }
  if (pillar === 'fal-ai' && (req.taskIntent === 'tts_audio' || req.taskIntent === 'portrait_image')) {
    return dispatchFalNonVideo(apiKey, modelId, req);
  }
  const videoReq = toVideoRequest(req);
  const res = pillar === 'fal-ai' ? await submitFalVideoJob(apiKey, modelId, videoReq) : await submitReplicateVideoJob(apiKey, modelId, videoReq);
  if (!res.ok) return failure(res.error);
  return success({
    selectedPillar: pillar, modelId: res.value.modelId, jobId: res.value.jobId,
    status: res.value.status, outputUrl: res.value.videoUrl, pollUrl: res.value.statusUrl,
  });
}

export async function routeTriadCloudMediaJob(
  request: TriadCloudMediaRequest,
  deps: TriadCloudRouterDeps = {},
): Promise<Result<TriadCloudRouteSuccess, TriadCloudRouteFailure>> {
  const lookupKey = deps.lookupKey ?? ((uid, p) => lookupUserApiKey(uid, p as ByokProvider));
  const isAllowed = deps.isBreakerAllowed ?? ((p, uid) => shouldAllowRequest(p, uid.trim() || undefined));

  const lookups = await Promise.all(TRIAD_CLOUD_PILLARS.map((p) => lookupKey(request.userId, p)));
  const broken = lookups.find((l) => l.status !== 'FOUND' && l.status !== 'NOT_CONFIGURED');
  if (broken) {
    return failure({ code: `BYOK_${broken.status}`, message: 'Unable to load stored BYOK credentials', attempts: [] });
  }

  const attempts: TriadCloudAttempt[] = [];
  let configuredCount = 0;

  for (let i = 0; i < TRIAD_CLOUD_PILLARS.length; i++) {
    const pillar = TRIAD_CLOUD_PILLARS[i];
    const lookup = lookups[i];
    if (lookup.status !== 'FOUND') {
      attempts.push({ pillar, status: 'skipped_no_key', code: 'BYOK_KEY_MISSING', latencyMs: 0 });
      continue;
    }
    configuredCount++;
    if (!isAllowed(pillar, request.userId)) {
      attempts.push({ pillar, status: 'skipped_breaker_open', code: 'CIRCUIT_BREAKER_OPEN', latencyMs: 0 });
      continue;
    }

    const modelId = resolvePillarModel(pillar, request);
    const started = Date.now();
    const res = await dispatchToPillar(pillar, lookup.key, modelId, request);
    const latencyMs = Math.max(0, Date.now() - started);

    if (res.ok) {
      const failoverOccurred = attempts.some((a) => a.status === 'failed' || a.status === 'skipped_breaker_open');
      attempts.push({ pillar, modelId: res.value.modelId, status: 'succeeded', latencyMs });
      return success({ ...res.value, failoverOccurred, attempts });
    }
    attempts.push({ pillar, modelId, status: 'failed', code: res.error.code, message: res.error.message, latencyMs });
    if (!isFailoverEligible(res.error.code)) {
      return failure({ code: res.error.code, message: res.error.message, attempts });
    }
  }

  if (configuredCount === 0) {
    return failure({ code: 'BYOK_KEY_MISSING', message: 'No fal-ai, wavespeed, or replicate BYOK key found', attempts });
  }
  return failure({ code: 'ALL_TRIAD_PILLARS_FAILED', message: 'All configured TRIAD cloud pillars failed', attempts });
}

export const routeTriadCloudJob = routeTriadCloudMediaJob;
