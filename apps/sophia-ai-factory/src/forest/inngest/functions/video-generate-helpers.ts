/**
 * Shared helpers for video generation pipeline.
 *
 * Extracted from video-generate.ts to keep modules under 200 lines.
 * Contains: progress emission, checkpoint writing, client factories,
 * R2 upload/download, and poll constants.
 *
 * @module forest/inngest/functions/video-generate-helpers
 */

import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: video generation service clients
import { WanVideoClient } from '@/land/video/generation/wan21-client';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: video generation service clients
import { FishSpeechClient } from '@/land/video/generation/fish-speech-client';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration: R2 bucket binding
import { getVideoBucket } from '@/land/video/storage/r2-binding';
import { CheckpointService } from '@/forest/pipeline';
import {
  uploadBufferWithBucketGetter,
  streamToR2WithBucketGetter,
  downloadToBuffer,
} from './video-generate-storage';

export { getVideoBucket, downloadToBuffer };

// ── Constants ─────────────────────────────────────────────────────────────

export const POLL_INTERVAL_MS = 20_000;
export const POLL_MAX_ATTEMPTS = 18;

// ── Types ─────────────────────────────────────────────────────────────────

export interface ProgressPayload {
  type: 'campaign.progress';
  campaignId: string;
  step: 'scripting' | 'tts' | 'visual' | 'compose' | 'publish' | 'complete' | 'error';
  progress: number;
  message: string;
  timestamp: number;
}

// ── Progress Emission ─────────────────────────────────────────────────────

export async function emitProgress(
  campaignId: string,
  step: ProgressPayload['step'],
  progress: number,
  message: string,
): Promise<void> {
  const payload: ProgressPayload = {
    type: 'campaign.progress',
    campaignId,
    step,
    progress,
    message,
    timestamp: Date.now(),
  };
  await inngest.send({
    id: `progress-${campaignId}-${step}-${payload.timestamp}`,
    name: 'campaign.progress',
    data: payload,
  });
  logger.info('[videoGenerate] Progress emitted', { campaignId, step, progress, message });
}

// ── Checkpoint Writing ────────────────────────────────────────────────────

export async function writeStageCheckpoint(
  pipelineId: string,
  stage: string,
  status: 'in_progress' | 'completed' | 'failed' | 'skipped',
  tenantId: string,
  artifacts: Record<string, unknown> = {},
  error?: string,
): Promise<void> {
  try {
    const svc = new CheckpointService(tenantId);
    await svc.writeCheckpoint(pipelineId, stage, status, artifacts, {
      pipelineType: 'video_generation',
      error,
    });
  } catch (err) {
    logger.warn('[videoGenerate] Checkpoint write failed (non-fatal)', {
      pipelineId,
      stage,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

// ── Client Factories (Strict BYOK — F14: no operator env fallbacks) ───────

export function getWanClient(apiKey?: string): WanVideoClient {
  const trimmed = apiKey?.trim();
  if (!trimmed) {
    throw new Error('[videoGenerate] BYOK_REQUIRED: Wan API key must be provided by customer BYOK');
  }
  return new WanVideoClient({ apiKey: trimmed });
}

export function getFishSpeechClient(apiKey?: string): FishSpeechClient {
  const trimmed = apiKey?.trim();
  if (!trimmed) {
    throw new Error('[videoGenerate] BYOK_REQUIRED: Fish Speech API key must be provided by customer BYOK');
  }
  return new FishSpeechClient({ apiKey: trimmed });
}

// ── R2 Upload ─────────────────────────────────────────────────────────────

export async function uploadBufferToR2(
  key: string,
  data: ArrayBuffer,
  contentType: string,
): Promise<void> {
  return uploadBufferWithBucketGetter(getVideoBucket, key, data, contentType);
}

export async function streamUrlToVideoBucket(
  url: string,
  key: string,
  contentType: string,
): Promise<void> {
  return streamToR2WithBucketGetter(getVideoBucket, url, key, contentType);
}
