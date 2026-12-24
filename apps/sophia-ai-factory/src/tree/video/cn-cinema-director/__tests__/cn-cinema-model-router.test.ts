import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CN_CINEMA_MODELS,
  buildCnCinemaFalPayload,
  estimateCnCinemaCostCents,
  estimateCnCinemaCostUsd,
  pollCnCinemaJobStatus,
  resolveCnCinemaRoute,
  submitCnCinemaJobWithFailover,
} from '../cn-cinema-model-router';
import * as falQueueClient from '@/tree/video/realism/fal-queue-ssrf-client';
import { failure, success } from '@/seed/types/result';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('cn-cinema-payload-builder (live-verified fal.ai OpenAPI schemas)', () => {
  it('builds verified Seedance Pro 1080p I2V & T2V payloads and strips image_url on T2V', () => {
    const i2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.SEEDANCE_PRO_I2V, {
      prompt: 'Multi-shot vertical micro-drama sequence',
      imageUrl: 'https://cdn.example.com/start.png',
      endImageUrl: 'https://cdn.example.com/end.png',
      durationSec: 6,
      seed: 42,
    });
    expect(i2v.ok).toBe(true);
    if (i2v.ok) {
      expect(i2v.value).toMatchObject({
        image_url: 'https://cdn.example.com/start.png',
        end_image_url: 'https://cdn.example.com/end.png',
        aspect_ratio: '9:16',
        resolution: '1080p',
        duration: '6',
        camera_fixed: false,
        seed: 42,
      });
    }

    const t2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.SEEDANCE_PRO_T2V, {
      prompt: 'Wide night street neon establishing shot',
      imageUrl: 'https://cdn.example.com/ignored.png',
      durationSec: Number.NaN,
    });
    expect(t2v.ok).toBe(true);
    if (t2v.ok) {
      expect(t2v.value.duration).toBe('5');
      expect(t2v.value).not.toHaveProperty('image_url');
    }
  });

  it('builds verified Hailuo 02 Pro payload and disables prompt_optimizer when [Bracket] syntax is present', () => {
    const res = buildCnCinemaFalPayload(CN_CINEMA_MODELS.HAILUO_02_PRO_I2V, {
      prompt: '[Push in, Pan right] Dramatic KOL close-up',
      imageUrl: 'https://cdn.example.com/kol.png',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.prompt_optimizer).toBe(false);
      expect(res.value.image_url).toBe('https://cdn.example.com/kol.png');
    }
  });

  it('builds verified Vidu Q2 Reference-to-Video payload and enforces 1..7 reference count', () => {
    const ok = buildCnCinemaFalPayload(CN_CINEMA_MODELS.VIDU_Q2_REF2V, {
      prompt: 'Consistent KOL & desk prop in vertical studio',
      referenceImageUrls: ['https://cdn.example.com/kol.png', 'https://cdn.example.com/desk.png'],
      durationSec: 4,
      movementAmplitude: 'medium',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value).toMatchObject({
        reference_image_urls: ['https://cdn.example.com/kol.png', 'https://cdn.example.com/desk.png'],
        aspect_ratio: '9:16',
        resolution: '1080p',
        duration: 4,
        movement_amplitude: 'medium',
        bgm: false,
      });
    }

    const tooMany = buildCnCinemaFalPayload(CN_CINEMA_MODELS.VIDU_Q2_REF2V, {
      prompt: 'Too many refs',
      referenceImageUrls: Array.from({ length: 8 }, (_, i) => `https://cdn.example.com/r${i}.png`),
    });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.error.code).toBe('INVALID_REFERENCE_COUNT');
  });

  it('builds verified Kling v2.1 Master I2V & T2V payloads and rejects SSRF / private / non-https URLs', () => {
    const klingI2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V21_MASTER_I2V, {
      prompt: 'Photorealistic human gesture',
      imageUrl: 'https://cdn.example.com/kol.png',
      durationSec: 10,
    });
    expect(klingI2v.ok).toBe(true);
    if (klingI2v.ok) expect(klingI2v.value).toMatchObject({ duration: '10', cfg_scale: 0.5 });

    const klingT2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V21_MASTER_T2V, {
      prompt: 'Vertical studio walk-in',
      aspectRatio: '9:16',
    });
    expect(klingT2v.ok).toBe(true);
    if (klingT2v.ok) {
      expect(klingT2v.value.aspect_ratio).toBe('9:16');
      expect(klingT2v.value).not.toHaveProperty('image_url');
    }

    const ssrfUrls = [
      'http://cdn.example.com/kol.png',
      'data:image/png;base64,AAAA',
      'https://127.0.0.1/secret.png',
      'https://169.254.169.254/latest/meta-data',
      'https://[::1]/loopback.png',
      'https://[::ffff:127.0.0.1]/mapped.png',
    ];
    for (const badUrl of ssrfUrls) {
      const rejected = buildCnCinemaFalPayload(CN_CINEMA_MODELS.HAILUO_02_PRO_I2V, {
        prompt: 'test',
        imageUrl: badUrl,
      });
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) expect(rejected.error.code).toBe('INVALID_MEDIA_URL');
    }
  });

  it('builds verified Kling v3 Pro I2V (start_image_url) & T2V and Seedance Pro Fast payloads', () => {
    const klingV3I2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V3_PRO_I2V, {
      prompt: 'Photorealistic creator studio reveal',
      imageUrl: 'https://cdn.example.com/start.png',
      endImageUrl: 'https://cdn.example.com/end.png',
      durationSec: 8,
    });
    expect(klingV3I2v.ok).toBe(true);
    if (klingV3I2v.ok) {
      expect(klingV3I2v.value).toMatchObject({
        start_image_url: 'https://cdn.example.com/start.png',
        end_image_url: 'https://cdn.example.com/end.png',
        duration: '8',
        generate_audio: false,
      });
      expect(klingV3I2v.value).not.toHaveProperty('image_url');
    }

    const klingV3MissingImg = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V3_PRO_I2V, {
      prompt: 'Missing start image',
    });
    expect(klingV3MissingImg.ok).toBe(false);
    if (!klingV3MissingImg.ok) expect(klingV3MissingImg.error.code).toBe('INVALID_MEDIA_URL');

    const klingV3T2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.KLING_V3_PRO_T2V, {
      prompt: 'Vertical studio walk-in',
      aspectRatio: '9:16',
      durationSec: 20, // clamped to 15
    });
    expect(klingV3T2v.ok).toBe(true);
    if (klingV3T2v.ok) {
      expect(klingV3T2v.value).toMatchObject({
        aspect_ratio: '9:16',
        duration: '15',
        generate_audio: false,
      });
      expect(klingV3T2v.value).not.toHaveProperty('start_image_url');
    }

    const seedanceFastI2v = buildCnCinemaFalPayload(CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V, {
      prompt: 'Fast 1080p multi-shot broll',
      imageUrl: 'https://cdn.example.com/frame.png',
      durationSec: 5,
    });
    expect(seedanceFastI2v.ok).toBe(true);
    if (seedanceFastI2v.ok) {
      expect(seedanceFastI2v.value).toMatchObject({
        image_url: 'https://cdn.example.com/frame.png',
        resolution: '1080p',
        duration: '5',
      });
    }
  });

  it('computes prototype-safe USD and cents cost estimates', () => {
    expect(estimateCnCinemaCostUsd(CN_CINEMA_MODELS.HAILUO_02_PRO_I2V, 5)).toBe(0.4);
    expect(estimateCnCinemaCostCents(CN_CINEMA_MODELS.SEEDANCE_PRO_I2V, 5)).toBe(62);
    expect(estimateCnCinemaCostCents(CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V, 5)).toBe(40);
    expect(estimateCnCinemaCostCents(CN_CINEMA_MODELS.KLING_V3_PRO_I2V, 5)).toBe(112);
    expect(estimateCnCinemaCostUsd('__proto__', 5)).toBeNull();
    expect(estimateCnCinemaCostUsd('constructor', 5)).toBeNull();
    expect(estimateCnCinemaCostCents(CN_CINEMA_MODELS.KLING_V21_MASTER_I2V, -2)).toBeNull();
  });
});

