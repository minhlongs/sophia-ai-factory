import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, resolveSafeNextPath } from './route';
import { GEO_BYPASS_COOKIE_NAME, signGeoBypassToken } from '@/seed/security/geo-block-pass';

const mocks = vi.hoisted(() => ({
  getVnGeoBlockConfig: vi.fn(),
}));

vi.mock('@/seed/security/geo-block-config', () => ({
  getVnGeoBlockConfig: mocks.getVnGeoBlockConfig,
}));

const ACTIVE_PASS = {
  id: 'pass-redeem-1',
  label: 'locnguyen - My Tho',
  createdAt: '2026-12-15T00:00:00.000Z',
  expiresAt: '2099-01-01T00:00:00.000Z',
  revokedAt: null,
};

describe('GET /api/geo-bypass/redeem', () => {
  const origSecret = process.env.BETTER_AUTH_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.BETTER_AUTH_SECRET = 'redeem-route-test-secret-32-bytes';
    mocks.getVnGeoBlockConfig.mockResolvedValue({
      enabled: true,
      allowlist: [],
      blockAffiliateRedirects: false,
      passes: [ACTIVE_PASS],
      seedAllowlist: [],
      effectiveAllowlist: [],
    });
  });

  afterEach(() => {
    if (origSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = origSecret;
  });

  it('sets HttpOnly Secure SameSite=Lax cookie and redirects to /vi/login by default', async () => {
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    const req = new NextRequest(
      `https://sophia.test/api/geo-bypass/redeem?token=${encodeURIComponent(token)}`,
    );
    const cookieSetSpy = vi.spyOn(Map.prototype, 'set');

    const res = await GET(req);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://sophia.test/vi/login');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.cookies.get(GEO_BYPASS_COOKIE_NAME)).toBe(token);
    expect(cookieSetSpy).toHaveBeenCalledWith(
      GEO_BYPASS_COOKIE_NAME,
      token,
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: expect.any(Number),
      }),
    );
    expect(mocks.getVnGeoBlockConfig).toHaveBeenCalledWith({ bypassCache: true });
    cookieSetSpy.mockRestore();
  });

  it('allows safe relative next path and rejects open-redirect attempts', async () => {
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    const safeReq = new NextRequest(
      `https://sophia.test/api/geo-bypass/redeem?token=${encodeURIComponent(token)}&next=%2Fen%2Fdashboard%3Ftab%3D1`,
    );
    const safeRes = await GET(safeReq);
    expect(safeRes.status).toBe(302);
    expect(safeRes.headers.get('location')).toBe('https://sophia.test/en/dashboard?tab=1');

    expect(resolveSafeNextPath('//evil.com/phish')).toBe('/vi/login');
    expect(resolveSafeNextPath('https://evil.com')).toBe('/vi/login');
    expect(resolveSafeNextPath('/\\evil.com')).toBe('/vi/login');
    expect(resolveSafeNextPath('/.//evil.com')).toBe('/vi/login');
    expect(resolveSafeNextPath('/foo/..//evil.com')).toBe('/vi/login');
    expect(resolveSafeNextPath('/%2e//evil.com')).toBe('/vi/login');
    expect(resolveSafeNextPath('/vi/login\r\nSet-Cookie: a=b')).toBe('/vi/login');
    expect(resolveSafeNextPath('/vi/login\u0007bell')).toBe('/vi/login');
    expect(resolveSafeNextPath('/vi/login\u007fdel')).toBe('/vi/login');
    expect(resolveSafeNextPath(null)).toBe('/vi/login');
  });

  it('rejects missing and syntactically malformed tokens before reading D1 config', async () => {
    const missingRes = await GET(new NextRequest('https://sophia.test/api/geo-bypass/redeem'));
    expect(missingRes.status).toBe(403);
    expect(missingRes.headers.get('cache-control')).toBe('no-store');
    expect(missingRes.headers.get('content-type')).toContain('text/html');
    const html = await missingRes.text();
    expect(html).toContain('INVALID_GEO_PASS');
    expect(html).toContain('Liên kết không hợp lệ');

    const badTokenRes = await GET(
      new NextRequest('https://sophia.test/api/geo-bypass/redeem?token=bad.token', {
        headers: { accept: 'application/json' },
      }),
    );
    expect(badTokenRes.status).toBe(403);
    expect(badTokenRes.headers.get('cache-control')).toBe('no-store');
    expect(await badTokenRes.json()).toMatchObject({ error: 'INVALID_GEO_PASS' });
    expect(mocks.getVnGeoBlockConfig).not.toHaveBeenCalled();

    // Syntactically valid but unknown/tampered token hits D1 and returns 403
    const fakeHexRes = await GET(
      new NextRequest(
        `https://sophia.test/api/geo-bypass/redeem?token=pass-redeem-1.${'0'.repeat(64)}`,
        { headers: { accept: 'application/json' } },
      ),
    );
    expect(fakeHexRes.status).toBe(403);
    expect(mocks.getVnGeoBlockConfig).toHaveBeenCalledTimes(1);
  });
});
