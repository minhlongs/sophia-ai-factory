import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  submitFalQueueJob: vi.fn(),
  pollFalQueueStatus: vi.fn(),
}));

vi.mock('@/tree/video/realism', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/realism')>();
  return {
    ...actual,
    submitFalQueueJob: mocks.submitFalQueueJob,
    pollFalQueueStatus: mocks.pollFalQueueStatus,
  };
});

import {
  DEFAULT_FAL_PER_SECOND_PRICING_USD,
  MUSE_VIDEO2_ALLOWED_FAL_MODELS,
  MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS,
  estimateFalMediaCostCents,
  estimateFalMediaCostUsd,
  getFalPerSecondRateUsd,
  isDoubleBilledMuse2EditEndpoint,
} from '@/seed/config/fal-pricing';
import {
  DEFAULT_2027_RADAR_CATALOG,
  type VideoGenerationJobRequest,
} from '@/seed/ai/video-model-radar-types';
import { clampMuse2DurationSec, submitFalVideoJob } from '../fal-aggregator-client';

const BASE_REQUEST: VideoGenerationJobRequest = {
  userId: 'user-muse2-1',
  campaignId: 'camp-muse2-1',
  sceneTask: 'AVATAR_TALKING_HEAD',
  prompt:
    '@Image1 smiling warmly into the camera while speaking @Audio1: "This serum fixed my skin barrier in 7 days!"',
  durationSec: 4,
  aspectRatio: '9:16',
  imageUrl: 'https://cdn.example.com/creator-portrait.jpg',
  audioUrl: 'https://cdn.example.com/voice-clip.mp3',
};

