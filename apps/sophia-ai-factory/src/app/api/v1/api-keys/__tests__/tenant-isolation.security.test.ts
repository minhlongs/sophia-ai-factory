/**
 * Cross-tenant isolation & contract security tests for /api/v1/api-keys/**
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  resolveUserTier: vi.fn(),
  listApiKeys: vi.fn(),
  createApiKey: vi.fn(),
  revokeApiKey: vi.fn(),
  rotateApiKey: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: mocks.resolveUserTier,
}));
vi.mock('@/forest/api-keys/d1-store', () => ({
  listApiKeys: mocks.listApiKeys,
  createApiKey: mocks.createApiKey,
  revokeApiKey: mocks.revokeApiKey,
  rotateApiKey: mocks.rotateApiKey,
  tierToRateLimit: () => 60,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

import { GET, POST } from '../route';
import { DELETE } from '../[id]/route';
import { POST as ROTATE } from '../[id]/rotate/route';

const TENANT_A = { id: 'tenant-a-user', email: 'a@example.com' };
const TENANT_B = { id: 'tenant-b-user', email: 'b@example.com' };

describe('security: /api/v1/api-keys/** tenant isolation & contract', () => {
  const fakeDb = {} as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as unknown as Record<string, Record<string, unknown>>).__env = { DB: fakeDb };
    mocks.resolveUserTier.mockResolvedValue('BASIC');
  });

  afterEach(() => {
    delete (globalThis as unknown as Record<string, unknown>).__env;
  });

  it('fails closed with 401 on GET/POST/DELETE/ROTATE when unauthenticated', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(null);

    const getRes = await GET(new NextRequest('https://sophia.test/api/v1/api-keys'));
    const postRes = await POST(
      new NextRequest('https://sophia.test/api/v1/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: 'prod' }),
      }),
    );
    const delRes = await DELETE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'key-1' }) },
    );
    const rotRes = await ROTATE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-1/rotate', { method: 'POST' }),
      { params: Promise.resolve({ id: 'key-1' }) },
    );

    expect(getRes.status).toBe(401);
    expect(postRes.status).toBe(401);
    expect(delRes.status).toBe(401);
    expect(rotRes.status).toBe(401);
  });

  it('scopes GET listApiKeys strictly to authenticated tenant', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(TENANT_A);
    mocks.listApiKeys.mockResolvedValue([{ id: 'key-a1', name: 'A Key' }]);

    const res = await GET(new NextRequest('https://sophia.test/api/v1/api-keys'));
    expect(res.status).toBe(200);
    expect(mocks.listApiKeys).toHaveBeenCalledWith(fakeDb, TENANT_A.id);
  });

  it('prevents Tenant B from revoking or rotating Tenant A key (returns 404)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(TENANT_B);
    mocks.revokeApiKey.mockResolvedValue(false);
    mocks.rotateApiKey.mockResolvedValue(null);

    const delRes = await DELETE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-a1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'key-a1' }) },
    );
    const rotRes = await ROTATE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-a1/rotate', { method: 'POST' }),
      { params: Promise.resolve({ id: 'key-a1' }) },
    );

    expect(delRes.status).toBe(404);
    expect(rotRes.status).toBe(404);
    expect(mocks.revokeApiKey).toHaveBeenCalledWith(fakeDb, 'key-a1', TENANT_B.id);
    expect(mocks.rotateApiKey).toHaveBeenCalledWith(fakeDb, 'key-a1', TENANT_B.id, 'Rotated Key', 60);
  });

  it('rejects malformed key id and invalid JSON/Zod payloads with 400', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(TENANT_A);

    const badIdDel = await DELETE(
      new NextRequest('https://sophia.test/api/v1/api-keys/bad', { method: 'DELETE' }),
      { params: Promise.resolve({ id: '../drop-table' }) },
    );
    const badJsonRot = await ROTATE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-a1/rotate', {
        method: 'POST',
        body: '{not-json',
      }),
      { params: Promise.resolve({ id: 'key-a1' }) },
    );
    const badCreate = await POST(
      new NextRequest('https://sophia.test/api/v1/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: '   ' }),
      }),
    );

    expect(badIdDel.status).toBe(400);
    expect(badJsonRot.status).toBe(400);
    expect(badCreate.status).toBe(400);
  });

  it('sanitizes unexpected D1 errors (never leaks raw SQL messages)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(TENANT_A);
    mocks.revokeApiKey.mockRejectedValue(new Error('SQLITE_ERROR: no such column: secret_col'));

    const res = await DELETE(
      new NextRequest('https://sophia.test/api/v1/api-keys/key-a1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'key-a1' }) },
    );
    const body = await res.json() as { error: string };

    expect(res.status).toBe(500);
    expect(body.error).toBe('Server error');
    expect(JSON.stringify(body)).not.toContain('SQLITE_ERROR');
  });
});
