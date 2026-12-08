import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockVerifyCronAuth = vi.fn();
const mockGetDb = vi.fn();
const mockGetStaleDlqEntries = vi.fn();
const mockResolveDlqEntry = vi.fn();
const mockProcessNowPaymentsIpn = vi.fn();

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: (...args: unknown[]) => mockVerifyCronAuth(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/land/billing/nowpayments-ipn-db', () => ({
  getDb: () => mockGetDb(),
}));

vi.mock('@/land/billing/nowpayments-ipn-dead-letter', () => ({
  getStaleDlqEntries: (...args: unknown[]) => mockGetStaleDlqEntries(...args),
  resolveDlqEntry: (...args: unknown[]) => mockResolveDlqEntry(...args),
}));

vi.mock('@/land/billing/nowpayments-ipn-handlers', () => ({
  processNowPaymentsIpn: (...args: unknown[]) => mockProcessNowPaymentsIpn(...args),
}));

import { GET, POST } from '../route';

function makeRequest(method: 'GET' | 'POST' = 'POST'): NextRequest {
  return new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/dlq-retry', {
    method,
  });
}

describe('/api/cron/dlq-retry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyCronAuth.mockReturnValue(null);
    mockGetDb.mockReturnValue({});
  });

  it('returns auth error when verifyCronAuth fails', async () => {
    mockVerifyCronAuth.mockReturnValue(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }));
    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(401);
  });

  it('returns zero counts when no stale entries exist', async () => {
    mockGetStaleDlqEntries.mockResolvedValue([]);
    const res = await POST(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, retried: 0, skipped: 0, dead: 0 });
  });

  it('handles exhausted, retried, failed, and thrown entries in a batch', async () => {
    mockGetStaleDlqEntries.mockResolvedValue([
      { event_id: 'ev-dead-ok', retry_count: 3, payload: '{}' },
      { event_id: 'ev-dead-err', retry_count: 4, payload: '{}' },
      { event_id: 'ev-ok', retry_count: 1, payload: JSON.stringify({ payment_id: '1' }) },
      { event_id: 'ev-fail', retry_count: 1, payload: { payment_id: '2' } },
      { event_id: 'ev-throw', retry_count: 2, payload: '{not-json' },
    ]);
    mockResolveDlqEntry
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('D1 write failed'));
    mockProcessNowPaymentsIpn
      .mockResolvedValueOnce({ success: true, message: 'ok' })
      .mockResolvedValueOnce({ success: false, message: 'invalid' });

    const res = await POST(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      retried: 1,
      skipped: 2,
      dead: 1,
      total: 5,
    });
  });

  it('returns 500 when fetching stale entries throws', async () => {
    mockGetStaleDlqEntries.mockRejectedValue(new Error('DB down'));
    const res = await POST(makeRequest());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, reason: 'DLQ retry cron error' });
  });
});
