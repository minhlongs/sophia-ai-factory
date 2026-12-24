import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  publishVideo,
  checkPublishStatus,
  getUserInfo,
} from '@/land/tiktok/tiktok-oauth-client';
import { TikTokPublisher } from '@/land/video/publishing/providers/tiktok-publisher';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('tiktok-oauth-client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('publishVideo', () => {
    it('succeeds when TikTok returns error.code === "ok"', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: 'v_pub_url~v2.123456' },
            error: { code: 'ok', message: '' },
          }),
          { status: 200 },
        ),
      );

      const publishId = await publishVideo({
        accessToken: 'act.valid',
        videoUrl: 'https://cdn.example.com/video.mp4',
        title: 'Affiliate review',
      });

      expect(publishId).toBe('v_pub_url~v2.123456');
    });

    it('throws when TikTok returns a non-ok error code', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'spam_risk_too_many_posts', message: 'Too many posts today' },
          }),
          { status: 200 },
        ),
      );

      await expect(
        publishVideo({
          accessToken: 'act.valid',
          videoUrl: 'https://cdn.example.com/video.mp4',
          title: 'Affiliate review',
        }),
      ).rejects.toThrow('Too many posts today');
    });

    it('omits post_info.is_aigc when isAigc is undefined, and emits is_aigc when provided', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ data: { publish_id: 'pub-omit' }, error: { code: 'ok', message: '' } }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ data: { publish_id: 'pub-true' }, error: { code: 'ok', message: '' } }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ data: { publish_id: 'pub-false' }, error: { code: 'ok', message: '' } }),
            { status: 200 },
          ),
        );
      globalThis.fetch = fetchMock;

      await publishVideo({
        accessToken: 'act.valid',
        videoUrl: 'https://cdn.example.com/video.mp4',
        title: 'Default payload',
      });
      const omitBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(omitBody.post_info.is_aigc).toBeUndefined();

      await publishVideo({
        accessToken: 'act.valid',
        videoUrl: 'https://cdn.example.com/video.mp4',
        title: 'AI clip',
        isAigc: true,
      });
      const trueBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
      expect(trueBody.post_info.is_aigc).toBe(true);

      await publishVideo({
        accessToken: 'act.valid',
        videoUrl: 'https://cdn.example.com/video.mp4',
        title: 'Real clip',
        isAigc: false,
      });
      const falseBody = JSON.parse(String((fetchMock.mock.calls[2]?.[1] as RequestInit).body));
      expect(falseBody.post_info.is_aigc).toBe(false);
    });
  });

  describe('TikTokPublisher is_aigc & Hook-First #ad integration', () => {
    const prevKey = process.env.TIKTOK_CLIENT_KEY;

    beforeEach(() => {
      process.env.TIKTOK_CLIENT_KEY = 'tt_live_test_key';
    });

    afterEach(() => {
      if (prevKey === undefined) {
        delete process.env.TIKTOK_CLIENT_KEY;
      } else {
        process.env.TIKTOK_CLIENT_KEY = prevKey;
      }
    });

    it('defaults post_info.is_aigc to true and preserves Hook-First standalone #ad caption', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { publish_id: 'pub-hook-1' }, error: { code: 'ok', message: '' } }),
          { status: 200 },
        ),
      );
      globalThis.fetch = fetchMock;

      const publisher = new TikTokPublisher('act.valid');
      const publishId = await publisher.upload('https://cdn.example.com/video.mp4', {
        caption: '30s AI voice demo · Code VOICE22 #ad',
        hashtags: ['ai'],
      });

      expect(publishId).toBe('pub-hook-1');
      const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(body.post_info.is_aigc).toBe(true);
      expect(body.post_info.title).toBe('30s AI voice demo · Code VOICE22 #ad');
    });

    it('forwards is_aigc: false when containsSyntheticMedia is false and prefixes #ad for #adapt/#addon', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { publish_id: 'pub-non-aigc' }, error: { code: 'ok', message: '' } }),
          { status: 200 },
        ),
      );
      globalThis.fetch = fetchMock;

      const publisher = new TikTokPublisher('act.valid');
      await publisher.upload('https://cdn.example.com/video.mp4', {
        caption: 'Best #addon to #adapt faster',
        hashtags: ['tech'],
        containsSyntheticMedia: false,
      });

      const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(body.post_info.is_aigc).toBe(false);
      expect(body.post_info.title).toBe('#ad Best #addon to #adapt faster');
    });

    it('preserves trailing #ad disclosure when Hook-First caption exceeds 150 characters', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: { publish_id: 'pub-long-hook' }, error: { code: 'ok', message: '' } }),
          { status: 200 },
        ),
      );
      globalThis.fetch = fetchMock;

      const longHook = `${'Save 8h/week with this workflow '.repeat(5)}Code VOICE22 #ad`;
      const publisher = new TikTokPublisher('act.valid');
      await publisher.upload('https://cdn.example.com/video.mp4', {
        caption: longHook,
        hashtags: ['ai'],
      });

      const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(body.post_info.title.length).toBeLessThanOrEqual(150);
      expect(body.post_info.title.startsWith('Save 8h/week')).toBe(true);
      expect(body.post_info.title.endsWith(' #ad')).toBe(true);
    });

    it('sets post_info.is_aigc via buildTikTokPostInfo on chunked r2:// FILE_UPLOAD', async () => {
      const hash = 'e'.repeat(64);
      const objectKey = `private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
      const chunkBytes = new Uint8Array([1, 2, 3, 4]);
      const r2 = {
        head: vi.fn(async () => ({
          size: chunkBytes.byteLength,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: hash },
        })),
        get: vi.fn(async () => ({
          size: chunkBytes.byteLength,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: hash },
          body: new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(chunkBytes);
              controller.close();
            },
          }),
        })),
      };
      (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { publish_id: 'r2-aigc-1', upload_url: 'https://open-upload.tiktokapis.com/chunk' },
              error: { code: 'ok', message: '' },
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(new Response(null, { status: 201 }));
      globalThis.fetch = fetchMock;

      try {
        const publisher = new TikTokPublisher('act.valid');
        const publishId = await publisher.upload(`r2://${objectKey}`, {
          caption: '30s AI voice demo #ad',
          hashtags: ['ai'],
          containsSyntheticMedia: false,
          ownerUserId: 'user-1',
          ownerOrgId: 'org-1',
        } as Parameters<typeof publisher.upload>[1]);

        expect(publishId).toBe('r2-aigc-1');
        const initBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
        expect(initBody.post_info.is_aigc).toBe(false);
        expect(initBody.post_info.title).toBe('30s AI voice demo #ad');
      } finally {
        delete (globalThis as Record<string, unknown>).__env__;
      }
    });
  });

  describe('checkPublishStatus', () => {
    it('succeeds when TikTok returns error.code === "ok"', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              status: 'PUBLISH_COMPLETE',
              publicaly_available_post_id: ['7389123456789'],
            },
            error: { code: 'ok', message: '' },
          }),
          { status: 200 },
        ),
      );

      const status = await checkPublishStatus('act.valid', 'v_pub_url~v2.123456');
      expect(status).toEqual({
        status: 'PUBLISH_COMPLETE',
        publicUrl: 'https://www.tiktok.com/video/7389123456789',
      });
    });

    it('throws when TikTok returns a real error code', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'access_token_invalid', message: 'Access token expired' },
          }),
          { status: 401 },
        ),
      );

      await expect(checkPublishStatus('act.expired', 'pub-1')).rejects.toThrow(
        'Access token expired',
      );
    });
  });

  describe('getUserInfo', () => {
    it('succeeds when TikTok returns error.code === "ok"', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              user: {
                open_id: 'open-123',
                display_name: 'Sophia Creator',
                avatar_url: 'https://cdn.example.com/avatar.jpg',
              },
            },
            error: { code: 'ok', message: '' },
          }),
          { status: 200 },
        ),
      );

      const user = await getUserInfo('act.valid');
      expect(user).toEqual({
        open_id: 'open-123',
        display_name: 'Sophia Creator',
        avatar_url: 'https://cdn.example.com/avatar.jpg',
      });
    });

    it('throws when TikTok returns a real error code', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'scope_not_authorized', message: 'Missing user.info.basic scope' },
          }),
          { status: 200 },
        ),
      );

      await expect(getUserInfo('act.valid')).rejects.toThrow('Missing user.info.basic scope');
    });
  });
});
