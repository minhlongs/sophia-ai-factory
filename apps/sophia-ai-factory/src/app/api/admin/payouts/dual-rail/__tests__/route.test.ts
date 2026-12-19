/**
 * Tests for POST /api/admin/payouts/dual-rail
 *
 * Verifies Idempotency-Key header trimming/forwarding to handleDualRailPostRequest
 * as well as auth, missing D1 binding, and error handling guards.
 *
 * @module app/api/admin/payouts/dual-rail/__tests__/route.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/land/payouts/dual-rail-payout-engine', () => ({
  createDualRailPayoutBatch: vi.fn(),
}));

vi.mock('@/tree/payouts/payout-freeze-store', () => ({
  getAuthoritativePayoutFreezeState: vi.fn(),
}));

vi.mock('../dual-rail-route-helpers', () => ({
  parseDualRailQuery: vi.fn(),
  handleDualRailPostRequest: vi.fn(),
}));

import { POST } from '../route';
import { requireAdmin } from '@/seed/auth/require-admin';
import { getD1 } from '@/seed/db/client';
import { getAuthoritativePayoutFreezeState } from '@/tree/payouts/payout-freeze-store';
import { handleDualRailPostRequest } from '../dual-rail-route-helpers';
import type { RequireAdminResult } from '@/seed/auth/admin/types';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetD1 = vi.mocked(getD1);
const mockGetAuthoritativePayoutFreezeState = vi.mocked(getAuthoritativePayoutFreezeState);
const mockHandleDualRailPostRequest = vi.mocked(handleDualRailPostRequest);

const mockD1 = {
  prepare: vi.fn(),
} as unknown as D1Database;

const adminAuthSuccess = {
  user: { id: 'admin-001', email: 'admin@sophia.test', role: 'admin' },
} as unknown as RequireAdminResult;

function makePostRequest(
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/admin/payouts/dual-rail', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
  });
}

describe('POST /api/admin/payouts/dual-rail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue(adminAuthSuccess);
    mockGetD1.mockResolvedValue(mockD1);
    mockGetAuthoritativePayoutFreezeState.mockResolvedValue({ frozen: false, known: true });
    mockHandleDualRailPostRequest.mockResolvedValue(
      NextResponse.json({ success: true, batchId: 'BATCH_DUAL_test' }),
    );
  });

  it('returns 423 Locked when payout freeze kill-switch is active', async () => {
    mockGetAuthoritativePayoutFreezeState.mockResolvedValueOnce({ frozen: true, known: true });
    const res = await POST(makePostRequest({ action: 'execute', rail: 'USDT' }));
    expect(res.status).toBe(423);
    expect(await res.json()).toMatchObject({ code: 'PAYOUT_FREEZE_ACTIVE' });
    expect(mockHandleDualRailPostRequest).not.toHaveBeenCalled();
  });

  it('trims valid Idempotency-Key header and forwards it to handleDualRailPostRequest', async () => {
    const payload = { action: 'execute', rail: 'USDT' };
    const req = makePostRequest(payload, { 'Idempotency-Key': '  idem-payout-001  ' });

    const res = await POST(req);
    const json = (await res.json()) as { success: boolean; batchId: string };

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledTimes(1);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledWith(
      mockD1,
      payload,
      'idem-payout-001',
    );
  });

  it('forwards undefined when Idempotency-Key header is whitespace-only', async () => {
    const payload = { action: 'execute', rail: 'COMBINED' };
    const req = makePostRequest(payload, { 'Idempotency-Key': '   \t  ' });

    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledTimes(1);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledWith(
      mockD1,
      payload,
      undefined,
    );
  });

  it('forwards undefined when Idempotency-Key header is absent', async () => {
    const payload = { action: 'preview', rail: 'VIETQR' };
    const req = makePostRequest(payload);

    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledTimes(1);
    expect(mockHandleDualRailPostRequest).toHaveBeenCalledWith(
      mockD1,
      payload,
      undefined,
    );
  });

  it('returns auth error response immediately when requireAdmin rejects', async () => {
    mockRequireAdmin.mockResolvedValue(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );

    const res = await POST(makePostRequest({ action: 'execute' }));

    expect(res.status).toBe(401);
    expect(mockHandleDualRailPostRequest).not.toHaveBeenCalled();
  });

  it('returns 503 when D1 database binding is unavailable', async () => {
    mockGetD1.mockResolvedValue(null);

    const res = await POST(makePostRequest({ action: 'execute' }));

    expect(res.status).toBe(503);
    expect(mockHandleDualRailPostRequest).not.toHaveBeenCalled();
  });

  it('returns 500 when handleDualRailPostRequest throws', async () => {
    mockHandleDualRailPostRequest.mockRejectedValue(new Error('D1 write error'));

    const res = await POST(makePostRequest({ action: 'execute' }));
    const json = (await res.json()) as { error: string; detail: string };

    expect(res.status).toBe(500);
    expect(json.error).toBe('Dual-rail payout execution failed');
    expect(json.detail).toBe('D1 write error');
  });
});
