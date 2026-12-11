import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Buffer } from 'node:buffer';
import { NonRetriableError } from 'inngest';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { YouTubePublisher } from '@/land/video/publishing/providers/youtube-publisher';

describe('YouTubePublisher', () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
      expect((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.redirect).toBe('error');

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
  });
});