describe('Meta Muse Video 2 — FAL pricing, radar catalog, and aggregator client', () => {
  const originalPromoEnv = process.env.FAL_MUSE2_PROMO_50_OFF;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.FAL_MUSE2_PROMO_50_OFF;
    mocks.submitFalQueueJob.mockResolvedValue({
      ok: true,
      value: {
        requestId: 'fal-muse2-req-001',
        status: 'QUEUED',
        statusUrl: 'https://queue.fal.run/meta/muse-video-2/requests/fal-muse2-req-001/status',
        responseUrl: 'https://queue.fal.run/meta/muse-video-2/requests/fal-muse2-req-001',
        raw: {},
      },
    });
  });

  afterEach(() => {
    if (originalPromoEnv === undefined) {
      delete process.env.FAL_MUSE2_PROMO_50_OFF;
    } else {
      process.env.FAL_MUSE2_PROMO_50_OFF = originalPromoEnv;
    }
  });

  it('registers all 3 allowed Meta Muse Video 2 endpoints at $0.08/sec (4s = 32¢)', () => {
    expect(MUSE_VIDEO2_ALLOWED_FAL_MODELS).toEqual([
      'meta/muse-video-2/image-to-video',
      'meta/muse-video-2/reference-to-video',
      'meta/muse-video-2/text-to-video',
    ]);

    for (const modelId of MUSE_VIDEO2_ALLOWED_FAL_MODELS) {
      expect(DEFAULT_FAL_PER_SECOND_PRICING_USD[modelId]).toBe(0.08);
      expect(getFalPerSecondRateUsd(modelId)).toBe(0.08);
      expect(estimateFalMediaCostCents(modelId, 4)).toBe(32);
      expect(estimateFalMediaCostUsd(modelId, 4)).toBe(0.32);
    }
  });

  it('applies $0.04/sec promo rate via opts.promo50Off or FAL_MUSE2_PROMO_50_OFF=true', () => {
    expect(getFalPerSecondRateUsd('meta/muse-video-2/reference-to-video', { promo50Off: true })).toBe(0.04);
    expect(estimateFalMediaCostCents('meta/muse-video-2/image-to-video', 4, { promo50Off: true })).toBe(16);

    process.env.FAL_MUSE2_PROMO_50_OFF = 'true';
    for (const modelId of MUSE_VIDEO2_ALLOWED_FAL_MODELS) {
      expect(getFalPerSecondRateUsd(modelId)).toBe(0.04);
      expect(estimateFalMediaCostCents(modelId, 4)).toBe(16);
      expect(estimateFalMediaCostUsd(modelId, 4)).toBe(0.16);
    }
    // Non-Muse models remain unaffected by FAL_MUSE2_PROMO_50_OFF.
    expect(getFalPerSecondRateUsd('fal-ai/veo3.1/fast')).toBe(0.1);
  });

  it('identifies double-billed Muse 2 edit endpoints case-insensitively and returns undefined rate', () => {
    expect(MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS).toEqual([
      'meta/muse-video-2/continue-video',
      'meta/muse-video-2/video-to-video',
    ]);

    expect(isDoubleBilledMuse2EditEndpoint('meta/muse-video-2/continue-video')).toBe(true);
    expect(isDoubleBilledMuse2EditEndpoint('  META/MUSE-VIDEO-2/VIDEO-TO-VIDEO  ')).toBe(true);
    expect(isDoubleBilledMuse2EditEndpoint('meta/muse-video-2/reference-to-video')).toBe(false);
    expect(getFalPerSecondRateUsd('meta/muse-video-2/continue-video')).toBeUndefined();
    expect(getFalPerSecondRateUsd('meta/muse-video-2/video-to-video', { promo50Off: true })).toBeUndefined();
  });

  it('registers Muse Video 2 Ref2V and I2V entries in DEFAULT_2027_RADAR_CATALOG', () => {
    const ref2v = DEFAULT_2027_RADAR_CATALOG.find(
      (entry) => entry.modelId === 'meta/muse-video-2/reference-to-video',
    );
    const i2v = DEFAULT_2027_RADAR_CATALOG.find(
      (entry) => entry.modelId === 'meta/muse-video-2/image-to-video',
    );

    expect(ref2v).toMatchObject({
      aggregator: 'fal-ai',
      sceneTask: 'AVATAR_TALKING_HEAD',
      costPerSecUsd: 0.08,
      motionFidelity: 0.98,
      promptAdherence: 0.98,
      isActive: true,
    });
    expect(i2v).toMatchObject({
      aggregator: 'fal-ai',
      sceneTask: 'HOOK_CINEMATIC_3S',
      costPerSecUsd: 0.08,
      motionFidelity: 0.98,
      promptAdherence: 0.98,
      isActive: true,
    });
  });

  it('clamps Muse 2 duration to integer [4, 30] and defaults non-finite values to 5', () => {
    expect(clampMuse2DurationSec(1)).toBe(4);
    expect(clampMuse2DurationSec(3.4)).toBe(4);
    expect(clampMuse2DurationSec(5.6)).toBe(6);
    expect(clampMuse2DurationSec(45)).toBe(30);
    expect(clampMuse2DurationSec(Number.NaN)).toBe(5);
    expect(clampMuse2DurationSec(Number.POSITIVE_INFINITY)).toBe(5);
  });

  it.each([
    'meta/muse-video-2/continue-video',
    'meta/muse-video-2/video-to-video',
    '  META/MUSE-VIDEO-2/CONTINUE-VIDEO ',
  ])('blocks double-billed edit endpoint %s before calling fal queue', async (blockedModel) => {
    const result = await submitFalVideoJob('fal_key:secret', blockedModel, BASE_REQUEST);

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.error.code).toBe('MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED');
    expect(mocks.submitFalQueueJob).not.toHaveBeenCalled();
  });

  it('builds reference-to-video payload while preserving verbatim quoted dialogue and @Image1/@Audio1 tags', async () => {
    const rawPrompt =
      '   @Image1 holds serum bottle, says in @Audio1: "Wait—don\'t scroll past this 8k cinematic deal!"   ';
    const result = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/reference-to-video', {
      ...BASE_REQUEST,
      prompt: rawPrompt,
      durationSec: 2,
    });

    expect(result.ok).toBe(true);
    expect(mocks.submitFalQueueJob).toHaveBeenCalledWith({
      apiKey: 'fal_key:secret',
      modelId: 'meta/muse-video-2/reference-to-video',
      userId: BASE_REQUEST.userId,
      payload: {
        prompt: rawPrompt.trim(),
        reference_image_urls: [BASE_REQUEST.imageUrl],
        reference_audio_urls: [BASE_REQUEST.audioUrl],
        duration: 4,
      },
    });
    expect(result.ok && result.value.estimatedCostUsd).toBe(0.32);
  });

  it('falls back reference-to-video to text-to-video when neither imageUrl nor audioUrl is provided', async () => {
    const result = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/reference-to-video', {
      ...BASE_REQUEST,
      imageUrl: undefined,
      audioUrl: undefined,
      durationSec: 6,
    });

    expect(result.ok).toBe(true);
    expect(result.ok && result.value.modelId).toBe('meta/muse-video-2/text-to-video');
    expect(mocks.submitFalQueueJob).toHaveBeenCalledWith({
      apiKey: 'fal_key:secret',
      modelId: 'meta/muse-video-2/text-to-video',
      userId: BASE_REQUEST.userId,
      payload: {
        prompt: BASE_REQUEST.prompt,
        duration: 6,
        resolution: '720p',
      },
    });
    expect(result.ok && result.value.estimatedCostUsd).toBe(0.48);
  });

  it('builds image-to-video payload with 720p resolution and rejects missing imageUrl', async () => {
    const okResult = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/image-to-video', {
      ...BASE_REQUEST,
      sceneTask: 'HOOK_CINEMATIC_3S',
      durationSec: 8,
      audioUrl: undefined,
    });

    expect(okResult.ok).toBe(true);
    expect(mocks.submitFalQueueJob).toHaveBeenCalledWith({
      apiKey: 'fal_key:secret',
      modelId: 'meta/muse-video-2/image-to-video',
      userId: BASE_REQUEST.userId,
      payload: {
        prompt: BASE_REQUEST.prompt,
        image_url: BASE_REQUEST.imageUrl,
        duration: 8,
        resolution: '720p',
      },
    });
    expect(okResult.ok && okResult.value.estimatedCostUsd).toBe(0.64);

    mocks.submitFalQueueJob.mockClear();
    const missingImg = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/image-to-video', {
      ...BASE_REQUEST,
      imageUrl: undefined,
    });
    expect(missingImg.ok).toBe(false);
    expect(missingImg.ok === false && missingImg.error.code).toBe('INVALID_MEDIA_URL');
    expect(mocks.submitFalQueueJob).not.toHaveBeenCalled();
  });

  it('builds text-to-video payload and rejects empty or whitespace-only prompts', async () => {
    const okResult = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/text-to-video', {
      ...BASE_REQUEST,
      imageUrl: undefined,
      audioUrl: undefined,
      durationSec: 50,
    });

    expect(okResult.ok).toBe(true);
    expect(mocks.submitFalQueueJob).toHaveBeenCalledWith({
      apiKey: 'fal_key:secret',
      modelId: 'meta/muse-video-2/text-to-video',
      userId: BASE_REQUEST.userId,
      payload: {
        prompt: BASE_REQUEST.prompt,
        duration: 30,
        resolution: '720p',
      },
    });

    mocks.submitFalQueueJob.mockClear();
    const emptyPrompt = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/text-to-video', {
      ...BASE_REQUEST,
      prompt: '   \n\t  ',
    });
    expect(emptyPrompt.ok).toBe(false);
    expect(emptyPrompt.ok === false && emptyPrompt.error.code).toBe('INVALID_PROMPT');
    expect(mocks.submitFalQueueJob).not.toHaveBeenCalled();
  });

  it('rejects SSRF and non-HTTPS media URLs on Muse 2 endpoints without calling fal queue', async () => {
    const ssrfImage = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/image-to-video', {
      ...BASE_REQUEST,
      imageUrl: 'http://127.0.0.1:8080/internal.jpg',
    });
    expect(ssrfImage.ok).toBe(false);
    expect(ssrfImage.ok === false && ssrfImage.error.code).toBe('INVALID_MEDIA_URL');

    const ssrfAudio = await submitFalVideoJob('fal_key:secret', 'meta/muse-video-2/reference-to-video', {
      ...BASE_REQUEST,
      audioUrl: 'https://169.254.169.254/latest/meta-data',
    });
    expect(ssrfAudio.ok).toBe(false);
    expect(ssrfAudio.ok === false && ssrfAudio.error.code).toBe('INVALID_MEDIA_URL');
    expect(mocks.submitFalQueueJob).not.toHaveBeenCalled();
  });
});
