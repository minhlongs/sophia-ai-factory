import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  publishVideo,
  checkPublishStatus,
  getUserInfo,
} from '@/land/tiktok/tiktok-oauth-client';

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
