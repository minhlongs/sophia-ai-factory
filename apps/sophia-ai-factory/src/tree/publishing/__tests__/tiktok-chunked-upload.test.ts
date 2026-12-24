import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { R2Bucket } from '@cloudflare/workers-types';
import {
  TIKTOK_API_BASE,
  TIKTOK_INBOX_DRAFT_GUIDANCE,
  resolveTikTokPublishMode,
  uploadVideoChunkedToTikTok,
} from '../tiktok-chunked-upload';

describe('tiktok-chunked-upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as Record<string, unknown>).__env__;
  });

  describe('resolveTikTokPublishMode', () => {
    it('returns explicit mode when provided', () => {
      expect(resolveTikTokPublishMode('inbox_draft', ['video.publish'])).toBe('inbox_draft');
      expect(resolveTikTokPublishMode('direct', ['video.upload'])).toBe('direct');
    });

    it('auto-selects inbox_draft when token only has video.upload scope', () => {
      expect(resolveTikTokPublishMode(undefined, ['user.info.basic', 'video.upload'])).toBe('inbox_draft');
    });

    it('defaults to direct when video.publish is present or scopes omitted', () => {
      expect(resolveTikTokPublishMode(undefined, ['user.info.basic', 'video.upload', 'video.publish'])).toBe('direct');
      expect(resolveTikTokPublishMode(undefined, undefined)).toBe('direct');
    });
  });

  it('uploads via inbox_draft endpoint without post_info and returns userGuidance', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: 'inbox-pub-1', upload_url: 'https://open-upload.tiktokapis.com/upload' },
            error: { code: 'ok' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadVideoChunkedToTikTok({
      accessToken: 'tt-token',
      videoUrl: 'https://cdn.example/video.mp4',
      publishMode: 'inbox_draft',
    });

    expect(result).toEqual({
      publishId: 'inbox-pub-1',
      totalBytes: 4,
      totalChunks: 1,
      publishMode: 'inbox_draft',
      userGuidance: TIKTOK_INBOX_DRAFT_GUIDANCE,
    });

    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${TIKTOK_API_BASE}/post/publish/inbox/video/init/`);
    const initBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(initBody).toEqual({
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: 4,
        chunk_size: 4,
        total_chunk_count: 1,
      },
    });
    expect(initBody.post_info).toBeUndefined();
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).redirect).toBe('manual');
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).redirect).toBe('manual');
  });

  it('auto-selects inbox_draft for R2 private media when grantedScopes only has video.upload', async () => {
    const hash = 'b'.repeat(64);
    const objectKey = `private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
    const bytes = new Uint8Array([9, 8, 7]);
    const r2 = {
      head: vi.fn(async () => ({
        size: bytes.byteLength,
        httpMetadata: { contentType: 'video/mp4' },
        customMetadata: { sha256Hex: hash },
      })),
      get: vi.fn(async () => ({
        size: bytes.byteLength,
        httpMetadata: { contentType: 'video/mp4' },
        customMetadata: { sha256Hex: hash },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes);
            controller.close();
          },
        }),
      })),
    } as unknown as R2Bucket;

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: 'r2-inbox-1', upload_url: 'https://open-upload.tiktokapis.com/r2' },
            error: { code: 'ok' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadVideoChunkedToTikTok({
      accessToken: 'tt-token',
      videoUrl: `r2://${objectKey}`,
      ownerUserId: 'user-1',
      ownerOrgId: 'org-1',
      r2,
      grantedScopes: ['user.info.basic', 'video.upload'],
    });

    expect(result.publishMode).toBe('inbox_draft');
    expect(result.publishId).toBe('r2-inbox-1');
    expect(result.userGuidance).toBe(TIKTOK_INBOX_DRAFT_GUIDANCE);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${TIKTOK_API_BASE}/post/publish/inbox/video/init/`);
  });

  it('throws when direct mode omits postInfo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2]), { status: 200, headers: { 'Content-Length': '2' } }),
      ),
    );

    await expect(
      uploadVideoChunkedToTikTok({
        accessToken: 'tt-token',
        videoUrl: 'https://cdn.example/video.mp4',
        publishMode: 'direct',
      }),
    ).rejects.toThrow('TikTok direct upload requires postInfo');
  });

  it('rejects 3xx redirect responses from TikTok init endpoint', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2]), { status: 200, headers: { 'Content-Length': '2' } }),
      )
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://evil.example/redirect' } }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadVideoChunkedToTikTok({
        accessToken: 'tt-token',
        videoUrl: 'https://cdn.example/video.mp4',
        publishMode: 'inbox_draft',
      }),
    ).rejects.toThrow(/HTTP redirect rejected: 302/);
  });

  it('throws on TikTok API error code in init response', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2]), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 'scope_not_authorized', message: 'Missing video.upload' } }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadVideoChunkedToTikTok({
        accessToken: 'tt-token',
        videoUrl: 'https://cdn.example/video.mp4',
        publishMode: 'inbox_draft',
      }),
    ).rejects.toThrow(/scope_not_authorized/);
  });

  it('defaults post_info.is_aigc to true in direct FILE_UPLOAD mode when omitted', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: 'direct-pub-aigc-default', upload_url: 'https://open-upload.tiktokapis.com/upload' },
            error: { code: 'ok' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadVideoChunkedToTikTok({
      accessToken: 'tt-token',
      videoUrl: 'https://cdn.example/video.mp4',
      publishMode: 'direct',
      postInfo: {
        title: '30s AI voice demo #ad',
        privacy_level: 'PUBLIC_TO_EVERYONE',
      },
    });

    expect(result.publishId).toBe('direct-pub-aigc-default');
    const initBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(initBody.post_info.is_aigc).toBe(true);
  });

  it('honors explicit post_info.is_aigc: false in direct FILE_UPLOAD mode', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: 'direct-pub-aigc-false', upload_url: 'https://open-upload.tiktokapis.com/upload' },
            error: { code: 'ok' },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadVideoChunkedToTikTok({
      accessToken: 'tt-token',
      videoUrl: 'https://cdn.example/video.mp4',
      publishMode: 'direct',
      postInfo: {
        title: 'Live camera review #ad',
        privacy_level: 'PUBLIC_TO_EVERYONE',
        is_aigc: false,
      },
    });

    expect(result.publishId).toBe('direct-pub-aigc-false');
    const initBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(initBody.post_info.is_aigc).toBe(false);
  });
});
