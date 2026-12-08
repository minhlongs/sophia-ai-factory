/**
 * Cross-tenant isolation, SSRF, and error-sanitization tests for /api/v1/webhooks/**
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  getCurrentUser: vi.fn(),
  resolveOrgId: vi.fn(),
  getD1: vi.fn(),
  listWebhookEndpointsByOrg: vi.fn(),
  createWebhookEndpoint: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  getById: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  listAttempts: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: mocks.resolveOrgId,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('@/tree/webhooks/subscription-repo', () => ({
  listWebhookEndpointsByOrg: mocks.listWebhookEndpointsByOrg,
  createWebhookEndpoint: mocks.createWebhookEndpoint,
}));
vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: mocks.isUserAdminWithRole,
}));
vi.mock('@/land/webhooks/registry', () => ({
  getById: mocks.getById,
  update: mocks.update,
  remove: mocks.remove,
  listAttempts: mocks.listAttempts,
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { GET as LIST, POST as CREATE } from '../route';
import { GET as GET_ONE, PATCH, DELETE } from '../[id]/route';
import { GET as LIST_ATTEMPTS } from '../[id]/attempts/route';

describe('security: /api/v1/webhooks/** tenant isolation & SSRF', () => {
  const fakeDb = {} as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getD1.mockResolvedValue(fakeDb);
    (globalThis as unknown as Record<string, Record<string, unknown>>).__env = { DB: fakeDb };
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true });
  });

  afterEach(() => {
    delete (globalThis as unknown as Record<string, unknown>).__env;
  });

  it('fails closed with 401 when unauthenticated', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue(null);
    mocks.getCurrentUser.mockResolvedValue(null);

    const res = await LIST(new NextRequest('https://sophia.test/api/v1/webhooks'));
    expect(res.status).toBe(401);
  });

  it('blocks Tenant A from listing or creating webhooks for Tenant B org (403)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-a' });
    mocks.resolveOrgId.mockResolvedValue('org-tenant-a');

    const getRes = await LIST(
      new NextRequest('https://sophia.test/api/v1/webhooks?org_id=org-tenant-b'),
    );
    const postRes = await CREATE(
      new NextRequest('https://sophia.test/api/v1/webhooks', {
        method: 'POST',
        body: JSON.stringify({
          orgId: 'org-tenant-b',
          url: 'https://hooks.example.com/sophia',
          events: ['video.ready'],
        }),
      }),
    );

    expect(getRes.status).toBe(403);
    expect(postRes.status).toBe(403);
    expect(mocks.listWebhookEndpointsByOrg).not.toHaveBeenCalled();
    expect(mocks.createWebhookEndpoint).not.toHaveBeenCalled();
  });

  it('rejects private/metadata/trailing-dot/IPv6/CGNAT HTTPS webhook URLs (SSRF guard) with 400', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-a' });
    mocks.resolveOrgId.mockResolvedValue('org-tenant-a');

    const badUrls = [
      'https://169.254.169.254/latest/meta-data',
      'https://localhost./hook',
      'https://metadata.google.internal./hook',
      'https://[fe80::1]/hook',
      'https://[fd00::1]/hook',
      'https://[64:ff9b::127.0.0.1]/hook',
      'https://100.64.0.1/hook',
      'https://0.0.0.1/hook',
    ];

    for (const url of badUrls) {
      const res = await CREATE(
        new NextRequest('https://sophia.test/api/v1/webhooks', {
          method: 'POST',
          body: JSON.stringify({ url, events: ['video.ready'] }),
        }),
      );
      expect(res.status).toBe(400);
    }
    expect(mocks.createWebhookEndpoint).not.toHaveBeenCalled();
  });

  it('blocks viewer role from PATCH/DELETE on /api/v1/webhooks/[id] (403 RBAC)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-viewer' });
    mocks.resolveOrgId.mockResolvedValue('org-tenant-a');
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false });
    const viewerDb = {
      prepare: () => ({
        bind: () => ({
          first: vi.fn().mockResolvedValue({ role: 'viewer' }),
        }),
      }),
    } as unknown as D1Database;
    (globalThis as unknown as Record<string, Record<string, unknown>>).__env = { DB: viewerDb };

    const patchRes = await PATCH(
      new NextRequest('https://sophia.test/api/v1/webhooks/wh-1', {
        method: 'PATCH',
        body: JSON.stringify({ active: false }),
      }),
      { params: Promise.resolve({ id: 'wh-1' }) },
    );
    const delRes = await DELETE(
      new NextRequest('https://sophia.test/api/v1/webhooks/wh-1', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'wh-1' }) },
    );

    expect(patchRes.status).toBe(403);
    expect(delRes.status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('sanitizes raw SQL errors on POST /api/v1/webhooks (never leaks SQLITE_ERROR)', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-a' });
    mocks.resolveOrgId.mockResolvedValue('org-tenant-a');
    mocks.createWebhookEndpoint.mockRejectedValue(new Error('SQLITE_ERROR: syntax error near VALUES'));

    const res = await CREATE(
      new NextRequest('https://sophia.test/api/v1/webhooks', {
        method: 'POST',
        body: JSON.stringify({
          url: 'https://hooks.example.com/sophia',
          events: ['video.ready'],
        }),
      }),
    );
    const body = await res.json() as { error: string; message: string };

    expect(res.status).toBe(500);
    expect(body.error).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('SQLITE_ERROR');
  });

  it('rejects malformed webhook id with 400 and filters cross-tenant attempts defensively', async () => {
    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-a' });

    const badRes = await GET_ONE(
      new NextRequest('https://sophia.test/api/v1/webhooks/bad'),
      { params: Promise.resolve({ id: '../evil' }) },
    );
    expect(badRes.status).toBe(400);

    const patchBad = await PATCH(
      new NextRequest('https://sophia.test/api/v1/webhooks/bad', { method: 'PATCH', body: '{}' }),
      { params: Promise.resolve({ id: '../evil' }) },
    );
    const delBad = await DELETE(
      new NextRequest('https://sophia.test/api/v1/webhooks/bad', { method: 'DELETE' }),
      { params: Promise.resolve({ id: '../evil' }) },
    );
    expect(patchBad.status).toBe(400);
    expect(delBad.status).toBe(400);

    mocks.getById.mockResolvedValue({ id: 'wh-1', url: 'https://hooks.example.com/a' });
    mocks.listAttempts.mockResolvedValue([
      { id: 'att-a', tenantId: 'user-a', status: 'success' },
      { id: 'att-b', tenantId: 'user-b', status: 'success' },
    ]);

    const attRes = await LIST_ATTEMPTS(
      new NextRequest('https://sophia.test/api/v1/webhooks/wh-1/attempts'),
      { params: Promise.resolve({ id: 'wh-1' }) },
    );
    const attBody = await attRes.json() as { attempts: Array<{ id: string; tenantId: string }> };

    expect(attRes.status).toBe(200);
    expect(attBody.attempts).toHaveLength(1);
    expect(attBody.attempts[0].id).toBe('att-a');
  });
});
