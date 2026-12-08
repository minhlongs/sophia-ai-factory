/**
 * @module tree/video/providers/unified-video-router
 * Unified BYOK Video Router with Circuit Breaker and automatic failover.
 */

import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { rankModelsForTask } from '@/tree/video/radar/model-radar-scorer';
import { submitFalVideoJob } from './fal-aggregator-client';
import { submitReplicateVideoJob } from './replicate-aggregator-client';
import { failure, type Result } from '@/seed/types/result';
import type { VideoGenerationJobRequest, VideoGenerationJobResponse } from '@/seed/ai/video-model-radar-types';

async function trySubmitCandidate(
  candidate: { aggregator: string; modelId: string },
  falKey: string | null,
  replicateKey: string | null,
  request: VideoGenerationJobRequest,
): Promise<Result<VideoGenerationJobResponse, { code: string; message: string }> | null> {
  if (candidate.aggregator === 'fal-ai' && falKey) {
    return submitFalVideoJob(falKey, candidate.modelId, request);
  }
  if (candidate.aggregator === 'replicate' && replicateKey) {
    return submitReplicateVideoJob(replicateKey, candidate.modelId, request);
  }
  return null;
}

export async function routeVideoGenerationJob(
  request: VideoGenerationJobRequest,
): Promise<Result<VideoGenerationJobResponse, { code: string; message: string }>> {
  const ranked = rankModelsForTask(request.sceneTask);
  if (ranked.length === 0) {
    return failure({ code: 'NO_ACTIVE_MODELS', message: `No active models for ${request.sceneTask}` });
  }

  const [falLookup, replicateLookup] = await Promise.all([
    lookupUserApiKey(request.userId, 'fal-ai'),
    lookupUserApiKey(request.userId, 'replicate'),
  ]);

  const brokenLookup = [falLookup, replicateLookup].find(
    (l) => l.status !== 'FOUND' && l.status !== 'NOT_CONFIGURED',
  );
  if (brokenLookup) {
    return failure({
      code: `BYOK_${brokenLookup.status}`,
      message: 'Unable to load stored BYOK credentials',
    });
  }

  const falKey = falLookup.status === 'FOUND' ? falLookup.key : null;
  const replicateKey = replicateLookup.status === 'FOUND' ? replicateLookup.key : null;

  for (const candidate of ranked) {
    const res = await trySubmitCandidate(candidate, falKey, replicateKey, request);
    if (res?.ok) return res;
  }

  if (!falKey && !replicateKey) {
    return failure({ code: 'BYOK_KEY_MISSING', message: 'No fal-ai or replicate BYOK key found for user' });
  }

  return failure({ code: 'ALL_PROVIDERS_FAILED', message: 'All candidate models/providers failed' });
}
