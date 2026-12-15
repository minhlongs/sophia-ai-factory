/**
 * Tree YouTube upload helper — labelled-fixture tests
 *
 * Proves the tree-layer uploader sends `status.containsSyntheticMedia` on the
 * resumable upload init call and blocks an upload whose provenance review left
 * claims unresolved, matching the forest and land uploaders.
 *
 * @module tree/publishing/__tests__/youtube-upload-helper
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn(() => true),
  recordFailure: vi.fn(),
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn() },
}));

import { uploadYoutubeVideo } from '../youtube-upload-helper';
import * as circuitBreaker from '@/seed/security/circuit-breaker';

const initResponse = () =>
  new Response(null, {
    status: 200,
    headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=test/session-tree' },
  });

const videoResponse = () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });

const uploadResponse = () =>
  new Response(JSON.stringify({ id: 'yt_tree_77' }), { status: 200 });

const initBody = (fetchMock: ReturnType<typeof vi.fn>) => {
  const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
  return JSON.parse(String(init.body)) as {
    status: { containsSyntheticMedia?: boolean; privacyStatus?: string };
  };
};

describe('uploadYoutubeVideo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends containsSyntheticMedia true by default', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(initResponse())
      .mockResolvedValueOnce(videoResponse())
      .mockResolvedValueOnce(uploadResponse());
    vi.stubGlobal('fetch', fetchMock);

    await uploadYoutubeVideo('token_tree', {
      videoUrl: 'https://cdn.example.test/v.mp4',
      title: 'Sophia generated clip',
      description: 'Desc',
    });

    expect(initBody(fetchMock).status.containsSyntheticMedia).toBe(true);
    for (const call of fetchMock.mock.calls) {
      expect((call[1] as RequestInit)?.redirect).toBe('manual');
    }
  });

  it('rejects HTTP 3xx redirect responses during upload init', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { Location: 'https://evil.example.test/' } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadYoutubeVideo('token_tree', {
        videoUrl: 'https://cdn.example.test/v.mp4',
        title: 'Redirect clip',
        description: 'Desc',
      }),
    ).rejects.toThrow('HTTP redirect rejected: 302');
  });

  it('blocks the upload before calling YouTube when provenance leaves claims unresolved', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadYoutubeVideo('token_tree', {
        videoUrl: 'https://cdn.example.test/v.mp4',
        title: 'Unverified claim clip',
        description: 'Desc',
        provenance: {
          claims: [
            {
              id: 'c_1',
              text: 'Guaranteed 50% yield',
              status: 'pending',
              riskLevel: 'high',
            },
          ],
        },
      }),
    ).rejects.toThrow(/PROVENANCE_BLOCKED/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(circuitBreaker.shouldAllowRequest).not.toHaveBeenCalled();
    expect(circuitBreaker.recordFailure).not.toHaveBeenCalled();
  });

  it('uploads multi-chunk R2 video (>8 MiB) allowing 308 without Location and rejecting 308 with Location', async () => {
    const hash = 'd'.repeat(64);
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
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(initResponse())
        .mockResolvedValueOnce(new Response(null, { status: 308, headers: { Range: 'bytes=0-8388607' } }))
        .mockResolvedValueOnce(uploadResponse());
      vi.stubGlobal('fetch', fetchMock);

      const res = await uploadYoutubeVideo('token_tree', {
        videoUrl: r2Uri,
        title: 'Multi-chunk tree clip',
        description: 'Desc',
        ownerUserId: 'user-1',
        ownerOrgId: 'org-1',
      } as Parameters<typeof uploadYoutubeVideo>[1]);

      expect(res.platformVideoId).toBe('yt_tree_77');
      expect(fetchMock).toHaveBeenCalledTimes(3);
      for (const call of fetchMock.mock.calls) {
        expect((call[1] as RequestInit)?.redirect).toBe('manual');
      }

      const redirectMock = vi
        .fn()
        .mockResolvedValueOnce(initResponse())
        .mockResolvedValueOnce(
          new Response(null, { status: 308, headers: { Location: 'https://evil.example.test/r' } }),
        );
      vi.stubGlobal('fetch', redirectMock);

      await expect(
        uploadYoutubeVideo('token_tree', {
          videoUrl: r2Uri,
          title: 'Multi-chunk tree redirect',
          description: 'Desc',
          ownerUserId: 'user-1',
          ownerOrgId: 'org-1',
        } as Parameters<typeof uploadYoutubeVideo>[1]),
      ).rejects.toThrow('HTTP redirect rejected: 308');
    } finally {
      delete (globalThis as Record<string, unknown>).__env__;
    }
  });
});
