import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Buffer } from 'node:buffer';
import { NonRetriableError } from 'inngest';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/land/youtube/oauth/byok-oauth-resolver', () => ({
  resolveYouTubeOAuthCredentialsForUser: vi.fn(),
}));

import { YouTubePublisher } from '@/land/video/publishing/providers/youtube-publisher';
import { buildPublisher } from '@/land/video/publishing/upload/publisher-factory';
import { resolveYouTubeOAuthCredentialsForUser } from '@/land/youtube/oauth/byok-oauth-resolver';
import { logger } from '@/seed/utils/logger-utility';

describe('YouTubePublisher', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(resolveYouTubeOAuthCredentialsForUser).mockResolvedValue(null);
    delete process.env.YOUTUBE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
  });

  afterEach(() => {
    delete process.env.YOUTUBE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
  });

  describe('fail-closed when credentials absent', () => {
    it('throws NonRetriableError on upload when neither GOOGLE_CLIENT_ID nor YOUTUBE_CLIENT_ID is set', async () => {
      const publisher = new YouTubePublisher('tok');
      await expect(
        publisher.upload('https://cdn.example.com/v.mp4', {
          caption: 'caption',
          hashtags: ['#yt'],
        }),
      ).rejects.toThrow(NonRetriableError);
      await expect(
        publisher.upload('https://cdn.example.com/v.mp4', {
          caption: 'caption',
          hashtags: ['#yt'],
        }),
      ).rejects.toThrow(/PROVIDER_NOT_CONFIGURED/);
    });

    it('throws NonRetriableError on pollStatus when credentials are missing', async () => {
      const publisher = new YouTubePublisher('tok');
      await expect(publisher.pollStatus('yt_99')).rejects.toThrow(NonRetriableError);
    });

    it('throws NonRetriableError on getMetrics when credentials are missing', async () => {
      const publisher = new YouTubePublisher('tok');
      await expect(publisher.getMetrics('yt_99')).rejects.toThrow(NonRetriableError);
    });
  });

  describe('personal youtube_oauth BYOK credentials', () => {
    it('allows upload, pollStatus, and getMetrics via ownerContext when platform env vars are unset', async () => {
      vi.mocked(resolveYouTubeOAuthCredentialsForUser).mockResolvedValue({
        clientId: 'byok-client-id.apps.googleusercontent.com',
        clientSecret: 'byok-client-secret',
      });

      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy
        .mockResolvedValueOnce(
          new Response(Buffer.from('videobytes'), {
            status: 200,
            headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(null, {
            status: 200,
            headers: { Location: 'https://upload.googleapis.com/resumable/byok-1' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: 'yt_byok_123' }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ items: [{ id: 'yt_byok_123', status: { uploadStatus: 'processed' } }] }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              items: [{ id: 'yt_byok_123', statistics: { viewCount: '42', likeCount: '7', commentCount: '2' } }],
            }),
            { status: 200 },
          ),
        );

      const publisher = new YouTubePublisher('byok_tok', { userId: 'user-huuthong', tenantId: 'org-1' });
      const id = await publisher.upload('https://cdn.example.com/v.mp4', {
        caption: 'byok upload',
        hashtags: ['#yt'],
      });
      expect(id).toBe('yt_byok_123');

      expect(await publisher.pollStatus('yt_byok_123')).toBe('live');
      expect(await publisher.getMetrics('yt_byok_123')).toEqual({ views: 42, likes: 7, comments: 2 });

      expect(resolveYouTubeOAuthCredentialsForUser).toHaveBeenCalledTimes(1);
      expect(resolveYouTubeOAuthCredentialsForUser).toHaveBeenCalledWith('user-huuthong', 'org-1');
      fetchSpy.mockRestore();
    });

    it('wires ownerContext from buildPublisher and resolves meta.ownerUserId fallback', async () => {
      vi.mocked(resolveYouTubeOAuthCredentialsForUser).mockResolvedValue({
        clientId: 'byok-client-id',
        clientSecret: 'byok-client-secret',
      });

      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ items: [{ id: 'yt_factory_1', status: { uploadStatus: 'processed' } }] }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(Buffer.from('videobytes'), {
            status: 200,
            headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(null, {
            status: 200,
            headers: { Location: 'https://upload.googleapis.com/resumable/meta-1' },
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: 'yt_meta_1' }), { status: 200 }),
        );

      const factoryPublisher = buildPublisher(
        {
          provider: 'youtube',
          external_account_id: 'UC_test_1',
          user_id: 'user-huuthong',
          tenant_id: 'org-1',
        },
        'byok_tok',
      );
      expect(await factoryPublisher.pollStatus('yt_factory_1')).toBe('live');
      expect(resolveYouTubeOAuthCredentialsForUser).toHaveBeenCalledWith('user-huuthong', 'org-1');

      const metaOnlyPublisher = new YouTubePublisher('byok_tok');
      const id = await metaOnlyPublisher.upload('https://cdn.example.com/v.mp4', {
        caption: 'meta fallback',
        hashtags: ['#yt'],
        ownerUserId: 'user-meta',
        ownerOrgId: 'org-meta',
      } as Parameters<typeof metaOnlyPublisher.upload>[1]);
      expect(id).toBe('yt_meta_1');
      expect(resolveYouTubeOAuthCredentialsForUser).toHaveBeenCalledWith('user-meta', 'org-meta');
      fetchSpy.mockRestore();
    });

    it('throws NonRetriableError when BYOK lookup returns null and platform env vars are unset', async () => {
      vi.mocked(resolveYouTubeOAuthCredentialsForUser).mockResolvedValue(null);

      const publisher = new YouTubePublisher('byok_tok', { userId: 'user-no-byok', tenantId: 'org-1' });
      await expect(
        publisher.upload('https://cdn.example.com/v.mp4', {
          caption: 'no byok',
          hashtags: ['#yt'],
        }),
      ).rejects.toThrow(NonRetriableError);
      await expect(publisher.pollStatus('yt_none')).rejects.toThrow(/PROVIDER_NOT_CONFIGURED/);
      await expect(publisher.getMetrics('yt_none')).rejects.toThrow(/PROVIDER_NOT_CONFIGURED/);
      expect(resolveYouTubeOAuthCredentialsForUser).toHaveBeenCalledWith('user-no-byok', 'org-1');
    });
  });

  describe('real mode', () => {
    beforeEach(() => {
      process.env.YOUTUBE_CLIENT_ID = 'yt_client_id';
    });

    it('enables YouTube when only GOOGLE_CLIENT_ID is configured', async () => {
      delete process.env.YOUTUBE_CLIENT_ID;
      process.env.GOOGLE_CLIENT_ID = 'google_client_id_only';

      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: 'yt_g1', status: { uploadStatus: 'processed' } }] }), { status: 200 }),
      );

      const publisher = new YouTubePublisher('tok');
      expect(await publisher.pollStatus('yt_g1')).toBe('live');
      fetchSpy.mockRestore();
    });

    it('sends Authorization header on upload init and streams external HTTPS video', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');

      fetchSpy.mockResolvedValueOnce(
        new Response(Buffer.from('videobytes'), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10' },
        }),
      );
      fetchSpy.mockResolvedValueOnce(
        new Response(null, {
          status: 200,
          headers: { Location: 'https://upload.googleapis.com/resumable/123' },
        }),
      );
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'yt_abc123' }), { status: 200 }),
      );

      const publisher = new YouTubePublisher('yt_access_token');
      const id = await publisher.upload('https://cdn.example.com/v.mp4', {
        caption: 'my video',
        hashtags: ['#ai'],
        title: 'Test Shorts',
      });

      expect(id).toBe('yt_abc123');
      expect((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.redirect).toBe('manual');

      const initCall = fetchSpy.mock.calls[1];
      expect((initCall[1] as RequestInit)?.headers).toMatchObject({
        Authorization: 'Bearer yt_access_token',
      });

      fetchSpy.mockRestore();
    });

    it('blocks SSRF private IP URLs before fetching', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const publisher = new YouTubePublisher('yt_access_token');

      await expect(
        publisher.upload('https://127.0.0.1/secret.mp4', {
          caption: 'ssrf',
          hashtags: ['#ai'],
        }),
      ).rejects.toThrow(/SSRF_BLOCKED/);

      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('pollStatus returns processing for in-progress upload', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: 'yt_1', status: { uploadStatus: 'uploading' } }] }), { status: 200 }),
      );

      const publisher = new YouTubePublisher('tok');
      const s = await publisher.pollStatus('yt_1');
      expect(s).toBe('processing');
      fetchSpy.mockRestore();
    });

    it('pollStatus returns live for processed video', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: 'yt_1', status: { uploadStatus: 'processed' } }] }), { status: 200 }),
      );

      const publisher = new YouTubePublisher('tok');
      const s = await publisher.pollStatus('yt_1');
      expect(s).toBe('live');
      fetchSpy.mockRestore();
    });

    it('pollStatus returns live for processed public video', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 'yt_pub', status: { uploadStatus: 'processed', privacyStatus: 'public' } }],
          }),
          { status: 200 },
        ),
      );

      const publisher = new YouTubePublisher('tok');
      expect(await publisher.pollStatus('yt_pub')).toBe('live');
      expect(logger.warn).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('pollStatus returns live_private and logs a warning for processed private video', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 'yt_priv', status: { uploadStatus: 'processed', privacyStatus: 'private' } }],
          }),
          { status: 200 },
        ),
      );

      const publisher = new YouTubePublisher('tok');
      expect(await publisher.pollStatus('yt_priv')).toBe('live_private');
      expect(logger.warn).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ externalPostId: 'yt_priv' }),
      );
      fetchSpy.mockRestore();
    });

    it('streams multi-chunk R2 video (>8 MiB) handling 308 Resume Incomplete and rejecting 308 with Location', async () => {
      const hash = 'b'.repeat(64);
      const r2Uri = `r2://private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
      const totalSize = 8 * 1024 * 1024 + 4;
      const r2 = {
        head: vi.fn(async () => ({
          size: totalSize,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: hash },
        })),
        get: vi.fn(async (_key: string, opts?: { range?: { offset: number; length: number } }) => {
          const slice = new Uint8Array(Math.min(opts?.range?.length ?? 4, 4));
          return {
            size: totalSize,
            httpMetadata: { contentType: 'video/mp4' },
            customMetadata: { sha256Hex: hash },
            body: new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(slice);
                controller.close();
              },
            }),
          };
        }),
      };
      (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

      try {
        const fetchSpy = vi.spyOn(globalThis, 'fetch');
        fetchSpy
          .mockResolvedValueOnce(
            new Response(null, {
              status: 200,
              headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=multi1' },
            }),
          )
          .mockResolvedValueOnce(new Response(null, { status: 308, headers: { Range: 'bytes=0-8388607' } }))
          .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'yt_multi_1' }), { status: 200 }));

        const publisher = new YouTubePublisher('yt_access_token');
        const id = await publisher.upload(r2Uri, {
          caption: 'multi-chunk',
          hashtags: ['#yt'],
          ownerUserId: 'user-1',
          ownerOrgId: 'org-1',
        } as Parameters<typeof publisher.upload>[1]);

        expect(id).toBe('yt_multi_1');
        expect(fetchSpy).toHaveBeenCalledTimes(3);
        for (const call of fetchSpy.mock.calls) {
          expect((call[1] as RequestInit)?.redirect).toBe('manual');
        }

        // 308 with Location header must be rejected as an HTTP redirect
        fetchSpy.mockReset();
        fetchSpy
          .mockResolvedValueOnce(
            new Response(null, {
              status: 200,
              headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=multi2' },
            }),
          )
          .mockResolvedValueOnce(
            new Response(null, { status: 308, headers: { Location: 'https://evil.example.test/redirect' } }),
          );

        await expect(
          publisher.upload(r2Uri, {
            caption: 'multi-chunk-redirect',
            hashtags: ['#yt'],
            ownerUserId: 'user-1',
            ownerOrgId: 'org-1',
          } as Parameters<typeof publisher.upload>[1]),
        ).rejects.toThrow('HTTP redirect rejected: 308');

        fetchSpy.mockRestore();
      } finally {
        delete (globalThis as Record<string, unknown>).__env__;
      }
    });
  });
});
