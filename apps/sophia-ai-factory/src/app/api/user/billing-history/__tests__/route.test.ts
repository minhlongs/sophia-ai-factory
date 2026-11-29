import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetCurrentUserFromHeaders = vi.fn();
const mockCheckLimit = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: (...args: unknown[]) => mockGetCurrentUserFromHeaders(...args),
}));

vi.mock('@/forest/middleware/rate-limiter', () => ({
  globalRateLimiter: {
    checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
  },
  createRateLimitResponse: vi.fn(() => new Response('Rate limited', { status: 429 })),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));

import { GET } from '../route';

function makeQueryChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    gte: vi.fn(() => chain),
    order: vi.fn(() => chain),
    then: (resolve: (val: unknown) => void) => resolve(result),
  };
  return chain;
}

describe('GET /api/user/billing-history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckLimit.mockReturnValue({ allowed: true });
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce(null);
    const req = new NextRequest('http://localhost/api/user/billing-history');
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it('returns tenant-scoped organization invoices alongside user_purchases', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com' });

    const invoicesInSpy = vi.fn();
    mockFrom.mockImplementation((table: string) => {
      if (table === 'user_purchases') {
        return makeQueryChain({ data: [], error: null });
      }
      if (table === 'org_members') {
        return makeQueryChain({
          data: [{ org_id: 'local-fixture-org-a' }],
          error: null,
        });
      }
      if (table === 'invoices') {
        const chain = makeQueryChain({
          data: [
            {
              id: 'LOCAL_FIXTURE_INV_1',
              invoice_number: 'INV-2026-0001',
              org_id: 'local-fixture-org-a',
              tier: 'pro',
              billing_cycle: 'monthly',
              amount_cents: 9900,
              total_amount_cents: 9900,
              status: 'paid',
              created_at: '2026-11-29T02:31:53.572Z',
              paid_at: '2026-11-29T02:31:53.572Z',
            },
          ],
          error: null,
        });
        chain.in = vi.fn((col: string, vals: string[]) => {
          invoicesInSpy(col, vals);
          return chain;
        });
        return chain;
      }
      return makeQueryChain({ data: [], error: null });
    });

    const req = new NextRequest('http://localhost/api/user/billing-history?filter=all');
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = (await res.json()) as { purchases: Array<Record<string, unknown>> };
    expect(body.purchases).toHaveLength(1);
    expect(body.purchases[0]).toMatchObject({
      id: 'LOCAL_FIXTURE_INV_1',
      kind: 'subscription',
      sku: 'pro',
      amount_cents: 9900,
      status: 'paid',
      source: 'invoice',
      invoice_number: 'INV-2026-0001',
    });
    expect(typeof body.purchases[0].created_at).toBe('number');
    expect(invoicesInSpy).toHaveBeenCalledWith('org_id', ['org-user-1', 'local-fixture-org-a']);
  });

  it('filters out old invoices when filter=30 is provided', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com' });

    const oldEpoch = Math.floor(Date.now() / 1000) - 60 * 86400;
    const recentEpoch = Math.floor(Date.now() / 1000) - 5 * 86400;

    mockFrom.mockImplementation((table: string) => {
      if (table === 'user_purchases') return makeQueryChain({ data: [], error: null });
      if (table === 'org_members') return makeQueryChain({ data: [{ org_id: 'org-a' }], error: null });
      if (table === 'invoices') {
        return makeQueryChain({
          data: [
            {
              id: 'inv-old',
              invoice_number: 'INV-OLD',
              org_id: 'org-a',
              tier: 'pro',
              billing_cycle: 'monthly',
              amount_cents: 4900,
              total_amount_cents: 4900,
              status: 'paid',
              created_at: oldEpoch,
              paid_at: oldEpoch,
            },
            {
              id: 'inv-recent',
              invoice_number: 'INV-RECENT',
              org_id: 'org-a',
              tier: 'pro',
              billing_cycle: 'one_time',
              amount_cents: 9900,
              total_amount_cents: 9900,
              status: 'issued',
              created_at: recentEpoch,
              paid_at: null,
            },
          ],
          error: null,
        });
      }
      return makeQueryChain({ data: [], error: null });
    });

    const req = new NextRequest('http://localhost/api/user/billing-history?filter=30');
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = (await res.json()) as { purchases: Array<{ id: string; kind: string }> };
    expect(body.purchases).toHaveLength(1);
    expect(body.purchases[0].id).toBe('inv-recent');
    expect(body.purchases[0].kind).toBe('one_time');
  });

  it('returns 500 when invoice query fails', async () => {
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com' });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'user_purchases') return makeQueryChain({ data: [], error: null });
      if (table === 'org_members') return makeQueryChain({ data: [], error: null });
      if (table === 'invoices') return makeQueryChain({ data: null, error: { message: 'D1 error' } });
      return makeQueryChain({ data: [], error: null });
    });

    const req = new NextRequest('http://localhost/api/user/billing-history');
    const res = await GET(req);
    expect(res.status).toBe(500);
  });
});
