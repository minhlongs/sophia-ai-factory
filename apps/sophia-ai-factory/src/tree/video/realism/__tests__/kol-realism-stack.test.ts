/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  isAllowedFalUrl,
  isAllowedFalQueueApiUrl,
  isAllowedFalMediaUrl,
  assertAllowedFalUrl,
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalTalkingHeadWithFailover,
  pollFalTalkingHeadJob,
  resolveTalkingHeadModel,
  submitMmaudioFoleyJob,
  pollMmaudioFoleyJob,
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
  FAL_KLING_AVATAR_V2_MODEL,
  FAL_OMNIHUMAN_V2_MODEL,
  FAL_OMNIHUMAN_V15_MODEL,
  FAL_MMAUDIO_V2_MODEL,
  FAL_MMAUDIO_V2_TEXT_TO_AUDIO_MODEL,
  DEFAULT_FOLEY_MIX_DB,
} from '../index';
import {
  submitFalVideoJob,
  snapVeoDurationSec,
  snapKlingDurationSec,
} from '@/tree/video/providers/fal-aggregator-client';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('FAL SSRF guard, auth-header isolation & queue poller', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('separates *.fal.run queue API hosts from *.fal.media CDN hosts and blocks SSRF targets', () => {
    expect(isAllowedFalQueueApiUrl('https://queue.fal.run/fal-ai/veo3.1/fast')).toBe(true);
    expect(isAllowedFalQueueApiUrl('https://v3.fal.media/files/out.mp4')).toBe(false);
    expect(isAllowedFalMediaUrl('https://v3.fal.media/files/out.mp4')).toBe(true);
    expect(isAllowedFalMediaUrl('https://queue.fal.run/fal-ai/veo3.1/fast')).toBe(false);

    expect(isAllowedFalUrl('https://queue.fal.run/fal-ai/veo3.1/fast')).toBe(true);
    expect(isAllowedFalUrl('https://v3.fal.media/files/out.mp4')).toBe(true);
    expect(isAllowedFalUrl('https://fd.fal.media/files/out.mp4')).toBe(true);

    expect(isAllowedFalUrl('http://queue.fal.run/fal-ai/veo3.1/fast')).toBe(false);
    expect(isAllowedFalUrl('https://.fal.run/x')).toBe(false);
    expect(isAllowedFalUrl('https://queue.fal.run:8443/x')).toBe(false);
    expect(isAllowedFalUrl('https://127.0.0.1/status')).toBe(false);
    expect(isAllowedFalUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedFalUrl('https://[::ffff:127.0.0.1]/status')).toBe(false);
    expect(isAllowedFalUrl('https://evil.com/queue.fal.run')).toBe(false);
    const credUrl = `https://${'u'}:${'p'}@queue.fal.run/x`;
    expect(isAllowedFalUrl(credUrl)).toBe(false);
    expect(() => assertAllowedFalUrl('https://evil.example/hook', 'status_url')).toThrow(
      'FAL_SSRF_BLOCKED',
    );

    expect(assertHttpsMediaUrl('https://fc-cdn.example.com/img.jpg')).toBe('https://fc-cdn.example.com/img.jpg');
    expect(() => assertHttpsMediaUrl('https://[::]/a.mp3')).toThrow('INVALID_MEDIA_URL');
    expect(() => assertHttpsMediaUrl('https://[fe90::1]/a.mp3')).toThrow('INVALID_MEDIA_URL');
    expect(() => assertHttpsMediaUrl('https://0.1.2.3/a.mp3')).toThrow('INVALID_MEDIA_URL');
    expect(() => assertHttpsMediaUrl('https://100.64.0.1/a.mp3')).toThrow('INVALID_MEDIA_URL');
  });

  it('never sends Authorization header to *.fal.media CDN on statusUrl or response_url', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        status: 'COMPLETED',
        response_url: 'https://v3.fal.media/files/secret-leak-attempt.json',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    // 1. statusUrl pointing to *.fal.media is rejected BEFORE fetch
    const blockedStatus = await pollFalQueueStatus({
      apiKey: 'fal-secret-key',
      statusUrl: 'https://v3.fal.media/files/status.json',
      userId: 'u-no-cdn-auth-1',
    });
    expect(blockedStatus.ok).toBe(false);
    expect(!blockedStatus.ok && blockedStatus.error.code).toBe('FAL_SSRF_BLOCKED');
    expect(fetchMock).not.toHaveBeenCalled();

    // 2. response_url pointing to *.fal.media is rejected BEFORE second fetch
    const blockedResp = await pollFalQueueStatus({
      apiKey: 'fal-secret-key',
      statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_cdn/status',
      userId: 'u-no-cdn-auth-2',
    });
    expect(blockedResp.ok).toBe(false);
    expect(!blockedResp.ok && blockedResp.error.code).toBe('FAL_SSRF_BLOCKED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resetCircuitBreaker('fal-ai', 'u-no-cdn-auth-2');
  });

  it('rejects path-traversal model slugs and blocks unallowlisted response_url with FAL_SSRF_BLOCKED', async () => {
    const traversal = await submitFalVideoJob('fal-k', 'fal-ai/../other', {
      userId: 'u-slug',
      campaignId: 'c1',
      sceneTask: 'BROLL_TECH_LOOP',
      prompt: 'test',
      durationSec: 5,
      aspectRatio: '9:16',
    });
    expect(traversal.ok).toBe(false);
    expect(!traversal.ok && traversal.error.code).toBe('INVALID_MODEL_ID');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          status: 'COMPLETED',
          response_url: 'https://169.254.169.254/latest/meta-data',
        }),
      ),
    );
    const ssrfPoll = await pollFalQueueStatus({
      apiKey: 'fal-k',
      statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_2/status',
      userId: 'u-ssrf-resp',
    });
    expect(ssrfPoll.ok).toBe(false);
    expect(!ssrfPoll.ok && ssrfPoll.error.code).toBe('FAL_SSRF_BLOCKED');
    resetCircuitBreaker('fal-ai', 'u-ssrf-resp');
  });

  it('polls IN_PROGRESS -> COMPLETED cleanly on allowlisted *.fal.run hosts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
      .mockResolvedValueOnce(
        Response.json({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_1',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ video: { url: 'https://v3.fal.media/files/veo-out.mp4' } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const polled = await pollFalQueueStatus({
      apiKey: 'fal-k',
      statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_1/status',
      userId: 'u-poll-ok',
      pollIntervalMs: 1,
      maxWaitMs: 5_000,
    });
    expect(polled.ok).toBe(true);
    expect(polled.ok && (polled.value.video as { url?: string })?.url).toBe(
      'https://v3.fal.media/files/veo-out.mp4',
    );
    resetCircuitBreaker('fal-ai', 'u-poll-ok');
  });
});

