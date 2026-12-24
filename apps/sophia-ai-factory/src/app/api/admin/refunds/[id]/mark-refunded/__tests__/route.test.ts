import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAdmin = vi.hoisted(() => vi.fn());
const mockGetRefundById = vi.hoisted(() => vi.fn());
const mockProcessRefund = vi.hoisted(() => vi.fn());
const mockCheckIdempotency = vi.hoisted(() => vi.fn());
const mockStoreIdempotency = vi.hoisted(() => vi.fn());
const mockRunPostRefundSideEffects = vi.hoisted(() => vi.fn());

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: mockRequireAdmin,
}));

vi.mock('@/land/refunds/refund-repo', () => ({
  getRefundById: mockGetRefundById,
}));

vi.mock('@/land/refunds/refund-processor', () => ({
  processRefund: mockProcessRefund,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('../mark-refunded-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../mark-refunded-helpers')>();
  return {
    ...actual,
    checkIdempotency: mockCheckIdempotency,
    storeIdempotency: mockStoreIdempotency,
    runPostRefundSideEffects: mockRunPostRefundSideEffects,
  };
});

import { POST } from '../route';

function makeRequest(body: unknown, headers?: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost/api/admin/refunds/ref-1/mark-refunded', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: 'ref-1' }) };

describe('POST /api/admin/refunds/[id]/mark-refunded', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ user: { id: 'admin-1' } });
    mockCheckIdempotency.mockResolvedValue(null);
    mockStoreIdempotency.mockResolvedValue(undefined);
    mockRunPostRefundSideEffects.mockResolvedValue(undefined);
  });

  it('returns auth error response when requireAdmin fails', async () => {
    mockRequireAdmin.mockResolvedValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await POST(makeRequest({ tx_hash: '0xabc' }), context);
    expect(res.status).toBe(401);
  });

  it('returns cached response on idempotent duplicate', async () => {
    mockCheckIdempotency.mockResolvedValueOnce({
      id: 'ref-1',
      status: 'refunded',
      tx_hash: '0xcached',
    });
    const res = await POST(makeRequest({ tx_hash: '0xabc' }, { 'Idempotency-Key': 'idem-1' }), context);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'ref-1', status: 'refunded', tx_hash: '0xcached' });
    expect(mockGetRefundById).not.toHaveBeenCalled();
  });

  it('returns 400 for invalid body', async () => {
    const res = await POST(makeRequest({ tx_hash: '' }), context);
    expect(res.status).toBe(400);
  });

  it('returns 404 when refund does not exist', async () => {
    mockGetRefundById.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ tx_hash: '0xabc' }), context);
    expect(res.status).toBe(404);
  });

  it('returns 409 when refund status is not approved', async () => {
    mockGetRefundById.mockResolvedValueOnce({
      id: 'ref-1',
      status: 'pending',
      user_id: 'user-1',
      purchase_id: 'pur-1',
    });
    const res = await POST(makeRequest({ tx_hash: '0xabc' }), context);
    expect(res.status).toBe(409);
  });

  it('maps DUPLICATE_REFUND, NOT_FOUND, and generic processor errors', async () => {
    const approvedRefund = { id: 'ref-1', status: 'approved', user_id: 'u1', purchase_id: 'p1' };

    mockGetRefundById.mockResolvedValueOnce(approvedRefund);
    mockProcessRefund.mockResolvedValueOnce({
      ok: false,
      error: { code: 'DUPLICATE_REFUND', message: 'dup' },
    });
    expect((await POST(makeRequest({ tx_hash: '0x1' }), context)).status).toBe(409);

    mockGetRefundById.mockResolvedValueOnce(approvedRefund);
    mockProcessRefund.mockResolvedValueOnce({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'missing' },
    });
    expect((await POST(makeRequest({ tx_hash: '0x1' }), context)).status).toBe(404);

    mockGetRefundById.mockResolvedValueOnce(approvedRefund);
    mockProcessRefund.mockResolvedValueOnce({
      ok: false,
      error: { code: 'PROVIDER_ERROR', message: 'upstream failed' },
    });
    const errRes = await POST(makeRequest({ tx_hash: '0x1' }), context);
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({ error: 'upstream failed', code: 'PROVIDER_ERROR' });
  });

  it('processes refund, runs side effects, and stores idempotency key on success', async () => {
    mockGetRefundById.mockResolvedValueOnce({
      id: 'ref-1',
      status: 'approved',
      user_id: 'user-1',
      purchase_id: 'pur-1',
    });
    mockProcessRefund.mockResolvedValueOnce({
      ok: true,
      value: {
        tierBefore: 'PREMIUM',
        tierAfter: 'BASIC',
        mcuClawedBack: 100,
        ledgerEntryId: 'led-1',
      },
    });

    const res = await POST(
      makeRequest({ tx_hash: '0xtx123', notes: 'done' }, { 'Idempotency-Key': 'idem-2' }),
      context,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: 'ref-1',
      status: 'refunded',
      tx_hash: '0xtx123',
      tier_before: 'PREMIUM',
      tier_after: 'BASIC',
      mcu_clawed_back: 100,
      ledger_entry_id: 'led-1',
    });
    expect(mockRunPostRefundSideEffects).toHaveBeenCalledTimes(1);
    expect(mockStoreIdempotency).toHaveBeenCalledWith('idem-2', 'ref-1', {
      id: 'ref-1',
      status: 'refunded',
      tx_hash: '0xtx123',
    });
  });

  it('returns 500 when an unexpected error is thrown', async () => {
    mockGetRefundById.mockRejectedValueOnce(new Error('D1 down'));
    const res = await POST(makeRequest({ tx_hash: '0xtx123' }), context);
    expect(res.status).toBe(500);
  });
});
