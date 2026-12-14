import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isHeyGenHealthy } from '../heygen-health-check';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';

describe('isHeyGenHealthy', () => {
  const prevKey = process.env.HEYGEN_API_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('heygen-health');
    process.env.HEYGEN_API_KEY = 'hg-test-key';
  });

  afterEach(() => {
    if (prevKey === undefined) delete process.env.HEYGEN_API_KEY;
    else process.env.HEYGEN_API_KEY = prevKey;
  });

  it('probes HeyGen v3 voices endpoint and returns true on HTTP 200', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );
    const healthy = await isHeyGenHealthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.heygen.com/v3/voices?limit=1',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(healthy).toBe(true);
  });
});