describe('cn-cinema-model-router failover & polling', () => {
  it('resolves 2026 flagship routes for all four intents', () => {
    expect(resolveCnCinemaRoute('multi_shot_story', true, false)).toEqual({
      primaryModel: CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V,
      failoverModels: [CN_CINEMA_MODELS.KLING_V3_PRO_I2V, CN_CINEMA_MODELS.HAILUO_02_PRO_I2V],
    });
    expect(resolveCnCinemaRoute('precision_camera_blocking', true, false).primaryModel).toBe(
      CN_CINEMA_MODELS.HAILUO_02_PRO_I2V,
    );
    expect(resolveCnCinemaRoute('multi_entity_consistency', true, true).primaryModel).toBe(
      CN_CINEMA_MODELS.VIDU_Q2_REF2V,
    );
    expect(resolveCnCinemaRoute('human_physics_realism', true, false)).toEqual({
      primaryModel: CN_CINEMA_MODELS.KLING_V3_PRO_I2V,
      failoverModels: [CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V, CN_CINEMA_MODELS.HAILUO_02_PRO_I2V],
    });
  });

  it('fails over deterministically on 429 and returns clamped cost metadata', async () => {
    const spy = vi
      .spyOn(falQueueClient, 'submitFalQueueJob')
      .mockResolvedValueOnce(failure({ code: 'HTTP_429', message: 'rate limited', statusCode: 429 }))
      .mockResolvedValueOnce(
        success({
          requestId: 'req_seedance_ok',
          status: 'QUEUED',
          statusUrl: 'https://queue.fal.run/fal-ai/bytedance/seedance/requests/req_seedance_ok/status',
          responseUrl: 'https://queue.fal.run/fal-ai/bytedance/seedance/requests/req_seedance_ok',
          raw: {},
        }),
      );

    const res = await submitCnCinemaJobWithFailover({
      apiKey: 'fal-test-key',
      intent: 'precision_camera_blocking',
      prompt: '[Push in] Studio hook',
      imageUrl: 'https://cdn.example.com/kol.png',
      durationSec: 5,
      userId: 'user_1',
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.modelId).toBe(CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V);
      expect(res.value.attemptedModels).toEqual([
        CN_CINEMA_MODELS.HAILUO_02_PRO_I2V,
        CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V,
      ]);
      expect(res.value.estimatedCostUsd).toBe(0.4);
    }
  });

  it('does not fail over on 401 auth errors', async () => {
    const spy = vi
      .spyOn(falQueueClient, 'submitFalQueueJob')
      .mockResolvedValueOnce(failure({ code: 'HTTP_401', message: 'unauthorized', statusCode: 401 }));

    const res = await submitCnCinemaJobWithFailover({
      apiKey: 'bad-key',
      intent: 'human_physics_realism',
      prompt: 'KOL gesture',
      imageUrl: 'https://cdn.example.com/kol.png',
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('HTTP_401');
  });

  it('polls queue status and validates returned videoUrl against *.fal.media allowlist', async () => {
    vi.spyOn(falQueueClient, 'pollFalQueueStatus')
      .mockResolvedValueOnce(success({ video: { url: 'https://v3.fal.media/files/out.mp4' } }))
      .mockResolvedValueOnce(success({ video: { url: 'https://evil.example.com/phish.mp4' } }));

    const good = await pollCnCinemaJobStatus({
      apiKey: 'fal-test-key',
      statusUrl: 'https://queue.fal.run/fal-ai/vidu/requests/1/status',
    });
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.value.videoUrl).toBe('https://v3.fal.media/files/out.mp4');

    const untrusted = await pollCnCinemaJobStatus({
      apiKey: 'fal-test-key',
      statusUrl: 'https://queue.fal.run/fal-ai/vidu/requests/2/status',
    });
    expect(untrusted.ok).toBe(true);
    if (untrusted.ok) expect(untrusted.value.videoUrl).toBeUndefined();
  });
});
