/**
 * @vitest-environment node
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { failure, success } from '@/seed/types/result';
import * as falQueueClient from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  FAL_FLUX_11_PRO_ULTRA_MODEL,
  FAL_FLUX_2_PRO_MODEL,
  FAST_ADAPTIVE_MAX_TALKING_HEAD_POLLS,
  generateFluxUltraRawImage,
  resolveFastAdaptivePollSleep,
} from '../index';

describe('adaptive-fast-poll', () => {
  it('returns 3s for polls 1..4, 5s for polls 5..14, and 8s for polls 15+', () => {
    expect(FAST_ADAPTIVE_MAX_TALKING_HEAD_POLLS).toBe(36);
    for (let i = 1; i <= 4; i += 1) {
      expect(resolveFastAdaptivePollSleep(i)).toBe('3s');
    }
    for (let i = 5; i <= 14; i += 1) {
      expect(resolveFastAdaptivePollSleep(i)).toBe('5s');
    }
    for (let i = 15; i <= 36; i += 1) {
      expect(resolveFastAdaptivePollSleep(i)).toBe('8s');
    }
    expect(resolveFastAdaptivePollSleep(0)).toBe('3s');
    expect(resolveFastAdaptivePollSleep(Number.NaN)).toBe('3s');
  });
});

describe('flux-ultra-raw-portrait-client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls fal-ai/flux-pro/v1.1-ultra with raw:true candid schema and returns immediate *.fal.media URL', async () => {
    const submitSpy = vi.spyOn(falQueueClient, 'submitFalQueueJob').mockResolvedValueOnce(
      success({
        requestId: 'req_flux_ultra_1',
        status: 'COMPLETED',
        raw: {
          images: [{ url: 'https://v3b.fal.media/files/b/ultra-raw-kol.jpg' }],
        },
      }),
    );

    const res = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: 'Candid 28yo Vietnamese creator in 5400K daylight',
      aspectRatio: '9:16',
      userId: 'usr_1',
    });

    expect(res.ok).toBe(true);
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'fal-live-key',
        modelId: FAL_FLUX_11_PRO_ULTRA_MODEL,
        userId: 'usr_1',
        rtkOptions: { injectAntiGibberishNegative: false },
        payload: {
          prompt: 'Candid 28yo Vietnamese creator in 5400K daylight',
          aspect_ratio: '9:16',
          raw: true,
          output_format: 'jpeg',
          safety_tolerance: '2',
        },
      }),
    );
    if (res.ok) {
      expect(res.value.imageUrl).toBe('https://v3b.fal.media/files/b/ultra-raw-kol.jpg');
      expect(res.value.modelId).toBe(FAL_FLUX_11_PRO_ULTRA_MODEL);
      expect(res.value.usedFallbackModel).toBe(false);
      expect(res.value.estimatedCostCents).toBe(6);
    }
  });

  it('polls queued flux-pro/v1.1-ultra job and rejects non-*.fal.media SSRF output URLs', async () => {
    vi.spyOn(falQueueClient, 'submitFalQueueJob')
      .mockResolvedValueOnce(
        success({
          requestId: 'req_flux_poll_ok',
          status: 'QUEUED',
          statusUrl: 'https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/1/status',
          responseUrl: 'https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/1',
          raw: {},
        }),
      )
      .mockResolvedValueOnce(
        success({
          requestId: 'req_flux_poll_ssrf',
          status: 'QUEUED',
          statusUrl: 'https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/2/status',
          responseUrl: 'https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/2',
          raw: {},
        }),
      );

    vi.spyOn(falQueueClient, 'pollFalQueueStatus')
      .mockResolvedValueOnce(
        success({ images: [{ url: 'https://v3.fal.media/files/polled-ultra.jpg' }] }),
      )
      .mockResolvedValueOnce(
        success({ images: [{ url: 'https://evil.example.com/spoof.jpg' }] }),
      );

    const okRes = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: 'Daylight KOL portrait',
      pollIntervalMs: 1,
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.value.imageUrl).toBe('https://v3.fal.media/files/polled-ultra.jpg');
    }

    const ssrfRes = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: 'Daylight KOL portrait',
      pollIntervalMs: 1,
    });
    expect(ssrfRes.ok).toBe(false);
    if (!ssrfRes.ok) {
      expect(ssrfRes.error.code).toBe('FAL_SSRF_OR_MISSING_IMAGE_URL');
    }
  });

  it('fails over to fal-ai/flux-2-pro with mapped image_size on 429/5xx errors', async () => {
    const submitSpy = vi
      .spyOn(falQueueClient, 'submitFalQueueJob')
      .mockResolvedValueOnce(failure({ code: 'HTTP_429', message: 'rate limited', statusCode: 429 }))
      .mockResolvedValueOnce(
        success({
          requestId: 'req_flux2_pro_1',
          status: 'COMPLETED',
          raw: { images: [{ url: 'https://v3.fal.media/files/flux2-pro.jpg' }] },
        }),
      )
      .mockResolvedValueOnce(failure({ code: 'HTTP_503', message: 'unavailable', statusCode: 503 }))
      .mockResolvedValueOnce(
        success({
          requestId: 'req_flux2_pro_2',
          status: 'COMPLETED',
          raw: { images: [{ url: 'https://v3.fal.media/files/flux2-square.jpg' }] },
        }),
      );

    const landscapeRes = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: 'Studio desk shot',
      aspectRatio: '16:9',
    });
    expect(landscapeRes.ok).toBe(true);
    expect(submitSpy.mock.calls[1]?.[0]).toMatchObject({
      modelId: FAL_FLUX_2_PRO_MODEL,
      payload: { prompt: 'Studio desk shot', image_size: 'landscape_16_9' },
    });
    if (landscapeRes.ok) {
      expect(landscapeRes.value.usedFallbackModel).toBe(true);
      expect(landscapeRes.value.estimatedCostCents).toBe(5);
    }

    const squareRes = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: 'Square avatar',
      aspectRatio: '1:1',
    });
    expect(squareRes.ok).toBe(true);
    expect(submitSpy.mock.calls[3]?.[0]).toMatchObject({
      modelId: FAL_FLUX_2_PRO_MODEL,
      payload: { prompt: 'Square avatar', image_size: 'square_hd' },
    });
  });

  it('short-circuits on empty prompt or 401 auth failure without calling failover', async () => {
    const emptyRes = await generateFluxUltraRawImage({
      apiKey: 'fal-live-key',
      prompt: '   ',
    });
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.error.code).toBe('INVALID_PROMPT');

    const submitSpy = vi
      .spyOn(falQueueClient, 'submitFalQueueJob')
      .mockResolvedValueOnce(failure({ code: 'HTTP_401', message: 'unauthorized', statusCode: 401 }));

    const authRes = await generateFluxUltraRawImage({
      apiKey: 'bad-key',
      prompt: 'Portrait',
    });
    expect(authRes.ok).toBe(false);
    expect(submitSpy).toHaveBeenCalledTimes(1);
    if (!authRes.ok) expect(authRes.error.code).toBe('HTTP_401');
  });
});
