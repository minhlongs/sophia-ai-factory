import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const { mockRequireAdminWithRecentAuth, mockGetState, mockSetState } = vi.hoisted(() => ({
  mockRequireAdminWithRecentAuth: vi.fn(),
  mockGetState: vi.fn(),
  mockSetState: vi.fn(),
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdminWithRecentAuth: mockRequireAdminWithRecentAuth,
}));

vi.mock('@/tree/payouts/payout-freeze-store', () => ({
  getAuthoritativePayoutFreezeState: mockGetState,
  setPayoutFreezeState: mockSetState,
}));

import { GET, POST } from '../route';

describe('API /api/admin/payout-freeze', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdminWithRecentAuth.mockResolvedValue({ user: { id: 'admin-1', role: 'admin' } });
    mockGetState.mockResolvedValue({ frozen: false, known: true });
    mockSetState.mockResolvedValue(true);
  });

  it('returns 401 when recent admin auth is missing', async () => {
    mockRequireAdminWithRecentAuth.mockResolvedValueOnce(
      NextResponse.json({ error: 'Re-authentication required', reason: 'no-challenge' }, { status: 401 }),
    );
    const res = await GET(new NextRequest('https://sophia.test/api/admin/payout-freeze'));
    expect(res.status).toBe(401);
  });

  it('returns authoritative fail-closed state on GET', async () => {
    mockGetState.mockResolvedValueOnce({ frozen: true, known: false, reason: 'D1_DOWN' });
    const res = await GET(new NextRequest('https://sophia.test/api/admin/payout-freeze'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ frozen: true, known: false, reason: 'D1_DOWN' });
  });

  it('validates body with Zod and returns 400 on invalid payload', async () => {
    const req = new NextRequest('https://sophia.test/api/admin/payout-freeze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ frozen: 'yes' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockSetState).not.toHaveBeenCalled();
  });

  it('returns 503 when durable D1 persistence fails', async () => {
    mockSetState.mockResolvedValueOnce(false);
    const req = new NextRequest('https://sophia.test/api/admin/payout-freeze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ frozen: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('persists payout freeze state and returns 200', async () => {
    const req = new NextRequest('https://sophia.test/api/admin/payout-freeze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ frozen: true }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, frozen: true });
    expect(mockSetState).toHaveBeenCalledWith(true, 'admin-1');
  });
});