describe('Live fal.ai OpenAPI schemas — Veo 3.1, Wan 2.2, Kling v2.1, Talking-Head & MMAudio v2', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('snaps Veo 3.1 Fast duration to "4s"|"6s"|"8s", sets resolution "1080p", clamps 1:1->9:16, and bills snapped seconds', async () => {
    expect(snapVeoDurationSec(3)).toBe(4);
    expect(snapVeoDurationSec(5)).toBe(6);
    expect(snapVeoDurationSec(8)).toBe(8);

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      Response.json({
        request_id: 'req_veo31_1',
        status_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_veo31_1/status',
        response_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_veo31_1',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitFalVideoJob('fal-key-1', 'fal-ai/veo3.1/fast', {
      userId: 'u-veo-1',
      campaignId: 'camp-1',
      sceneTask: 'BROLL_TECH_LOOP',
      prompt: 'Macro product showcase in natural morning light',
      durationSec: 5,
      aspectRatio: '1:1',
      imageUrl: 'https://cdn.example.com/product-frame.jpg',
    });

    expect(res.ok).toBe(true);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://queue.fal.run/fal-ai/veo3.1/fast/image-to-video',
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(body.duration).toBe('6s');
    expect(body.resolution).toBe('1080p');
    expect(body.aspect_ratio).toBe('9:16');
    expect(body.generate_audio).toBe(false);
    expect(body.image_url).toBe('https://cdn.example.com/product-frame.jpg');
    expect(res.ok && res.value.estimatedCostUsd).toBe(0.6);
    resetCircuitBreaker('fal-ai', 'u-veo-1');
  });

  it('normalizes Wan 2.2 slug to fal-ai/wan/v2.2-a14b/{text,image}-to-video (omitting duration) and snaps Kling v2.1 duration to "5"|"10"', async () => {
    expect(snapKlingDurationSec(5)).toBe(5);
    expect(snapKlingDurationSec(9)).toBe(10);

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      Response.json({ request_id: 'req_schema_ok' }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const wanRes = await submitFalVideoJob('fal-key-wan', 'fal-ai/wan-v2.2-a14b/text-to-video', {
      userId: 'u-wan-1',
      campaignId: 'camp-1',
      sceneTask: 'BROLL_TECH_LOOP',
      prompt: 'Clean desk workspace B-Roll',
      durationSec: 5,
      aspectRatio: '9:16',
      imageUrl: 'https://cdn.example.com/desk.jpg',
    });
    expect(wanRes.ok).toBe(true);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://queue.fal.run/fal-ai/wan/v2.2-a14b/image-to-video',
    );
    const wanBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(wanBody.duration).toBeUndefined();

    const klingRes = await submitFalVideoJob('fal-key-kling', 'fal-ai/kling-video/v2.1/master/text-to-video', {
      userId: 'u-kling-1',
      campaignId: 'camp-1',
      sceneTask: 'HOOK_CINEMATIC_3S',
      prompt: 'Dynamic product zoom',
      durationSec: 6,
      aspectRatio: '9:16',
    });
    expect(klingRes.ok).toBe(true);
    const klingBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as Record<string, unknown>;
    expect(klingBody.duration).toBe('5');
    expect(klingRes.ok && klingRes.value.estimatedCostUsd).toBe(0.225);
    resetCircuitBreaker('fal-ai', 'u-wan-1');
    resetCircuitBreaker('fal-ai', 'u-kling-1');
  });

  it('uses Kling AI Avatar v2 PRO by default/balanced/premium, standard only for cost_optimized, fails over on 503, and polls output', async () => {
    expect(FAL_KLING_AVATAR_V2_MODEL).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    expect(resolveTalkingHeadModel()).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    expect(resolveTalkingHeadModel('balanced')).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    expect(resolveTalkingHeadModel('premium')).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    expect(resolveTalkingHeadModel('cost_optimized')).toBe(FAL_KLING_AVATAR_V2_STANDARD_MODEL);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_omni_v2_failover',
          status_url: 'https://queue.fal.run/fal-ai/bytedance/omnihuman/v2/requests/req_omni/status',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/bytedance/omnihuman/v2/requests/req_omni',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ video: { url: 'https://v3.fal.media/files/omni-polled.mp4' } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await submitFalTalkingHeadWithFailover({
      apiKey: 'fal-key-th',
      imageUrl: 'https://cdn.example.com/kol-portrait.jpg',
      audioUrl: 'https://cdn.example.com/kol-voice.mp3',
      durationSec: 4.5,
      userId: 'u-th-failover',
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`https://queue.fal.run/${FAL_OMNIHUMAN_V2_MODEL}`);
    expect(res.ok).toBe(true);
    expect(res.ok && res.value.modelId).toBe(FAL_OMNIHUMAN_V2_MODEL);
    expect(res.ok && res.value.estimatedCostUsd).toBe(0.4725);

    const polled = await pollFalTalkingHeadJob({
      apiKey: 'fal-key-th',
      statusUrl: res.ok ? (res.value.statusUrl ?? '') : '',
      userId: 'u-th-failover',
      pollIntervalMs: 1,
    });
    expect(polled.ok).toBe(true);
    expect(polled.ok && polled.value.videoUrl).toBe('https://v3.fal.media/files/omni-polled.mp4');
    resetCircuitBreaker('fal-ai', 'u-th-failover');
  });

  it('falls back 4-tier (Kling v2 Pro -> OmniHuman v2 -> Kling v2 Standard -> OmniHuman v1.5) and supports cost_optimized Standard primary', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(new Response('gone', { status: 410 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_omni_v15_fallback',
          status_url: 'https://queue.fal.run/fal-ai/bytedance/omnihuman/v1.5/requests/req_v15/status',
        }),
      )
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_cost_opt_pro_fallback',
          status_url: 'https://queue.fal.run/fal-ai/kling-video/ai-avatar/v2/pro/requests/req_k2p/status',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const stdRes = await submitFalTalkingHeadWithFailover({
      apiKey: 'fal-key-th3',
      imageUrl: 'https://cdn.example.com/kol-portrait.jpg',
      audioUrl: 'https://cdn.example.com/kol-voice.mp3',
      durationSec: 4.5,
      userId: 'u-th-3tier',
    });
    expect(stdRes.ok).toBe(true);
    expect(stdRes.ok && stdRes.value.modelId).toBe(FAL_OMNIHUMAN_V15_MODEL);
    expect(stdRes.ok && stdRes.value.estimatedCostUsd).toBe(0.63);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`https://queue.fal.run/${FAL_OMNIHUMAN_V2_MODEL}`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`https://queue.fal.run/${FAL_KLING_AVATAR_V2_STANDARD_MODEL}`);
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`https://queue.fal.run/${FAL_OMNIHUMAN_V15_MODEL}`);

    const costOptRes = await submitFalTalkingHeadWithFailover({
      apiKey: 'fal-key-th3',
      imageUrl: 'https://cdn.example.com/kol-portrait.jpg',
      audioUrl: 'https://cdn.example.com/kol-voice.mp3',
      qualityTier: 'cost_optimized',
      durationSec: 4.5,
      userId: 'u-th-cost-opt',
    });
    expect(costOptRes.ok).toBe(true);
    expect(costOptRes.ok && costOptRes.value.modelId).toBe(FAL_KLING_AVATAR_V2_PRO_MODEL);
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`https://queue.fal.run/${FAL_KLING_AVATAR_V2_STANDARD_MODEL}`);
    expect(fetchMock.mock.calls[5]?.[0]).toBe(`https://queue.fal.run/${FAL_KLING_AVATAR_V2_PRO_MODEL}`);

    resetCircuitBreaker('fal-ai', 'u-th-3tier');
    resetCircuitBreaker('fal-ai', 'u-th-cost-opt');
  });

  it('distinguishes MMAudio v2 video-to-audio (videoWithFoleyUrl) from text-to-audio (audioUrl) and polls cleanly', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_foley_v2a',
          video: { url: 'https://v3.fal.media/files/broll-with-foley.mp4' },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req_foley_t2a',
          status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio/requests/req_t2a/status',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          status: 'COMPLETED',
          response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/text-to-audio/requests/req_t2a',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ audio: { url: 'https://v3.fal.media/files/foley-track.wav' } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const v2a = await submitMmaudioFoleyJob({
      apiKey: 'fal-key-foley',
      videoUrl: 'https://v3.fal.media/files/broll.mp4',
      prompt: 'subtle mechanical keyboard taps and warm room ambience',
      durationSec: 5,
      userId: 'u-foley-1',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://queue.fal.run/${FAL_MMAUDIO_V2_MODEL}`);
    expect(v2a.ok).toBe(true);
    expect(v2a.ok && v2a.value.videoWithFoleyUrl).toBe('https://v3.fal.media/files/broll-with-foley.mp4');
    expect(v2a.ok && v2a.value.audioUrl).toBeUndefined();
    expect(v2a.ok && v2a.value.recommendedMixDb).toBe(DEFAULT_FOLEY_MIX_DB);
    expect(v2a.ok && v2a.value.estimatedCostUsd).toBe(0.005);

    const t2a = await submitMmaudioFoleyJob({
      apiKey: 'fal-key-foley',
      mode: 'text-to-audio',
      prompt: 'warm coffee shop room tone',
      durationSec: 5,
      userId: 'u-foley-1',
    });
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      `https://queue.fal.run/${FAL_MMAUDIO_V2_TEXT_TO_AUDIO_MODEL}`,
    );
    expect(t2a.ok).toBe(true);

    const polled = await pollMmaudioFoleyJob({
      apiKey: 'fal-key-foley',
      statusUrl: t2a.ok ? (t2a.value.statusUrl ?? '') : '',
      userId: 'u-foley-1',
      pollIntervalMs: 1,
    });
    expect(polled.ok).toBe(true);
    expect(polled.ok && polled.value.audioUrl).toBe('https://v3.fal.media/files/foley-track.wav');
    expect(polled.ok && polled.value.videoWithFoleyUrl).toBeUndefined();
    resetCircuitBreaker('fal-ai', 'u-foley-1');
  });
});
