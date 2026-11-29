import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireAdminWithRecentAuth: vi.fn(),
  getPublishingQuiescenceState: vi.fn(),
  setPublishingQuiescenceState: vi.fn(),
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdminWithRecentAuth: mocks.requireAdminWithRecentAuth,
}));

vi.mock('@/tree/publishing/quiescence-store', () => ({
  getPublishingQuiescenceState: mocks.getPublishingQuiescenceState,
  setPublishingQuiescenceState: mocks.setPublishingQuiescenceState,
}));

import { GET, POST } from '../route';

function makeRequest(method: 'GET' | 'POST', body?: unknown): NextRequest {
  return new NextRequest('http://localhost/api/admin/publishing-quiescence', {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('/api/admin/publishing-quiescence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminWithRecentAuth.mockResolvedValue({ user: { id: 'admin-1' } });
    mocks.getPublishingQuiescenceState.mockResolvedValue({ active: false, known: true });
    mocks.setPublishingQuiescenceState.mockResolvedValue(true);
  });

  it('GET returns auth error when requireAdminWithRecentAuth rejects', async () => {
    mocks.requireAdminWithRecentAuth.mockResolvedValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );

    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(401);
    expect(mocks.getPublishingQuiescenceState).not.toHaveBeenCalled();
  });

  it('GET returns current quiescence state for authenticated admin', async () => {
    mocks.getPublishingQuiescenceState.mockResolvedValueOnce({ active: true, known: true });

    const res = await GET(makeRequest('GET'));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ active: true, known: true });
  });

  it('POST returns auth error when requireAdminWithRecentAuth rejects', async () => {
    mocks.requireAdminWithRecentAuth.mockResolvedValueOnce(
      NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    );

    const res = await POST(makeRequest('POST', { active: true }));
    expect(res.status).toBe(403);
    expect(mocks.setPublishingQuiescenceState).not.toHaveBeenCalled();
  });

  it('POST returns 400 on invalid payload', async () => {
    const res = await POST(makeRequest('POST', { active: 'yes' }));
    expect(res.status).toBe(400);
    expect(mocks.setPublishingQuiescenceState).not.toHaveBeenCalled();
  });

  it('POST persists quiescence state and returns 200', async () => {
    const res = await POST(makeRequest('POST', { active: true }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ success: true, active: true });
    expect(mocks.setPublishingQuiescenceState).toHaveBeenCalledWith(true, 'admin-1');
  });

  it('POST returns 503 when store is unavailable', async () => {
    mocks.setPublishingQuiescenceState.mockResolvedValueOnce(false);

    const res = await POST(makeRequest('POST', { active: true }));
    expect(res.status).toBe(503);
  });
});
