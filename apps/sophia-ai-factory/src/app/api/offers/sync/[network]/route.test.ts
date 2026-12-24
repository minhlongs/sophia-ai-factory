/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

describe('POST /api/offers/sync/[network]', () => {
  const originalCronSecret = process.env.CRON_SECRET;
  const originalTenantId = process.env.SOPHIA_TENANT_ID;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'test-cron-secret-value';
  });

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;

    if (originalTenantId === undefined) delete process.env.SOPHIA_TENANT_ID;
    else process.env.SOPHIA_TENANT_ID = originalTenantId;
  });

  it('returns 401 when x-cron-secret is missing or invalid', async () => {
    process.env.SOPHIA_TENANT_ID = 'org_valid_tenant';
    const missingReq = new NextRequest('http://localhost/api/offers/sync/clickbank', { method: 'POST' });
    const missingRes = await POST(missingReq, { params: Promise.resolve({ network: 'clickbank' }) });
    expect(missingRes.status).toBe(401);

    const req = new NextRequest('http://localhost/api/offers/sync/clickbank', {
      method: 'POST',
      headers: { 'x-cron-secret': 'wrong-secret' },
    });

    const res = await POST(req, { params: { network: 'clickbank' } });
    expect(res.status).toBe(401);
  });

  it.each([undefined, '', '   ', 'sophia-global', 'default', '*'])(
    'returns 503 fail-closed when SOPHIA_TENANT_ID is %j',
    async (badTenantId) => {
      if (badTenantId === undefined) delete process.env.SOPHIA_TENANT_ID;
      else process.env.SOPHIA_TENANT_ID = badTenantId;

      const req = new NextRequest('http://localhost/api/offers/sync/clickbank', {
        method: 'POST',
        headers: { 'x-cron-secret': 'test-cron-secret-value' },
      });

      const res = await POST(req, { params: { network: 'clickbank' } });
      expect(res.status).toBe(503);
      const body = (await res.json()) as { error: string };
      expect(body.error).toMatch(/SOPHIA_TENANT_ID/);
    },
  );

  it('returns 404 for unknown network when tenantId is valid (supports async Next.js 16 params)', async () => {
    process.env.SOPHIA_TENANT_ID = 'org_valid_tenant';
    const req = new NextRequest('http://localhost/api/offers/sync/unknown-net', {
      method: 'POST',
      headers: { 'x-cron-secret': 'test-cron-secret-value' },
    });

    const res = await POST(req, { params: Promise.resolve({ network: 'unknown-net' }) });
    expect(res.status).toBe(404);
  });

  it('returns 503 fail-closed when D1 binding is unavailable', async () => {
    process.env.SOPHIA_TENANT_ID = 'org_valid_tenant';
    const g = globalThis as Record<string, unknown>;
    const prevD1 = g.__D1_DB;
    const prevEnv = g.__env;
    delete g.__D1_DB;
    delete g.__env;

    try {
      const req = new NextRequest('http://localhost/api/offers/sync/clickbank', {
        method: 'POST',
        headers: { 'x-cron-secret': 'test-cron-secret-value' },
      });

      const res = await POST(req, { params: Promise.resolve({ network: 'clickbank' }) });
      expect(res.status).toBe(503);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe('database unavailable');
    } finally {
      if (prevD1 !== undefined) g.__D1_DB = prevD1;
      if (prevEnv !== undefined) g.__env = prevEnv;
    }
  });

  it('upserts offers with validated tenantId when D1 binding is present', async () => {
    process.env.SOPHIA_TENANT_ID = ' org_valid_tenant ';
    const boundTenants: unknown[] = [];
    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn((...args: unknown[]) => {
          boundTenants.push(args[1]);
          return { run: vi.fn().mockResolvedValue({ success: true }) };
        }),
      })),
    };
    const g = globalThis as Record<string, unknown>;
    const prevEnv = g.__env;
    g.__env = { DB: mockDb };

    try {
      const req = new NextRequest('http://localhost/api/offers/sync/clickbank', {
        method: 'POST',
        headers: { 'x-cron-secret': 'test-cron-secret-value' },
      });

      const res = await POST(req, { params: Promise.resolve({ network: 'clickbank' }) });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { network: string; synced: number };
      expect(body.network).toBe('clickbank');
      expect(body.synced).toBeGreaterThanOrEqual(0);
      for (const t of boundTenants) {
        expect(t).toBe('org_valid_tenant');
      }
    } finally {
      if (prevEnv !== undefined) g.__env = prevEnv;
      else delete g.__env;
    }
  });
});
