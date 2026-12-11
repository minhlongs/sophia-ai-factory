import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NonRetriableError } from 'inngest';
import { InstagramPublisher } from '@/land/video/publishing/providers/instagram-publisher';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

describe('InstagramPublisher', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    delete process.env.INSTAGRAM_APP_ID;
    delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    delete process.env.INSTAGRAM_APP_ID;
    delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;
    vi.restoreAllMocks();
  });

  describe('fail-closed when INSTAGRAM_APP_ID absent', () => {
    it('throws NonRetriableError on upload when INSTAGRAM_APP_ID absent', async () => {
      const publisher = new InstagramPublisher('tok', 'ig_user_1');
      await expect(
        publisher.upload('https://cdn.example.com/v.mp4', {
          caption: 'caption',
          hashtags: ['#ig'],
        }),
      ).rejects.toThrow(NonRetriableError);
      await expect(
        publisher.upload('https://cdn.example.com/v.mp4', {
          caption: 'caption',
          hashtags: ['#ig'],
        }),
      ).rejects.toThrow(/PROVIDER_NOT_CONFIGURED/);
    });

    it('throws NonRetriableError on pollStatus when INSTAGRAM_APP_ID absent', async () => {
      const publisher = new InstagramPublisher('tok', 'ig_user_1');
      await expect(publisher.pollStatus('ig_99')).rejects.toThrow(NonRetriableError);
    });

    it('throws NonRetriableError on getMetrics when INSTAGRAM_APP_ID absent', async () => {
      const publisher = new InstagramPublisher('tok', 'ig_user_1');
      await expect(publisher.getMetrics('ig_99')).rejects.toThrow(NonRetriableError);
    });
  });

  describe('real mode', () => {
    beforeEach(() => {
      process.env.INSTAGRAM_APP_ID = 'ig_app_id';
    });

    it('creates media container then publishes for external HTTPS URL', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'container_456' }), { status: 200 }),
      );
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'ig_post_789' }), { status: 200 }),
      );

      const publisher = new InstagramPublisher('ig_access_token', 'ig_user_123');
      const id = await publisher.upload('https://cdn.example.com/v.mp4', {
        caption: 'test reel',
        hashtags: ['#reel', '#ai'],
        productLink: 'https://shop.com',
      });

      expect(id).toBe('ig_post_789');
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const firstCallUrl = fetchSpy.mock.calls[0][0] as string;
      expect(firstCallUrl).toContain('/ig_user_123/media');
    });

    it('mints a 15-minute signed /api/publishing/media URL for canonical r2:// URIs', async () => {
      process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'super-secret-signing-key-32-chars';
      process.env.NEXT_PUBLIC_APP_URL = 'https://app.sophia.example';

      const fetchSpy = vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'container_r2' }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'ig_r2_post' }), { status: 200 }));

      const hash = 'f'.repeat(64);
      const r2Uri = `r2://private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
      const publisher = new InstagramPublisher('ig_access_token', 'ig_user_123');
      const id = await publisher.upload(r2Uri, {
        caption: 'r2 reel',
        hashtags: ['#reel'],
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      } as Parameters<typeof publisher.upload>[1]);

      expect(id).toBe('ig_r2_post');
      const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body)) as { video_url: string };
      expect(body.video_url).toMatch(/^https:\/\/app\.sophia\.example\/api\/publishing\/media\?token=/);
    });

    it('fails closed with MEDIA_SIGNING_NOT_CONFIGURED for r2:// when signing secret is missing', async () => {
      const hash = 'e'.repeat(64);
      const r2Uri = `r2://private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
      const publisher = new InstagramPublisher('ig_access_token', 'ig_user_123');

      const ownedMeta = {
        caption: 'r2 reel',
        hashtags: ['#reel'],
        ownerUserId: 'user-1',
      } as Parameters<typeof publisher.upload>[1];
      await expect(publisher.upload(r2Uri, ownedMeta)).rejects.toThrow(NonRetriableError);
      await expect(publisher.upload(r2Uri, ownedMeta)).rejects.toThrow(/MEDIA_SIGNING_NOT_CONFIGURED/);
    });
  });
});
