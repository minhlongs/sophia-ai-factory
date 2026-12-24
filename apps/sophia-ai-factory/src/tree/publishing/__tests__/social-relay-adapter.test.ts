import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FailureKind } from '@/seed/types/failure-kind';

const mocks = vi.hoisted(() => ({
  shouldAllowRequest: vi.fn(),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mocks.shouldAllowRequest,
  recordSuccess: mocks.recordSuccess,
  recordFailure: mocks.recordFailure,
}));

import {
  SOCIAL_RELAY_ENDPOINTS,
  SOCIAL_RELAY_PROVIDER_KEY,
  isSocialRelayProvider,
  parseSocialRelayConfig,
  publishViaSocialRelay,
  serializeSocialRelayConfig,
} from '../social-relay-adapter';

describe('social-relay-adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shouldAllowRequest.mockReturnValue(true);
  });

  it('validates and round-trips SocialRelayConfig serialization', () => {
    expect(isSocialRelayProvider('upload_post')).toBe(true);
    expect(isSocialRelayProvider('late')).toBe(true);
    expect(isSocialRelayProvider('unknown')).toBe(false);

    const raw = serializeSocialRelayConfig({
      provider: 'upload_post',
      apiKey: '  up_live_12345678  ',
      profileId: ' creator-1 ',
    });
    expect(parseSocialRelayConfig(raw)).toEqual({
      provider: 'upload_post',
      apiKey: 'up_live_12345678',
      profileId: 'creator-1',
    });

    expect(parseSocialRelayConfig('not-json')).toBeNull();
    expect(parseSocialRelayConfig(JSON.stringify({ provider: 'bad', apiKey: '12345678' }))).toBeNull();
    expect(parseSocialRelayConfig(JSON.stringify({ provider: 'late', apiKey: '   ' }))).toBeNull();
  });

  it('publishes via Upload-Post with Apikey header and records circuit breaker success', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ request_id: 'up-req-1', post_url: 'https://www.tiktok.com/@creator/video/1' }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: { provider: 'upload_post', apiKey: 'up_live_secret_123', profileId: 'prof-1' },
      platform: 'tiktok',
      videoUrl: 'https://cdn.example.com/clip.mp4',
      title: 'Affiliate Hook',
      caption: 'Check link in bio',
      scheduledAt: '2026-12-20T10:00:00.000Z',
    });

    expect(res).toEqual({
      success: true,
      postId: 'up-req-1',
      postUrl: 'https://www.tiktok.com/@creator/video/1',
      provider: 'upload_post',
      platform: 'tiktok',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(SOCIAL_RELAY_ENDPOINTS.upload_post);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.redirect).toBe('manual');
    expect(init.headers).toEqual({
      Authorization: 'Apikey up_live_secret_123',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(init.body))).toEqual({
      video: 'https://cdn.example.com/clip.mp4',
      title: 'Affiliate Hook',
      description: 'Check link in bio',
      platform: ['tiktok'],
      user: 'prof-1',
      scheduled_date: '2026-12-20T10:00:00.000Z',
    });
    expect(mocks.recordSuccess).toHaveBeenCalledWith(SOCIAL_RELAY_PROVIDER_KEY);
  });

  it('publishes via Late API with Bearer header and nested post metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ post: { _id: 'late-post-9', url: 'https://youtube.com/shorts/9' } }),
        { status: 201 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: { provider: 'late', apiKey: 'late_live_secret_999', profileId: 'acc-9' },
      platform: 'youtube',
      videoUrl: 'https://cdn.example.com/short.mp4',
      title: 'YT Short',
      caption: 'Subscribe now',
    });

    expect(res).toEqual({
      success: true,
      postId: 'late-post-9',
      postUrl: 'https://youtube.com/shorts/9',
      provider: 'late',
      platform: 'youtube',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(SOCIAL_RELAY_ENDPOINTS.late);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.headers).toEqual({
      Authorization: 'Bearer late_live_secret_999',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(init.body))).toEqual({
      content: 'Subscribe now',
      title: 'YT Short',
      mediaItems: [{ type: 'video', url: 'https://cdn.example.com/short.mp4' }],
      platforms: [{ platform: 'youtube', accountId: 'acc-9' }],
    });
  });

  it('fails closed without calling fetch when BYOK key is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: { provider: 'upload_post', apiKey: '   ' },
      platform: 'instagram',
      videoUrl: 'https://cdn.example.com/reel.mp4',
      title: 'Reel',
      caption: 'Caption',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('SOCIAL_RELAY_KEY_MISSING');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks private/SSRF video URLs before making any HTTP call', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: { provider: 'late', apiKey: 'late_key_123456' },
      platform: 'tiktok',
      videoUrl: 'https://169.254.169.254/latest/meta-data',
      title: 'SSRF',
      caption: 'SSRF',
    });

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/SSRF_BLOCKED/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('short-circuits when social_relay circuit breaker is open', async () => {
    mocks.shouldAllowRequest.mockReturnValueOnce(false);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: { provider: 'upload_post', apiKey: 'up_key_123456' },
      platform: 'tiktok',
      videoUrl: 'https://cdn.example.com/clip.mp4',
      title: 'Title',
      caption: 'Caption',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Circuit breaker open');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('classifies HTTP 401 and 3xx redirect errors and records circuit breaker failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn()
        .mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
        .mockResolvedValueOnce(
          new Response(null, { status: 302, headers: { location: 'https://evil.example' } }),
        ),
    );

    const authFail = await publishViaSocialRelay({
      config: { provider: 'late', apiKey: 'bad_key_123456' },
      platform: 'instagram',
      videoUrl: 'https://cdn.example.com/clip.mp4',
      title: 'Title',
      caption: 'Caption',
    });
    expect(authFail.success).toBe(false);
    expect(authFail.error).toContain('HTTP 401');
    expect(mocks.recordFailure).toHaveBeenCalledWith(SOCIAL_RELAY_PROVIDER_KEY, FailureKind.AUTH_FAILURE);

    const redirectFail = await publishViaSocialRelay({
      config: { provider: 'upload_post', apiKey: 'up_key_123456' },
      platform: 'tiktok',
      videoUrl: 'https://cdn.example.com/clip.mp4',
      title: 'Title',
      caption: 'Caption',
    });
    expect(redirectFail.success).toBe(false);
    expect(redirectFail.error).toContain('HTTP redirect rejected: 302');
    expect(mocks.recordFailure).toHaveBeenCalledTimes(2);
  });

  it('publishes via Postiz BYOK relay with custom endpointBaseUrl and 0-byte URL reference', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'postiz-42', url: 'https://postiz.customer.com/p/42' }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: {
        provider: 'postiz',
        apiKey: 'postiz_live_key_123',
        profileId: 'int_yt_1',
        endpointBaseUrl: 'https://postiz.customer.com/api/public/v1/posts',
      },
      platform: 'youtube',
      videoUrl: 'https://v3.fal.media/files/final.mp4',
      title: 'Postiz Short',
      caption: 'Zero-COGS distribution',
    });

    expect(res).toEqual({
      success: true,
      postId: 'postiz-42',
      postUrl: 'https://postiz.customer.com/p/42',
      provider: 'postiz',
      platform: 'youtube',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://postiz.customer.com/api/public/v1/posts');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.headers).toEqual({
      Authorization: 'postiz_live_key_123',
      'Content-Type': 'application/json',
    });
  });

  it('dispatches HMAC-SHA256 signed JSON payload to custom_webhook (n8n/Make/NAS)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'wh-run-7', url: 'https://n8n.customer.com/exec/7' }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await publishViaSocialRelay({
      config: {
        provider: 'custom_webhook',
        apiKey: '',
        webhookUrl: 'https://n8n.customer.com/webhook/sophia-publish',
        signingSecret: 'whsec_customer_secret_99',
      },
      platform: 'tiktok',
      videoUrl: 'https://v3.fal.media/files/final.mp4',
      title: 'Webhook Short',
      caption: 'Archive + publish',
    });

    expect(res).toEqual({
      success: true,
      postId: 'wh-run-7',
      postUrl: 'https://n8n.customer.com/exec/7',
      provider: 'custom_webhook',
      platform: 'tiktok',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://n8n.customer.com/webhook/sophia-publish');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers['X-Sophia-Signature']).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(JSON.parse(String(init.body))).toEqual({
      event: 'video.ready_to_publish',
      videoUrl: 'https://v3.fal.media/files/final.mp4',
      title: 'Webhook Short',
      caption: 'Archive + publish',
      platform: 'tiktok',
    });
  });

  it('forwards isAigc, shareToFeed, hashtags, and scheduledAt across all relay providers', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'p-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'u-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'l-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'w-1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const common = {
      platform: 'instagram' as const,
      videoUrl: 'https://cdn.example.com/reel.mp4',
      title: 'Hook Title',
      caption: 'Hook caption #ad',
      scheduledAt: '2026-12-25T12:00:00.000Z',
      isAigc: true,
      shareToFeed: true,
      hashtags: ['reels', 'ai'],
    };

    await publishViaSocialRelay({
      ...common,
      config: { provider: 'postiz', apiKey: 'pz_key', profileId: 'int_1' },
    });
    const postizBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
    expect(postizBody.type).toBe('schedule');
    expect(postizBody.date).toBe('2026-12-25T12:00:00.000Z');
    expect(postizBody.posts[0].settings).toEqual({
      __type: 'instagram',
      title: 'Hook Title',
      is_aigc: true,
      share_to_feed: true,
      hashtags: ['reels', 'ai'],
    });

    await publishViaSocialRelay({
      ...common,
      config: { provider: 'upload_post', apiKey: 'up_key', profileId: 'prof_1' },
    });
    const uploadPostBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(uploadPostBody.scheduled_date).toBe('2026-12-25T12:00:00.000Z');
    expect(uploadPostBody.is_aigc).toBe(true);
    expect(uploadPostBody.share_to_feed).toBe(true);
    expect(uploadPostBody.hashtags).toEqual(['reels', 'ai']);

    await publishViaSocialRelay({
      ...common,
      config: { provider: 'late', apiKey: 'late_key', profileId: 'acc_1' },
    });
    const lateBody = JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body));
    expect(lateBody.scheduledFor).toBe('2026-12-25T12:00:00.000Z');
    expect(lateBody.tags).toEqual(['reels', 'ai']);
    expect(lateBody.platforms[0].platformSpecificData).toEqual({
      isAigc: true,
      shareToFeed: true,
    });

    await publishViaSocialRelay({
      ...common,
      config: {
        provider: 'custom_webhook',
        apiKey: '',
        webhookUrl: 'https://n8n.customer.com/webhook/viral',
      },
    });
    const webhookBody = JSON.parse(String((fetchMock.mock.calls[3]?.[1] as RequestInit).body));
    expect(webhookBody.scheduledAt).toBe('2026-12-25T12:00:00.000Z');
    expect(webhookBody.isAigc).toBe(true);
    expect(webhookBody.shareToFeed).toBe(true);
    expect(webhookBody.hashtags).toEqual(['reels', 'ai']);
  });
});
