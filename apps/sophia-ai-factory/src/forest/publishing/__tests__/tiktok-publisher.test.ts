import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NonRetriableError } from 'inngest';
import type { R2Bucket } from '@cloudflare/workers-types';

const tiktokMocks = vi.hoisted(() => ({
  publishVideo: vi.fn(),
  checkPublishStatus: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/land/tiktok/tiktok-oauth-client', () => ({
  publishVideo: tiktokMocks.publishVideo,
  checkPublishStatus: tiktokMocks.checkPublishStatus,
}));

import { TikTokPublisher } from '@/land/video/publishing/providers/tiktok-publisher';

describe('TikTokPublisher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TIKTOK_CLIENT_KEY;
    delete (globalThis as Record<string, unknown>).__env__;
  });

  afterEach(() => {
    delete process.env.TIKTOK_CLIENT_KEY;
    delete (globalThis as Record<string, unknown>).__env__;
    vi.restoreAllMocks();
  });

  describe('fail-closed when TIKTOK_CLIENT_KEY absent', () => {
    it('throws NonRetriableError on upload when TIKTOK_CLIENT_KEY absent', async () => {
      const publisher = new TikTokPublisher('tok');
      await expect(
        publisher.upload('https://example.com/v.mp4', {
          caption: 'test',
          hashtags: ['#ai'],
        }),
      ).rejects.toThrow(NonRetriableError);
      await expect(
        publisher.upload('https://example.com/v.mp4', {
          caption: 'test',
          hashtags: ['#ai'],
        }),
      ).rejects.toThrow(/PROVIDER_NOT_CONFIGURED/);
      expect(tiktokMocks.publishVideo).not.toHaveBeenCalled();
    });

    it('throws NonRetriableError on pollStatus when TIKTOK_CLIENT_KEY absent', async () => {
      const publisher = new TikTokPublisher('tok');
      await expect(publisher.pollStatus('pk_123')).rejects.toThrow(NonRetriableError);
    });

    it('throws NonRetriableError on getMetrics when TIKTOK_CLIENT_KEY absent', async () => {
      const publisher = new TikTokPublisher('tok');
      await expect(publisher.getMetrics('pk_123')).rejects.toThrow(NonRetriableError);
    });
  });

  describe('upload — real mode (env set)', () => {
    beforeEach(() => {
      process.env.TIKTOK_CLIENT_KEY = 'testkey';
    });

    it('calls publishVideo and returns publish_id for external HTTPS URLs', async () => {
      tiktokMocks.publishVideo.mockResolvedValueOnce('pk_123');
      const publisher = new TikTokPublisher('access_tok');
      const id = await publisher.upload('https://example.com/v.mp4', {
        caption: 'hello world',
        hashtags: ['#ai'],
      });
      expect(id).toBe('pk_123');
      expect(tiktokMocks.publishVideo).toHaveBeenCalledWith(
        expect.objectContaining({ accessToken: 'access_tok' }),
      );
    });

    it('uses FILE_UPLOAD chunked streaming from R2 for canonical r2:// URIs instead of PULL_FROM_URL', async () => {
      const hash = 'd'.repeat(64);
      const objectKey = `private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
      const r2Uri = `r2://${objectKey}`;
      const chunkBytes = new Uint8Array([1, 2, 3, 4, 5]);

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
      } as unknown as R2Bucket;
      (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

      const fetchSpy = vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { publish_id: 'tt_r2_pub_1', upload_url: 'https://upload.tiktok.com/chunk' },
              error: { code: 'ok' },
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(new Response(null, { status: 201 }));

      const publisher = new TikTokPublisher('access_tok');
      const id = await publisher.upload(r2Uri, {
        caption: 'r2 upload test',
        hashtags: ['#ai'],
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      } as Parameters<typeof publisher.upload>[1]);

      expect(id).toBe('tt_r2_pub_1');
      expect(tiktokMocks.publishVideo).not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const initPayload = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body));
      expect(initPayload.source_info.source).toBe('FILE_UPLOAD');
      expect(initPayload.source_info.video_size).toBe(5);
    });

    it('auth header passed via publishVideo call', async () => {
      tiktokMocks.publishVideo.mockResolvedValueOnce('pk_456');
      const publisher = new TikTokPublisher('Bearer_token_xyz');
      await publisher.upload('https://v.mp4', { caption: 'c', hashtags: [] });
      expect(tiktokMocks.publishVideo).toHaveBeenCalledWith(
        expect.objectContaining({ accessToken: 'Bearer_token_xyz' }),
      );
    });

    it('routes inbox_draft publishMode through uploadVideoChunkedToTikTok without post_info', async () => {
      const videoBytes = new Uint8Array([9, 8, 7, 6]);
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(videoBytes, {
            status: 200,
            headers: { 'content-type': 'video/mp4', 'content-length': '4' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { publish_id: 'tt_inbox_pub_1', upload_url: 'https://upload.tiktok.com/inbox-chunk' },
              error: { code: 'ok' },
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(new Response(null, { status: 201 }));

      const publisher = new TikTokPublisher('access_tok');
      const id = await publisher.upload('https://cdn.example.com/clip.mp4', {
        caption: 'draft clip',
        hashtags: ['#ad'],
        publishMode: 'inbox_draft',
        grantedScopes: ['user.info.basic', 'video.upload'],
      });

      expect(id).toBe('tt_inbox_pub_1');
      expect(tiktokMocks.publishVideo).not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      const initUrl = String(fetchSpy.mock.calls[1]?.[0]);
      const initBody = JSON.parse(String((fetchSpy.mock.calls[1]?.[1] as RequestInit)?.body));
      expect(initUrl).toContain('/post/publish/inbox/video/init/');
      expect(initBody.post_info).toBeUndefined();
      expect(initBody.source_info.source).toBe('FILE_UPLOAD');
    });

    it('pollStatus maps PUBLISH_COMPLETE → live', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'PUBLISH_COMPLETE' });
      const publisher = new TikTokPublisher('tok');
      const s = await publisher.pollStatus('pk_123');
      expect(s).toBe('live');
    });

    it('pollStatus maps SEND_TO_USER_INBOX → draft_pending_manual (never live)', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'SEND_TO_USER_INBOX' });
      const publisher = new TikTokPublisher('tok');
      const s = await publisher.pollStatus('pk_inbox_123');
      expect(s).toBe('draft_pending_manual');
    });

    it('uploadWithMeta + getLastUploadMeta preserve SELF_ONLY privacy and pollStatus returns live_private', async () => {
      tiktokMocks.publishVideo.mockResolvedValueOnce('pk_private_1');
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'PUBLISH_COMPLETE' });
      const publisher = new TikTokPublisher('access_tok');

      const uploadMeta = await publisher.uploadWithMeta('https://example.com/v.mp4', {
        caption: 'private fallback',
        hashtags: ['#ai'],
      });

      expect(uploadMeta.publishId).toBe('pk_private_1');
      expect(uploadMeta.publishMode).toBe('direct');
      expect(uploadMeta.effectivePrivacyLevel).toBe('SELF_ONLY');
      expect(uploadMeta.downgradeWarning).toMatch(/SELF_ONLY/i);
      expect(publisher.getLastUploadMeta()).toEqual(uploadMeta);

      const status = await publisher.pollStatus('pk_private_1');
      expect(status).toBe('live_private');
    });

    it('uploadWithMeta with PUBLIC_TO_EVERYONE returns live on PUBLISH_COMPLETE', async () => {
      tiktokMocks.publishVideo.mockResolvedValueOnce('pk_pub_1');
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'PUBLISH_COMPLETE' });
      const publisher = new TikTokPublisher('access_tok');

      const uploadMeta = await publisher.uploadWithMeta('https://example.com/v.mp4', {
        caption: 'public video',
        hashtags: ['#ai'],
        tiktokPrivacyLevel: 'PUBLIC_TO_EVERYONE',
      });

      expect(uploadMeta.effectivePrivacyLevel).toBe('PUBLIC_TO_EVERYONE');
      expect(uploadMeta.downgradeWarning).toBeUndefined();

      const status = await publisher.pollStatus('pk_pub_1');
      expect(status).toBe('live');
    });

    it('pollStatus returns draft_pending_manual when uploadContext has inbox_draft even on SUCCESS', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'SUCCESS' });
      const publisher = new TikTokPublisher('tok');
      const status = await publisher.pollStatus('pk_draft_ctx', {
        publishMode: 'inbox_draft',
        effectivePrivacyLevel: 'INBOX_DRAFT',
      });
      expect(status).toBe('draft_pending_manual');
    });

    it('pollStatus returns live_private when downgradeWarning indicates downgrade to private', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'SUCCESS' });
      const publisher = new TikTokPublisher('tok');
      const status = await publisher.pollStatus('pk_downgraded', {
        publishMode: 'direct',
        effectivePrivacyLevel: 'PUBLIC_TO_EVERYONE',
        downgradeWarning: 'Unaudited app downgraded privacy to private',
      });
      expect(status).toBe('live_private');
    });

    it('pollStatus maps FAILED → failed', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'FAILED' });
      const publisher = new TikTokPublisher('tok');
      const s = await publisher.pollStatus('pk_123');
      expect(s).toBe('failed');
    });

    it('pollStatus returns processing for unknown status', async () => {
      tiktokMocks.checkPublishStatus.mockResolvedValueOnce({ status: 'IN_REVIEW' });
      const publisher = new TikTokPublisher('tok');
      const s = await publisher.pollStatus('pk_123');
      expect(s).toBe('processing');
    });
  });
});
