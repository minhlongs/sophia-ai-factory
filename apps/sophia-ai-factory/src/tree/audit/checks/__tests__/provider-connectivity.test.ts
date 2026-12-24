import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runProviderChecks } from '../provider-connectivity';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import type { AuditEnv } from '@/tree/audit/zero-gap-types';

describe('runProviderChecks', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCircuitBreaker('heygen');
    resetCircuitBreaker('nowpayments');
  });

  it('probes HeyGen v3 voices endpoint when HEYGEN_API_KEY is configured', async () => {
    const calledUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      calledUrls.push(String(input));
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    const results = await runProviderChecks({ HEYGEN_API_KEY: 'hg-audit-key' } as AuditEnv);

    expect(results).toHaveLength(1);
    expect(calledUrls).toContain('https://api.heygen.com/v3/voices?limit=1');
    expect(calledUrls.some((u) => u.includes('/v2/voices'))).toBe(false);
  });
});
