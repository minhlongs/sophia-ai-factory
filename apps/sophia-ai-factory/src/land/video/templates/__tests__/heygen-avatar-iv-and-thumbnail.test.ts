/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createHeyGenVideo,
  resolveHeyGenBreakerRef,
} from '../heygen-helpers';
import { ThumbnailClient } from '../thumbnail-client';
import { getState, reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import { CircuitState } from '@/seed/types/failure-kind';

describe('HeyGen Avatar IV UGC Gesture Mode & 400/422 legacy strip-retry', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('injects Avatar IV engine, motion_prompt, and expressiveness when avatarIvPreset is set', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.engine).toEqual({ type: 'avatar_iv' });
      expect(body.expressiveness).toBe('high');
      expect(typeof body.motion_prompt).toBe('string');
      return Response.json({ data: { video_id: 'vid_avatar_iv_1' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await createHeyGenVideo({
      script: 'Hook line',
      apiKey: 'hg-iv-key',
      userId: 'u-avatar-iv-1',
      avatarId: 'custom_look_iv_1',
      avatarIvPreset: 'ugc_hook',
    });

    expect(res.videoId).toBe('vid_avatar_iv_1');
    resetCircuitBreaker('heygen', resolveHeyGenBreakerRef('u-avatar-iv-1', 'hg-iv-key'));
  });

  it('retries cleanly without Avatar IV fields when HeyGen returns HTTP 422 for a legacy look', async () => {
    const ref = resolveHeyGenBreakerRef('u-avatar-iv-retry', 'hg-iv-retry');
    resetCircuitBreaker('heygen', ref);

    const payloads: Array<Record<string, unknown>> = [];
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async (_url: string, init?: RequestInit) => {
        payloads.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response('Avatar IV not supported for this look', { status: 422 });
      })
      .mockImplementationOnce(async (_url: string, init?: RequestInit) => {
        payloads.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return Response.json({ data: { video_id: 'vid_legacy_retry_ok' } });
      });
    vi.stubGlobal('fetch', fetchMock);

    const res = await createHeyGenVideo({
      script: 'Legacy avatar test',
      apiKey: 'hg-iv-retry',
      userId: 'u-avatar-iv-retry',
      avatarId: 'legacy_look_1',
      motionPrompt: 'Natural hand gestures',
      expressiveness: 'medium',
    });

    expect(res.videoId).toBe('vid_legacy_retry_ok');
    expect(payloads).toHaveLength(2);
    expect(payloads[0]?.motion_prompt).toBe('Natural hand gestures');
    expect(payloads[0]?.expressiveness).toBe('medium');
    expect(payloads[0]?.engine).toEqual({ type: 'avatar_iv' });

    expect(payloads[1]?.motion_prompt).toBeUndefined();
    expect(payloads[1]?.expressiveness).toBeUndefined();
    expect(payloads[1]?.engine).toBeUndefined();
    expect(getState('heygen', ref).state).toBe(CircuitState.CLOSED);
    resetCircuitBreaker('heygen', ref);
  });

  it('strips Avatar IV gesture fields when 404 public-look fallback resolves a non-Avatar-IV engine', async () => {
    const { resetDefaultHeyGenLookCache } = await import('../heygen-helpers');
    resetDefaultHeyGenLookCache();
    const ref = resolveHeyGenBreakerRef('u-avatar-iv-404', 'hg-iv-404');
    resetCircuitBreaker('heygen', ref);

    const retryBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('avatar_not_found', { status: 404 }))
      .mockResolvedValueOnce(
        Response.json({
          data: [{ id: 'lk_v3_only', default_voice_id: 'v_1', supported_api_engines: ['heygen-avatar-6'] }],
        }),
      )
      .mockImplementationOnce(async (_url: string, init?: RequestInit) => {
        retryBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return Response.json({ data: { video_id: 'vid_404_stripped_ok' } });
      });
    vi.stubGlobal('fetch', fetchMock);

    const res = await createHeyGenVideo({
      script: 'Fallback look test',
      apiKey: 'hg-iv-404',
      userId: 'u-avatar-iv-404',
      avatarIvPreset: 'ugc_hook',
    });

    expect(res.videoId).toBe('vid_404_stripped_ok');
    expect(retryBodies[0]?.avatar_id).toBe('lk_v3_only');
    expect(retryBodies[0]?.engine).toEqual({ type: 'heygen-avatar-6' });
    expect(retryBodies[0]?.motion_prompt).toBeUndefined();
    expect(retryBodies[0]?.expressiveness).toBeUndefined();
    resetDefaultHeyGenLookCache();
    resetCircuitBreaker('heygen', ref);
  });
});

describe('ThumbnailClient — Zero-OpenAI FAL_KEY Flux BYOK fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('generates thumbnail via fal-ai/flux/dev when OPENAI_API_KEY is absent', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://queue.fal.run/fal-ai/flux/dev');
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.image_size).toBe('portrait_16_9');
      return Response.json({
        request_id: 'req_thumb_1',
        images: [{ url: 'https://v3.fal.media/files/ugc-thumb.jpg' }],
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new ThumbnailClient({ falApiKey: 'fal-thumb-key', userId: 'u-thumb-fal' });
    const result = await client.generateThumbnail({
      prompt: 'Candid iPhone 24mm UGC portrait with warm morning light',
      size: '1024x1792',
      quality: 'hd',
    });

    expect(result).toEqual({
      imageUrl: 'https://v3.fal.media/files/ugc-thumb.jpg',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });
    resetCircuitBreaker('fal-ai', 'u-thumb-fal');
  });

  it('falls over from OpenAI 401 to fal-ai/flux/schnell when both keys are provided in auto mode', async () => {
    resetCircuitBreaker('openai');
    resetCircuitBreaker('openai', 'u-thumb-failover');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('invalid_api_key', { status: 401 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_thumb_fallback',
          images: [{ url: 'https://v3.fal.media/files/fallback-thumb.jpg' }],
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const client = new ThumbnailClient({
      apiKey: 'bad-openai-key',
      falApiKey: 'valid-fal-key',
      userId: 'u-thumb-failover',
    });
    const result = await client.generateThumbnail({
      prompt: 'Bold viral hook thumbnail',
      quality: 'standard',
    });

    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://queue.fal.run/fal-ai/flux/schnell');
    expect(result.imageUrl).toBe('https://v3.fal.media/files/fallback-thumb.jpg');
    expect(result.provider).toBe('fal-ai');
    expect(getState('openai', 'u-thumb-failover').state).toBe(CircuitState.OPEN);
    expect(getState('openai').state).toBe(CircuitState.CLOSED);
    resetCircuitBreaker('openai', 'u-thumb-failover');
    resetCircuitBreaker('fal-ai', 'u-thumb-failover');
  });
});
