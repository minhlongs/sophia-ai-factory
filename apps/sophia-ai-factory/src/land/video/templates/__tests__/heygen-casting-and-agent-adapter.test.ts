/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  HEYGEN_API_URL,
  HEYGEN_LOOKS_URL,
  getCachedDefaultHeyGenLook,
  resetDefaultHeyGenLookCache,
  resolveDefaultHeyGenLook,
  resolveHeyGenBreakerRef,
} from '../heygen-helpers';
import { createHeyGenCommercialVideoWithAgentFallback } from '../heygen-commercial-agent-adapter';
import { resolveHeyGenBreakerKeyRef } from '@/tree/video/heygen-agent';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('resolveDefaultHeyGenLook — limit=50 modern tech UGC casting scorer', () => {
  beforeEach(() => {
    resetDefaultHeyGenLookCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetDefaultHeyGenLookCache();
  });

  it('queries limit=50 and picks modern young tech UGC portrait over cabin/elderly portrait listed first', async () => {
    const calledUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calledUrls.push(url);
        return Response.json({
          data: [
            {
              id: 'lk_cabin_elderly_portrait',
              name: 'Senior man in rustic log cabin with cowhide rug',
              age_group: '65yo elderly',
              tags: ['cabin', 'rustic', 'senior'],
              image_width: 1080,
              image_height: 1920,
              default_voice_id: 'voice_cabin_1',
              supported_api_engines: ['legacy-v2'],
              preview_image_url: 'https://files.heygen.ai/cabin.png',
            },
            {
              id: 'lk_modern_landscape_16x9',
              name: 'Young tech founder UGC studio',
              age_group: 'young_adult',
              tags: ['ugc', 'tech', 'studio'],
              image_width: 1920,
              image_height: 1080,
              default_voice_id: 'voice_land_1',
              supported_api_engines: ['heygen-avatar-6'],
            },
            {
              id: 'lk_modern_ugc_portrait',
              name: 'Young SaaS creator in modern home office studio',
              age_group: '28yo young_adult',
              tags: ['ugc', 'creator', 'tech', 'studio', 'hoodie'],
              image_width: 1080,
              image_height: 1920,
              default_voice_id: 'voice_modern_1',
              supported_api_engines: ['legacy-v2', 'heygen-avatar-6'],
              preview_image_url: 'https://files.heygen.ai/modern-ugc.png',
            },
          ],
        });
      }),
    );

    const resolved = await resolveDefaultHeyGenLook('hg-key-cast-9x16', '9:16');

    expect(calledUrls).toEqual([HEYGEN_LOOKS_URL]);
    expect(HEYGEN_LOOKS_URL).toContain('limit=50');
    expect(resolved).toEqual({
      avatarId: 'lk_modern_ugc_portrait',
      voiceId: 'voice_modern_1',
      engine: 'heygen-avatar-6',
      previewImageUrl: 'https://files.heygen.ai/modern-ugc.png',
    });
    expect(getCachedDefaultHeyGenLook('9:16')).toEqual(resolved);
  });

  it('scores 16:9 landscape looks with modern tech scorer and rejects rustic/elderly stock', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: [
            {
              id: 'lk_cabin_landscape',
              name: 'Retired grandpa in rustic log cabin',
              image_width: 1920,
              image_height: 1080,
              default_voice_id: 'voice_old',
            },
            {
              id: 'lk_tech_landscape',
              name: 'Young developer host in modern podcast studio',
              age_group: 'young_adult',
              tags: ['tech', 'saas', 'studio'],
              image_width: 1920,
              image_height: 1080,
              default_voice_id: 'voice_tech',
              supported_api_engines: ['avatar_iv'],
              preview_image_url: 'https://files.heygen.ai/tech-16x9.png',
            },
          ],
        }),
      ),
    );

    const resolved = await resolveDefaultHeyGenLook('hg-key-cast-16x9', '16:9');
    expect(resolved).toEqual({
      avatarId: 'lk_tech_landscape',
      voiceId: 'voice_tech',
      engine: 'avatar_iv',
      previewImageUrl: 'https://files.heygen.ai/tech-16x9.png',
    });
    expect(getCachedDefaultHeyGenLook('16:9')).toEqual(resolved);
  });
});

