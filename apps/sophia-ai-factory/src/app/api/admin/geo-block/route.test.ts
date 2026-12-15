import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { GET, PUT } from './route';

const mocks = vi.hoisted(() => ({
  requireAdminWithRecentAuth: vi.fn(),
  getVnGeoBlockConfig: vi.fn(),
  saveVnGeoBlockConfig: vi.fn(),
  parseSeedAllowlist: vi.fn(),
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdminWithRecentAuth: mocks.requireAdminWithRecentAuth,
}));

vi.mock('@/seed/security/geo-block-config', () => ({
  getVnGeoBlockConfig: mocks.getVnGeoBlockConfig,
  saveVnGeoBlockConfig: mocks.saveVnGeoBlockConfig,
  parseSeedAllowlist: mocks.parseSeedAllowlist,
}));

function makeReq(method: 'GET' | 'PUT', body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest('https://sophia.test/api/admin/geo-block', {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('/api/admin/geo-block', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminWithRecentAuth.mockResolvedValue({ user: { id: 'admin-1' } });
    mocks.parseSeedAllowlist.mockReturnValue(['113.190.1.1']);
    mocks.saveVnGeoBlockConfig.mockResolvedValue(true);
  });

  it('returns auth error response when admin check fails', async () => {
    mocks.requireAdminWithRecentAuth.mockResolvedValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await GET(makeReq('GET'));
    expect(res.status).toBe(401);
  });

  it('GET returns status with seedCount and caller IP evaluation without exposing raw seeds', async () => {
    mocks.getVnGeoBlockConfig.mockResolvedValue({
      enabled: true,
      allowlist: [{ cidr: '14.161.22.0/24', label: 'Office' }],
      blockAffiliateRedirects: false,
      seedAllowlist: ['113.190.1.1'],
      effectiveAllowlist: ['14.161.22.0/24', '113.190.1.1'],
    });

    const res = await GET(
      makeReq('GET', undefined, {
        'cf-connecting-ip': '14.161.22.50',
        'cf-ipcountry': 'VN',
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({
      enabled: true,
      allowlist: [{ cidr: '14.161.22.0/24', label: 'Office' }],
      seedCount: 1,
      blockAffiliateRedirects: false,
      currentIp: '14.161.22.50',
      currentCountry: 'VN',
      currentIpAllowed: true,
    });
    expect(json.seedAllowlist).toBeUndefined();
  });

  it('PUT rejects invalid CIDR entries with 400', async () => {
    const res = await PUT(
      makeReq('PUT', {
        enabled: false,
        allowlist: [{ cidr: '999.999.1.1' }],
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'INVALID_CIDR' });
  });

  it('PUT prevents self-lockout when enabling from VN without current IP in allowlist', async () => {
    const res = await PUT(
      makeReq(
        'PUT',
        { enabled: true, allowlist: [{ cidr: '14.161.22.0/24' }] },
        { 'cf-connecting-ip': '14.161.99.99', 'cf-ipcountry': 'VN' },
      ),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'SELF_LOCKOUT_PREVENTED' });
    expect(mocks.saveVnGeoBlockConfig).not.toHaveBeenCalled();
  });

  it('PUT auto-whitelists current VN IP when autoWhitelistCurrentIp is true', async () => {
    const res = await PUT(
      makeReq(
        'PUT',
        { enabled: true, allowlist: [], autoWhitelistCurrentIp: true },
        { 'cf-connecting-ip': '14.161.99.99', 'cf-ipcountry': 'VN' },
      ),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.enabled).toBe(true);
    expect(json.currentIpAllowed).toBe(true);
    expect(json.allowlist).toEqual([
      expect.objectContaining({ cidr: '14.161.99.99', label: 'Auto-added Admin IP' }),
    ]);
    expect(mocks.saveVnGeoBlockConfig).toHaveBeenCalledTimes(1);
  });

  it('PUT returns 503 when D1 config store is unavailable', async () => {
    mocks.saveVnGeoBlockConfig.mockResolvedValueOnce(false);
    const res = await PUT(
      makeReq(
        'PUT',
        { enabled: false, allowlist: [] },
        { 'cf-connecting-ip': '8.8.8.8', 'cf-ipcountry': 'US' },
      ),
    );
    expect(res.status).toBe(503);
  });
});
