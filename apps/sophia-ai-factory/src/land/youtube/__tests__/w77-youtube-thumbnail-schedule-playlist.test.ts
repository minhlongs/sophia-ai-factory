/**
 * Unit tests for Official YouTube Data API v3 custom thumbnail (thumbnails.set),
 * scheduled publishAt, privacyStatus, and playlistItems.insert support.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const breakerSpies = vi.hoisted(() => ({
  shouldAllowRequest: vi.fn(() => true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: breakerSpies.shouldAllowRequest,
  recordSuccess: breakerSpies.recordSuccess,
  recordFailure: breakerSpies.recordFailure,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { uploadVideo, uploadVideoWithDetails } from '../oauth/video-uploader';
import {
  YOUTUBE_PLAYLIST_ITEMS_URL,
  YOUTUBE_THUMBNAILS_UPLOAD_URL,
} from '../oauth/types';

const mockFetch = vi.fn();

function makeResponse(opts: {
  ok?: boolean;
  status?: number;
  headers?: Record<string, string>;
  blob?: Blob;
  json?: unknown;
  text?: string;
}) {
  return {
    ok: opts.ok ?? true,
    status: opts.status ?? 200,
    headers: new Headers(opts.headers ?? {}),
    blob: () => Promise.resolve(opts.blob ?? new Blob()),
    json: () => Promise.resolve(opts.json ?? {}),
    text: () => Promise.resolve(opts.text ?? ''),
  };
}

function queueMainVideoUpload(videoId = 'yt_w77_001'): void {
  mockFetch
    .mockResolvedValueOnce(
      makeResponse({
        headers: { 'content-type': 'video/mp4' },
        blob: new Blob(['video-bytes'], { type: 'video/mp4' }),
      }),
    )
    .mockResolvedValueOnce(
      makeResponse({
        headers: { Location: 'https://upload.googleapis.com/resumable/session-1' },
      }),
    )
    .mockResolvedValueOnce(
      makeResponse({
        json: { id: videoId },
      }),
    );
}

describe('YouTube OAuth uploadVideoWithDetails (thumbnails.set + publishAt + playlistId)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    breakerSpies.shouldAllowRequest.mockReturnValue(true);
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('applies scheduled publishAt, strips angle brackets, uploads custom thumbnail, and binds playlist', async () => {
    const futureIso = new Date(Date.now() + 3_600_000).toISOString();
    queueMainVideoUpload('yt_sched_1');
    mockFetch
      .mockResolvedValueOnce(
        makeResponse({
          headers: { 'content-type': 'image/png' },
          blob: new Blob([new Uint8Array(1024)], { type: 'image/png' }),
        }),
      )
      .mockResolvedValueOnce(makeResponse({ status: 200, json: { items: [{ default: {} }] } }))
      .mockResolvedValueOnce(makeResponse({ status: 200, json: { id: 'pli_1' } }));

    const longTitleWithBrackets = `<Breaking> ${'A'.repeat(110)} <Promo>`;
    const result = await uploadVideoWithDetails({
      accessToken: 'tok_abc',
      videoUrl: 'https://cdn.example.com/long-01.mp4',
      title: longTitleWithBrackets,
      description: 'Compare <Plan A> vs <Plan B>',
      tags: ['saas', 'review'],
      privacyStatus: 'public',
      publishAtIso: futureIso,
      thumbnailUrl: 'https://r2.example.com/long-01-youtube-thumbnail.png',
      playlistId: 'PL_series_01',
    });

    expect(result.videoId).toBe('yt_sched_1');
    expect(result.watchUrl).toBe('https://www.youtube.com/watch?v=yt_sched_1');
    expect(result.effectivePrivacyStatus).toBe('private');
    expect(result.publishAtIso).toBe(futureIso);
    expect(result.thumbnailApplied).toBe(true);
    expect(result.playlistAdded).toBe(true);
    expect(result.warnings).toEqual([]);

    const initBody = JSON.parse(mockFetch.mock.calls[1]![1].body as string);
    expect(initBody.snippet.title.length).toBeLessThanOrEqual(100);
    expect(initBody.snippet.title).not.toContain('<');
    expect(initBody.snippet.title).not.toContain('>');
    expect(initBody.snippet.description).toBe('Compare Plan A vs Plan B');
    expect(initBody.status).toEqual({
      privacyStatus: 'private',
      containsSyntheticMedia: true,
      publishAt: futureIso,
    });

    expect(mockFetch.mock.calls[4]![0]).toBe(
      `${YOUTUBE_THUMBNAILS_UPLOAD_URL}?videoId=yt_sched_1`,
    );
    expect(mockFetch.mock.calls[4]![1].headers['Content-Type']).toBe('image/png');
    expect(mockFetch.mock.calls[5]![0]).toBe(`${YOUTUBE_PLAYLIST_ITEMS_URL}?part=snippet`);
    expect(JSON.parse(mockFetch.mock.calls[5]![1].body as string)).toEqual({
      snippet: {
        playlistId: 'PL_series_01',
        resourceId: { kind: 'youtube#video', videoId: 'yt_sched_1' },
      },
    });
    expect(breakerSpies.recordSuccess).toHaveBeenCalledWith('youtube');
    expect(breakerSpies.recordFailure).not.toHaveBeenCalled();
  });

  it('keeps video upload successful when thumbnails.set returns 403 (unverified phone) or playlistItems.insert fails', async () => {
    queueMainVideoUpload('yt_abc123');
    mockFetch
      .mockResolvedValueOnce(
        makeResponse({
          headers: { 'content-type': 'image/jpeg' },
          blob: new Blob([new Uint8Array(512)], { type: 'image/jpeg' }),
        }),
      )
      .mockResolvedValueOnce(
        makeResponse({
          ok: false,
          status: 403,
          text: 'The authenticated user does not have permissions to upload custom thumbnails',
        }),
      )
      .mockResolvedValueOnce(
        makeResponse({
          ok: false,
          status: 404,
          text: 'Playlist not found',
        }),
      );

    const result = await uploadVideoWithDetails({
      accessToken: 'tok_abc',
      videoUrl: 'https://cdn.example.com/long-01.mp4',
      title: 'Unverified Channel Video',
      description: 'Demo',
      tags: ['demo'],
      thumbnailUrl: 'https://r2.example.com/thumb.jpg',
      playlistId: 'PL_missing',
    });

    expect(result.videoId).toBe('yt_abc123');
    expect(result.watchUrl).toBe('https://www.youtube.com/watch?v=yt_abc123');
    expect(result.thumbnailApplied).toBe(false);
    expect(result.playlistAdded).toBe(false);
    expect(result.warnings.length).toBe(2);
    expect(result.warnings[0]).toContain('YouTube thumbnails.set HTTP 403');
    expect(result.warnings[1]).toContain('YouTube playlistItems.insert HTTP 404');
    expect(breakerSpies.recordSuccess).toHaveBeenCalledWith('youtube');
    expect(breakerSpies.recordFailure).not.toHaveBeenCalled();
  });

  it('blocks SSRF / non-HTTPS / oversized thumbnails non-fatally without calling thumbnails.set', async () => {
    const blockedUrls = [
      'http://r2.example.com/thumb.png',
      'https://127.0.0.1/thumb.png',
      'https://169.254.169.254/latest/meta-data',
      'https://[::ffff:127.0.0.1]/thumb.png',
      'https://user:pass@r2.example.com/thumb.png',
    ];

    for (const badUrl of blockedUrls) {
      mockFetch.mockReset();
      queueMainVideoUpload('yt_ssrf_safe');
      const res = await uploadVideoWithDetails({
        accessToken: 'tok_abc',
        videoUrl: 'https://cdn.example.com/v.mp4',
        title: 'Safe Upload',
        description: 'Desc',
        tags: [],
        thumbnailUrl: badUrl,
      });
      expect(res.videoId).toBe('yt_ssrf_safe');
      expect(res.thumbnailApplied).toBe(false);
      expect(res.warnings.length).toBe(1);
      // Only the 3 main upload calls ran; blocked thumbnail URL was never fetched.
      expect(mockFetch).toHaveBeenCalledTimes(3);
    }

    // Oversized (> 2 MB) thumbnail is rejected non-fatally before thumbnails.set
    mockFetch.mockReset();
    queueMainVideoUpload('yt_over_2mb');
    mockFetch.mockResolvedValueOnce(
      makeResponse({
        headers: { 'content-type': 'image/png' },
        blob: new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/png' }),
      }),
    );
    const overRes = await uploadVideoWithDetails({
      accessToken: 'tok_abc',
      videoUrl: 'https://cdn.example.com/v.mp4',
      title: 'Over 2MB Thumb',
      description: 'Desc',
      tags: [],
      thumbnailUrl: 'https://r2.example.com/huge.png',
    });
    expect(overRes.videoId).toBe('yt_over_2mb');
    expect(overRes.thumbnailApplied).toBe(false);
    expect(overRes.warnings[0]).toMatch(/2097152|FILE_TOO_LARGE|bytes/i);
    expect(mockFetch).toHaveBeenCalledTimes(4);

    // HTTP 302 redirect on thumbnail fetch is rejected non-fatally (SSRF redirect guard)
    mockFetch.mockReset();
    queueMainVideoUpload('yt_redirect_safe');
    mockFetch.mockResolvedValueOnce(
      makeResponse({
        ok: false,
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      }),
    );
    const redirectRes = await uploadVideoWithDetails({
      accessToken: 'tok_abc',
      videoUrl: 'https://cdn.example.com/v.mp4',
      title: 'Redirect Thumb',
      description: 'Desc',
      tags: [],
      thumbnailUrl: 'https://r2.example.com/redirect.png',
    });
    expect(redirectRes.videoId).toBe('yt_redirect_safe');
    expect(redirectRes.thumbnailApplied).toBe(false);
    expect(redirectRes.warnings[0]).toContain('HTTP redirect rejected: 302');
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it('rejects past or invalid publishAtIso before touching circuit breaker or network', async () => {
    await expect(
      uploadVideoWithDetails({
        accessToken: 'tok_abc',
        videoUrl: 'https://cdn.example.com/v.mp4',
        title: 'Past Schedule',
        description: 'Desc',
        tags: [],
        publishAtIso: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).rejects.toThrow(/publishAtIso/i);

    expect(breakerSpies.shouldAllowRequest).not.toHaveBeenCalled();
    expect(breakerSpies.recordFailure).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('preserves uploadVideo(params) backward-compatible watchUrl return value', async () => {
    queueMainVideoUpload('yt_compat_1');
    const url = await uploadVideo({
      accessToken: 'tok_abc',
      videoUrl: 'https://cdn.example.com/v.mp4',
      title: 'Compat Test',
      description: 'Desc',
      tags: ['yt'],
      privacyStatus: 'unlisted',
    });
    expect(url).toBe('https://www.youtube.com/watch?v=yt_compat_1');
    const initBody = JSON.parse(mockFetch.mock.calls[1]![1].body as string);
    expect(initBody.status.privacyStatus).toBe('unlisted');
  });
});
