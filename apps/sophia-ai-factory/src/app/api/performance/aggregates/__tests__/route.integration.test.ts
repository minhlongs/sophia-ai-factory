/**
 * GET /api/performance/aggregates — Integration Tests
 * Phase 4: Creative Learning Loop
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextResponse } from 'next/server';
import { GET } from '../route';
import { getCurrentUser } from '@/seed/auth/better-auth-session';

// vi.hoisted() for shared mock refs — factories are hoisted by Vitest
const {
  mockDbFirst,
  mockDbBind,
  mockDbAll,
} = vi.hoisted(() => {
  const mockDbFirst = vi.fn();
  const mockDbBind = vi.fn().mockReturnThis();
  const mockDbAll = vi.fn().mockResolvedValue({ results: [] });
  return { mockDbFirst, mockDbBind, mockDbAll };
});

const mockStatement = { bind: mockDbBind, first: mockDbFirst, all: mockDbAll };

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn().mockReturnValue({ prepare: () => mockStatement }),
}));

const mockUser = { id: 'user_001', email: 'test@example.com', full_name: 'Test User', role: 'owner' };

function authed() { vi.mocked(getCurrentUser).mockResolvedValue(mockUser); }
function unauthed() { vi.mocked(getCurrentUser).mockResolvedValue(null); }
function grantAccess() { mockDbFirst.mockResolvedValue({ 1: 1 }); }
function denyAccess() { mockDbFirst.mockResolvedValue(null); }

async function json<T>(res: NextResponse): Promise<T> {
  return res.json() as Promise<T>;
}

describe('GET /api/performance/aggregates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    denyAccess();
  });

  it('returns 401 when not authenticated', async () => {
    unauthed();
    const req = new Request('http://localhost/api/performance/aggregates');
    const res = await GET(req as never);
    expect(res.status).toBe(401);
  });

  it('returns 400 when workspaceId is missing', async () => {
    authed();
    const req = new Request('http://localhost/api/performance/aggregates');
    const res = await GET(req as never);
    expect(res.status).toBe(400);
    const body = await json<{ error: string }>(res);
    expect(body.error).toContain('workspaceId');
  });

  it('returns 403 when user has no workspace access', async () => {
    authed();
    denyAccess();
    const url = new URL('http://localhost/api/performance/aggregates');
    url.searchParams.set('workspaceId', 'ws_other');
    const req = new Request(url.toString());
    const res = await GET(req as never);
    expect(res.status).toBe(403);
  });

  it('returns 200 with aggregate data', async () => {
    authed();
    grantAccess();
    const url = new URL('http://localhost/api/performance/aggregates');
    url.searchParams.set('workspaceId', 'ws_001');
    const req = new Request(url.toString());
    const res = await GET(req as never);
    expect(res.status).toBe(200);
    const body = await json<{ workspaceId: string; windowHours: number; totalEvents: number; channels: unknown[] }>(res);
    expect(body.workspaceId).toBe('ws_001');
    expect(body.windowHours).toBe(24);
    expect(Array.isArray(body.channels)).toBe(true);
  });

  it('returns 400 when windowHours or limit is out of bounds', async () => {
    authed();
    grantAccess();
    const url = new URL('http://localhost/api/performance/aggregates');
    url.searchParams.set('workspaceId', 'ws_001');
    url.searchParams.set('windowHours', '9999');
    const res = await GET(new Request(url.toString()) as never);
    expect(res.status).toBe(400);
  });

  it('returns sanitized 500 error without leaking internal DB errors', async () => {
    authed();
    grantAccess();
    mockDbAll.mockRejectedValueOnce(new Error('SQLITE_CORRUPT: secret_table'));
    const url = new URL('http://localhost/api/performance/aggregates');
    url.searchParams.set('workspaceId', 'ws_001');
    const res = await GET(new Request(url.toString()) as never);
    expect(res.status).toBe(500);
    const body = await json<{ error: string; details?: string }>(res);
    expect(body.error).not.toContain('SQLITE_CORRUPT');
    expect(body.details).toBeUndefined();
  });
});