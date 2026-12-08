/**
 * GET /api/roi — Integration Tests
 * Phase 4: Creative Learning Loop
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextResponse } from 'next/server';
import { GET, POST } from '../route';
import { getCurrentUser } from '@/seed/auth/better-auth-session';

// vi.hoisted() — all refs used inside vi.mock() factories MUST be hoisted
const {
  mockDbFirst,
  mockDbBind,
  mockDbAll,
  mockDbRun,
} = vi.hoisted(() => {
  const mockDbFirst = vi.fn();
  const mockDbBind = vi.fn().mockReturnThis();
  const mockDbAll = vi.fn().mockResolvedValue({ results: [] });
  const mockDbRun = vi.fn().mockResolvedValue({ meta: { changes: 1 } });
  return { mockDbFirst, mockDbBind, mockDbAll, mockDbRun };
});

const mockStatement = { bind: mockDbBind, first: mockDbFirst, all: mockDbAll, run: mockDbRun };

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn().mockReturnValue({ prepare: () => mockStatement }),
  getD1: vi.fn().mockReturnValue({ prepare: () => mockStatement }),
}));

const mockUser = { id: 'user_001', email: 'test@example.com', full_name: 'Test User', role: 'owner' };

function authed() { vi.mocked(getCurrentUser).mockResolvedValue(mockUser); }
function unauthed() { vi.mocked(getCurrentUser).mockResolvedValue(null); }
function grantAccess() { mockDbFirst.mockResolvedValue({ role: 'OPERATOR' }); }
function grantViewerAccess() { mockDbFirst.mockResolvedValue({ role: 'VIEWER' }); }
function denyAccess() { mockDbFirst.mockResolvedValue(null); }

async function json<T>(res: NextResponse): Promise<T> {
  return res.json() as Promise<T>;
}

describe('GET /api/roi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    denyAccess();
  });

  it('returns 401 when not authenticated', async () => {
    unauthed();
    const req = new Request('http://localhost/api/roi');
    const res = await GET(req as never);
    expect(res.status).toBe(401);
  });

  it('returns 400 when workspaceId is missing', async () => {
    authed();
    const req = new Request('http://localhost/api/roi');
    const res = await GET(req as never);
    expect(res.status).toBe(400);
    const body = await json<{ error: string }>(res);
    expect(body.error).toContain('workspaceId');
  });

  it('returns 403 when user has no workspace access', async () => {
    authed();
    denyAccess();
    const url = new URL('http://localhost/api/roi');
    url.searchParams.set('workspaceId', 'ws_other');
    const req = new Request(url.toString());
    const res = await GET(req as never);
    expect(res.status).toBe(403);
  });

  it('returns 200 with ROI data', async () => {
    authed();
    grantAccess();
    const url = new URL('http://localhost/api/roi');
    url.searchParams.set('workspaceId', 'ws_001');
    const req = new Request(url.toString());
    const res = await GET(req as never);
    expect(res.status).toBe(200);
    const body = await json<{ aggregate: unknown; topChannels: unknown[] }>(res);
    expect(body).toHaveProperty('aggregate');
    expect(body).toHaveProperty('topChannels');
    expect(Array.isArray(body.topChannels)).toBe(true);
  });

  it('rejects non-numeric since or out-of-range limit with 400', async () => {
    authed();
    grantAccess();

    const badSince = await GET(new Request('http://localhost/api/roi?workspaceId=ws_001&since=NaN') as never);
    expect(badSince.status).toBe(400);

    const negSince = await GET(new Request('http://localhost/api/roi?workspaceId=ws_001&since=-50') as never);
    expect(negSince.status).toBe(400);

    const badLimit = await GET(new Request('http://localhost/api/roi?workspaceId=ws_001&limit=999') as never);
    expect(badLimit.status).toBe(400);
  });

  it('returns sanitized 500 error without leaking internal DB details', async () => {
    authed();
    grantAccess();
    mockDbAll.mockRejectedValueOnce(new Error('D1_SQLITE_INTERNAL_SECRET_TABLE_LEAK'));

    const res = await GET(new Request('http://localhost/api/roi?workspaceId=ws_001') as never);
    expect(res.status).toBe(500);
    const body = await json<{ error: string; details?: string }>(res);
    expect(body.error).toBe('Internal server error');
    expect(body.details).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('D1_SQLITE_INTERNAL_SECRET_TABLE_LEAK');
  });
});

describe('POST /api/roi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    denyAccess();
    mockDbRun.mockResolvedValue({ meta: { changes: 1 } });
  });

  it('returns 401 when unauthenticated', async () => {
    unauthed();
    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: JSON.stringify({ workspaceId: 'ws_001', entityType: 'asset', entityId: 'v1', revenueCents: 100 }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(401);
  });

  it('returns 400 on malformed JSON body', async () => {
    authed();
    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: '{invalid-json',
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
    const body = await json<{ error: string }>(res);
    expect(body.error).toBe('Invalid JSON body');
  });

  it('returns 403 when Tenant A attempts to record ROI in Tenant B workspace', async () => {
    authed();
    denyAccess();
    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: 'tenant_b',
        entityType: 'asset',
        entityId: 'vid_b',
        revenueCents: 5000,
        costCents: 1000,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(403);
  });

  it('returns 403 when read-only VIEWER attempts to POST ROI/clawback records', async () => {
    authed();
    grantViewerAccess();
    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: 'ws_001',
        entityType: 'asset',
        entityId: 'vid_forged',
        revenueCents: 0,
        costCents: 0,
        clawbackCents: 1_000_000,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(403);
    expect(mockDbRun).not.toHaveBeenCalled();
  });

  it('records ROI with clawbackCents deduction and returns persisted UUID id with 201', async () => {
    authed();
    grantAccess();
    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: 'ws_001',
        entityType: 'asset',
        entityId: 'vid_1',
        revenueCents: 1000,
        costCents: 500,
        clawbackCents: 1200,
        channel: 'youtube_shorts',
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(201);
    const body = await json<{ id: string; roi: number; revenueCents: number }>(res);
    expect(body.id).toMatch(/^roi_[0-9a-f-]{36}$/);
    expect(body.revenueCents).toBe(-200);
    expect(body.roi).toBe(-140);
  });

  it('sanitizes internal errors on POST 500', async () => {
    authed();
    grantAccess();
    mockDbRun.mockRejectedValueOnce(new Error('SQLITE_CONSTRAINT_SECRET'));

    const req = new Request('http://localhost/api/roi', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: 'ws_001',
        entityType: 'asset',
        entityId: 'vid_1',
        revenueCents: 500,
        costCents: 100,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await POST(req as never);
    expect(res.status).toBe(500);
    const body = await json<{ error: string; details?: string }>(res);
    expect(body.error).toBe('Internal server error');
    expect(body.details).toBeUndefined();
  });
});