describe('createHeyGenCommercialVideoWithAgentFallback', () => {
  beforeEach(() => {
    resetDefaultHeyGenLookCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetDefaultHeyGenLookCache();
  });

  it('routes through POST /v3/video-agents (Hyperframes) when supported and returns hyperframes mode', async () => {
    const userId = 'u-commercial-hf-ok';
    const apiKey = 'hg-commercial-hf-ok';
    resetCircuitBreaker('heygen', resolveHeyGenBreakerKeyRef(apiKey, userId));
    resetCircuitBreaker('heygen', resolveHeyGenBreakerRef(userId, apiKey));

    const calls: Array<{ url: string; method?: string; body?: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
      calls.push({ url, method: init?.method, body });

      if (url === HEYGEN_LOOKS_URL) {
        return Response.json({
          data: [
            {
              id: 'lk_ugc_creator_1',
              name: 'Young tech creator in modern studio',
              image_width: 1080,
              image_height: 1920,
              default_voice_id: 'voice_ugc_1',
              supported_api_engines: ['heygen-avatar-6'],
              preview_image_url: 'https://files.heygen.ai/ugc-1.png',
            },
          ],
        });
      }
      if (url === 'https://api.heygen.com/v3/video-agents/styles') {
        return Response.json({
          data: [{ style_id: 'style_ugc_social_9x16', name: 'TikTok UGC Social Portrait' }],
        });
      }
      if (url === 'https://api.heygen.com/v3/video-agents') {
        return Response.json({ data: { video_id: 'vid_hyperframes_1' } });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await createHeyGenCommercialVideoWithAgentFallback({
      apiKey,
      userId,
      productName: 'ElevenLabs',
      productDomain: 'elevenlabs.io',
      script: 'Stop paying for robotic voiceovers. Clone studio voices in 30 seconds.',
      proofBullets: ['29 languages in one click', 'Ultra-low latency streaming API'],
      pricingSignal: 'Start free today',
      vanityCoupon: 'SOPHIA20',
      assetUrls: ['https://cdn.example.com/product-ui.png'],
      locale: 'en',
      aspectRatio: '9:16',
    });

    expect(result).toEqual({
      videoId: 'vid_hyperframes_1',
      mode: 'heygen_v3_video_agent_hyperframes',
      avatarId: 'lk_ugc_creator_1',
      previewImageUrl: 'https://files.heygen.ai/ugc-1.png',
      styleId: 'style_ugc_social_9x16',
    });

    const submitCall = calls.find((c) => c.url === 'https://api.heygen.com/v3/video-agents');
    expect(submitCall?.method).toBe('POST');
    expect(submitCall?.body?.orientation).toBe('portrait');
    expect(submitCall?.body?.avatar_id).toBe('lk_ugc_creator_1');
    expect(submitCall?.body?.voice_id).toBe('voice_ugc_1');
    expect(submitCall?.body?.style_id).toBe('style_ugc_social_9x16');
    expect(submitCall?.body?.files).toEqual([{ url: 'https://cdn.example.com/product-ui.png' }]);
    expect(String(submitCall?.body?.prompt)).toContain('ElevenLabs');
    expect(String(submitCall?.body?.prompt)).toContain('SOPHIA20');
  });

  it('falls back seamlessly to heygen_v3_curated_ugc_portrait on VIDEO_AGENT_PLAN_UNSUPPORTED (HTTP 403)', async () => {
    const userId = 'u-commercial-hf-fallback';
    const apiKey = 'hg-commercial-hf-fallback';
    resetCircuitBreaker('heygen', resolveHeyGenBreakerKeyRef(apiKey, userId));
    resetCircuitBreaker('heygen', resolveHeyGenBreakerRef(userId, apiKey));

    const fallbackPayloads: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === HEYGEN_LOOKS_URL) {
        return Response.json({
          data: [
            {
              id: 'lk_curated_ugc_9x16',
              name: 'Modern SaaS founder creator desk',
              age_group: 'young_adult',
              image_width: 1080,
              image_height: 1920,
              default_voice_id: 'voice_curated_1',
              supported_api_engines: ['heygen-avatar-6'],
              preview_image_url: 'https://files.heygen.ai/curated-ugc.png',
            },
          ],
        });
      }
      if (url === 'https://api.heygen.com/v3/video-agents/styles') {
        return new Response('plan_unsupported', { status: 403 });
      }
      if (url === 'https://api.heygen.com/v3/video-agents') {
        return new Response(JSON.stringify({ message: 'Video Agent requires Pro plan' }), { status: 403 });
      }
      if (url === `${HEYGEN_API_URL}/videos`) {
        fallbackPayloads.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return Response.json({ data: { video_id: 'vid_curated_fallback_1' } });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await createHeyGenCommercialVideoWithAgentFallback({
      apiKey,
      userId,
      productName: 'Sophia AI',
      productDomain: 'aff.mekongmind.com',
      script: 'Build affiliate shorts in 60 seconds with your own keys.',
      audioUrl: 'https://aff.mekongmind.com/api/media/render-asset?token=voice123',
      aspectRatio: '9:16',
    });

    expect(result).toEqual({
      videoId: 'vid_curated_fallback_1',
      mode: 'heygen_v3_curated_ugc_portrait',
      avatarId: 'lk_curated_ugc_9x16',
      previewImageUrl: 'https://files.heygen.ai/curated-ugc.png',
      fallbackReason: 'VIDEO_AGENT_PLAN_UNSUPPORTED',
    });

    expect(fallbackPayloads).toHaveLength(1);
    expect(fallbackPayloads[0]?.avatar_id).toBe('lk_curated_ugc_9x16');
    expect(fallbackPayloads[0]?.aspect_ratio).toBe('9:16');
    expect(fallbackPayloads[0]?.audio_url).toBe('https://aff.mekongmind.com/api/media/render-asset?token=voice123');
  });

  it('skips Video Agent when preferHyperframesAgent is false and honors pinned avatarId', async () => {
    const userId = 'u-commercial-direct';
    const apiKey = 'hg-commercial-direct';
    resetCircuitBreaker('heygen', resolveHeyGenBreakerRef(userId, apiKey));

    const calledUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calledUrls.push(url);
        return Response.json({ data: { video_id: 'vid_direct_1' } });
      }),
    );

    const result = await createHeyGenCommercialVideoWithAgentFallback({
      apiKey,
      userId,
      productName: 'DirectProduct',
      productDomain: 'direct.example.com',
      script: 'Direct curated render.',
      avatarId: 'pinned_avatar_123',
      voiceId: 'pinned_voice_456',
      preferHyperframesAgent: false,
      aspectRatio: '16:9',
    });

    expect(result).toEqual({
      videoId: 'vid_direct_1',
      mode: 'heygen_v3_curated_ugc_portrait',
      avatarId: 'pinned_avatar_123',
    });
    expect(calledUrls).toEqual([`${HEYGEN_API_URL}/videos`]);
  });

  it('throws fail-closed on HTTP 401 INVALID_API_KEY without masking auth failure via fallback', async () => {
    const userId = 'u-commercial-401';
    const apiKey = 'hg-commercial-401';
    resetCircuitBreaker('heygen', resolveHeyGenBreakerKeyRef(apiKey, userId));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://api.heygen.com/v3/video-agents/styles') {
        return new Response('unauthorized', { status: 401 });
      }
      if (url === 'https://api.heygen.com/v3/video-agents') {
        return new Response('invalid api key', { status: 401 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createHeyGenCommercialVideoWithAgentFallback({
        apiKey,
        userId,
        productName: 'AuthTest',
        productDomain: 'auth.example.com',
        script: 'Auth failure test.',
        avatarId: 'pinned_look_auth',
      }),
    ).rejects.toThrow('INVALID_API_KEY');
  });
});
