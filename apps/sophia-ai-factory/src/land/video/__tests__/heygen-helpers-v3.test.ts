import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHeyGenVideo } from '../heygen-helpers';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('land/video/heygen-helpers (v3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('heygen');
  });

  it('submits v3 /v3/videos payload and returns videoId', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { video_id: 'v3_job_1' } }), { status: 200 }),
    );

    const result = await createHeyGenVideo({
      apiKey: 'hg-v3-key',
      script: 'Short affiliate pitch',
      title: 'Test v3',
    });

    expect(result.videoId).toBe('v3_job_1');
    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe('https://api.heygen.com/v3/videos');
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.type).toBe('avatar');
    expect(body.resolution).toBe('1080p');
    expect(body.aspect_ratio).toBe('16:9');
  });
});
