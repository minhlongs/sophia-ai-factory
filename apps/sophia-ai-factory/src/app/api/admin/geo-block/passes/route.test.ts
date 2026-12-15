import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { POST, DELETE } from './route';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getVnGeoBlockConfig: vi.fn(),
  saveVnGeoBlockPasses: vi.fn(),
  getDefaultPublicOrigin: vi.fn(() => 'https://sophia-ai-factory.agencyos-openclaw.workers.dev'),
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock('@/seed/domain', () => ({
  getDefaultPublicOrigin: mocks.getDefaultPublicOrigin,
}));

vi.mock('@/seed/security/geo-block-config', () => ({
  getVnGeoBlockConfig: mocks.getVnGeoBlockConfig,
  saveVnGeoBlockPasses: mocks.saveVnGeoBlockPasses,
}));

function makePostReq(body: unknown) {
  return new NextRequest('https://sophia.test/api/admin/geo-block/passes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeDeleteReq(id?: string) {
  const qs = id !== undefined ? `?id=${encodeURIComponent(id)}` : '';
  return new NextRequest(`https://sophia.test/api/admin/geo-block/passes${qs}`, {
    method: 'DELETE',
  });
}

describe('/api/admin/geo-block/passes', () => {
  const origSecret = process.env.BETTER_AUTH_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.BETTER_AUTH_SECRET = 'admin-passes-test-secret-32-bytes';
    mocks.requireAdmin.mockResolvedValue({ user: { id: 'admin-otp-1' } });
    mocks.getVnGeoBlockConfig.mockResolvedValue({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
      passes: [],
      seedAllowlist: [],
      effectiveAllowlist: [],
    });
    mocks.saveVnGeoBlockPasses.mockResolvedValue(true);
  });

  afterEach(() => {
    if (origSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = origSecret;
  });

  it('returns auth error when requireAdmin rejects', async () => {
    mocks.requireAdmin.mockResolvedValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await POST(makePostReq({ label: 'Test' }));
    expect(res.status).toBe(401);
  });

  it('POST validates payload with Zod and rejects invalid label or expiryDays', async () => {
    const emptyLabel = await POST(makePostReq({ label: '   ' }));
    expect(emptyLabel.status).toBe(400);

    const badExpiry = await POST(makePostReq({ label: 'Valid', expiryDays: 0 }));
    expect(badExpiry.status).toBe(400);
  });

  it('POST creates a signed pass, persists it, and returns 201 with redeemUrl', async () => {
    const res = await POST(makePostReq({ label: 'locnguyen - My Tho', expiryDays: 30 }));
    expect(res.status).toBe(201);
    expect(res.headers.get('cache-control')).toBe('no-store');

    const json = (await res.json()) as {
      pass: { id: string; label: string; expiresAt: string | null; revokedAt: string | null };
      redeemUrl: string;
    };
    expect(json.pass.label).toBe('locnguyen - My Tho');
    expect(json.pass.expiresAt).not.toBeNull();
    expect(json.pass.revokedAt).toBeNull();
    expect(json.redeemUrl).toContain(
      'https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/geo-bypass/redeem?token=',
    );
    expect(mocks.saveVnGeoBlockPasses).toHaveBeenCalledWith([json.pass], 'admin-otp-1');
  });

  it('POST supports never-expiring passes when expiryDays is null', async () => {
    const res = await POST(makePostReq({ label: 'Permanent Pass', expiryDays: null }));
    expect(res.status).toBe(201);
    const json = (await res.json()) as { pass: { expiresAt: string | null } };
    expect(json.pass.expiresAt).toBeNull();
  });

  it('POST returns 503 when signing secret or store is unavailable', async () => {
    delete process.env.BETTER_AUTH_SECRET;
    const noSecret = await POST(makePostReq({ label: 'No Secret' }));
    expect(noSecret.status).toBe(503);

    process.env.BETTER_AUTH_SECRET = 'admin-passes-test-secret-32-bytes';
    mocks.saveVnGeoBlockPasses.mockResolvedValueOnce(false);
    const noStore = await POST(makePostReq({ label: 'No Store' }));
    expect(noStore.status).toBe(503);
  });

  it('DELETE revokes an active pass, is idempotent if already revoked, and returns 404/400 on bad id', async () => {
    const missingId = await DELETE(makeDeleteReq());
    expect(missingId.status).toBe(400);

    const notFound = await DELETE(makeDeleteReq('does-not-exist'));
    expect(notFound.status).toBe(404);

    const activePass = {
      id: 'pass-revoke-1',
      label: 'Client A',
      createdAt: '2026-12-15T00:00:00.000Z',
      expiresAt: null,
      revokedAt: null,
    };
    mocks.getVnGeoBlockConfig.mockResolvedValueOnce({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
      passes: [activePass],
      seedAllowlist: [],
      effectiveAllowlist: [],
    });

    const revokeRes = await DELETE(makeDeleteReq('pass-revoke-1'));
    expect(revokeRes.status).toBe(200);
    const revokeJson = (await revokeRes.json()) as {
      ok: boolean;
      passes: Array<{ id: string; revokedAt: string | null }>;
    };
    expect(revokeJson.ok).toBe(true);
    expect(revokeJson.passes[0].revokedAt).not.toBeNull();
    expect(mocks.saveVnGeoBlockPasses).toHaveBeenCalledTimes(1);

    // Idempotent when already revoked
    mocks.getVnGeoBlockConfig.mockResolvedValueOnce({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
      passes: [{ ...activePass, revokedAt: '2026-12-15T05:00:00.000Z' }],
      seedAllowlist: [],
      effectiveAllowlist: [],
    });
    const idemRes = await DELETE(makeDeleteReq('pass-revoke-1'));
    expect(idemRes.status).toBe(200);
    expect(mocks.saveVnGeoBlockPasses).toHaveBeenCalledTimes(1);
  });
});
