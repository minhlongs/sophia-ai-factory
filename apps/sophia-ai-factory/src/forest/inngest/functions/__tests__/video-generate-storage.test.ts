import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  downloadToBuffer,
  streamToR2WithBucketGetter,
} from '../video-generate-storage';

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn().mockReturnValue(true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

describe('video-generate-storage (fetchRejectRedirects)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('streams media to R2 using redirect: manual and rejects 3xx redirects', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(bytes, { status: 200, headers: { 'content-type': 'video/mp4' } }),
      );

    await streamToR2WithBucketGetter(
      async () => ({ bucket: { put } }),
      'https://cdn.example.com/clip.mp4',
      'videos/clip.mp4',
      'video/mp4',
    );

    expect(put).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://cdn.example.com/clip.mp4',
      expect.objectContaining({ redirect: 'manual' }),
    );

    fetchSpy.mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: 'https://evil.example.com/x.mp4' } }),
    );
    await expect(
      streamToR2WithBucketGetter(
        async () => ({ bucket: { put } }),
        'https://cdn.example.com/redir.mp4',
        'videos/redir.mp4',
        'video/mp4',
      ),
    ).rejects.toThrow(/HTTP redirect rejected: 302/);
  });

  it('downloads buffer using redirect: manual and rejects 3xx redirects', async () => {
    const bytes = new Uint8Array([5, 6, 7, 8]);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(bytes, { status: 200 }));

    const buf = await downloadToBuffer('https://cdn.example.com/buf.mp4');
    expect(buf.byteLength).toBe(4);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://cdn.example.com/buf.mp4',
      expect.objectContaining({ redirect: 'manual' }),
    );

    fetchSpy.mockResolvedValueOnce(
      new Response(null, { status: 301, headers: { location: 'https://evil.example.com/y.mp4' } }),
    );
    await expect(downloadToBuffer('https://cdn.example.com/redir2.mp4')).rejects.toThrow(
      /HTTP redirect rejected: 301/,
    );
  });
});
