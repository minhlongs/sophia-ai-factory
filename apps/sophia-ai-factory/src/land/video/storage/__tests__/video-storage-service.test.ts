import { describe, it, expect, vi, beforeEach } from 'vitest';
import { streamUrlToR2 } from '../video-storage-service';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

vi.mock('../r2-binding', () => ({
  getVideoBucket: vi.fn(),
}));

import { getVideoBucket } from '../r2-binding';

describe('streamUrlToR2 (Cloudflare Workers redirect:manual)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('r2');
  });

  it('streams media with redirect: manual and rejects 3xx responses', async () => {
    const putMock = vi.fn().mockResolvedValue({ size: 128 });
    vi.mocked(getVideoBucket).mockResolvedValue({
      bucket: { put: putMock } as unknown as R2Bucket,
      publicBaseUrl: 'https://cdn.example.com',
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response('mp4-bytes', {
          status: 200,
          headers: { 'content-length': '9' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 302 }));

    const ok = await streamUrlToR2({
      url: 'https://files2.heygen.ai/video.mp4',
      r2Key: 'videos/u1/v1.mp4',
    });
    expect(ok.uploaded).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://files2.heygen.ai/video.mp4',
      expect.objectContaining({ redirect: 'manual' }),
    );

    await expect(
      streamUrlToR2({
        url: 'https://files2.heygen.ai/redirect.mp4',
        r2Key: 'videos/u1/v2.mp4',
      }),
    ).rejects.toThrow('HTTP 302');
  });
});
