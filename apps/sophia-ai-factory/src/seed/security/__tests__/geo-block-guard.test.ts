import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { enforceVnGeoBlock, isGeoBlockBypassedPath } from '../geo-block-guard';
import type { VnGeoBlockEffectiveConfig } from '../geo-block-config';
import {
  GEO_BYPASS_COOKIE_NAME,
  signGeoBypassToken,
  type GeoBlockPassEntry,
} from '../geo-block-pass';

const ENABLED_CONFIG: VnGeoBlockEffectiveConfig = {
  enabled: true,
  allowlist: [{ cidr: '14.161.22.0/24', label: 'Founder Office' }],
  blockAffiliateRedirects: false,
  passes: [],
  seedAllowlist: ['113.190.5.5'],
  effectiveAllowlist: ['14.161.22.0/24', '113.190.5.5'],
};

function makeRequest(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`https://sophia.test${path}`, { headers });
}

describe('geo-block-guard', () => {
  it('allows non-VN requests immediately', async () => {
    const req = makeRequest('/vi/dashboard', {
      'cf-ipcountry': 'US',
      'cf-connecting-ip': '1.1.1.1',
    });
    expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();
  });

  it('allows VN requests when geo-block is disabled', async () => {
    const req = makeRequest('/vi/dashboard', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    expect(await enforceVnGeoBlock(req, { ...ENABLED_CONFIG, enabled: false })).toBeNull();
  });

  it('blocks non-allowlisted VN page requests with 403 bilingual HTML and no-store', async () => {
    const req = makeRequest('/vi/dashboard', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    const res = await enforceVnGeoBlock(req, ENABLED_CONFIG);
    expect(res?.status).toBe(403);
    expect(res?.headers.get('cache-control')).toBe('no-store');
    expect(res?.headers.get('content-type')).toContain('text/html');
    const html = await res?.text();
    expect(html).toContain('GEO_BLOCKED_VN');
    expect(html).toContain('Hạn chế truy cập');
    expect(html).toContain('/api/geo-bypass/redeem?token=...');
    expect(html).toContain('sophia_geo_pass');
  });

  it('blocks non-allowlisted VN API requests with 403 JSON', async () => {
    const req = makeRequest('/api/campaigns', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    const res = await enforceVnGeoBlock(req, ENABLED_CONFIG);
    expect(res?.status).toBe(403);
    expect(res?.headers.get('cache-control')).toBe('no-store');
    expect(await res?.json()).toEqual({
      error: 'GEO_BLOCKED_VN',
      message: 'Access from this region is restricted.',
    });
  });

  it('allows VN requests matching cf-connecting-ip in allowlist or seed', async () => {
    const reqAllow = makeRequest('/vi/dashboard', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.22.42',
    });
    expect(await enforceVnGeoBlock(reqAllow, ENABLED_CONFIG)).toBeNull();

    const reqSeed = makeRequest('/api/campaigns', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '113.190.5.5',
    });
    expect(await enforceVnGeoBlock(reqSeed, ENABLED_CONFIG)).toBeNull();
  });

  it('NEVER trusts x-forwarded-for or x-real-ip for allowlist bypass', async () => {
    const req = makeRequest('/api/campaigns', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
      'x-forwarded-for': '14.161.22.42',
      'x-real-ip': '113.190.5.5',
    });
    const res = await enforceVnGeoBlock(req, ENABLED_CONFIG);
    expect(res?.status).toBe(403);
  });

  it('always bypasses mandatory health, webhook, cron, inngest, media, and static paths', async () => {
    const mandatoryPaths = [
      '/api/health',
      '/api/version',
      '/api/inngest',
      '/api/payos/ipn',
      '/api/cron/daily',
      '/api/webhooks/nowpayments',
      '/api/postback/clickbank',
      '/api/publishing/media',
      '/api/geo-bypass/redeem',
      '/_next/static/chunk.js',
      '/favicon.ico',
      '/robots.txt',
      '/sitemap.xml',
      '/llms.txt',
      '/llms-full.txt',
    ];

    for (const path of mandatoryPaths) {
      const req = makeRequest(path, {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.99.99',
      });
      expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();
    }

    expect(isGeoBlockBypassedPath('/llms.txt', true)).toBe(true);
    expect(isGeoBlockBypassedPath('/llms-full.txt', true)).toBe(true);
  });

  it('bypasses /api/r/* by default and blocks when blockAffiliateRedirects is true', async () => {
    expect(isGeoBlockBypassedPath('/api/r/abc123', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/api/r/abc123', true)).toBe(false);

    const req = makeRequest('/api/r/abc123', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();

    const blockedRes = await enforceVnGeoBlock(req, {
      ...ENABLED_CONFIG,
      blockAffiliateRedirects: true,
    });
    expect(blockedRes?.status).toBe(403);
  });

  it('bypasses exact 8-char Base62 /api/track/[id] by default and blocks when blockAffiliateRedirects is true', async () => {
    expect(isGeoBlockBypassedPath('/api/track/Ab12Cd34', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/api/track/Ab12Cd34', true)).toBe(false);
    expect(isGeoBlockBypassedPath('/api/track/short', false)).toBe(false);
    expect(isGeoBlockBypassedPath('/api/track/Ab12Cd34/extra', false)).toBe(false);
    expect(isGeoBlockBypassedPath('/api/track/Ab12-d34', false)).toBe(false);

    const req = makeRequest('/api/track/Ab12Cd34', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();

    const blockedRes = await enforceVnGeoBlock(req, {
      ...ENABLED_CONFIG,
      blockAffiliateRedirects: true,
    });
    expect(blockedRes?.status).toBe(403);
  });

  it('fails closed on path traversal and malformed percent-encoding attempts', async () => {
    const maliciousPaths = [
      '/api/webhooks/%2e%2e/campaigns',
      '/_next/%2e%2e/vi/dashboard',
      '/api/health/..',
      '/api/webhooks/%E0%A4%A',
    ];

    for (const path of maliciousPaths) {
      expect(isGeoBlockBypassedPath(path, false)).toBe(false);
    }

    const req = makeRequest('/api/webhooks/%2e%2e/campaigns', {
      'cf-ipcountry': 'VN',
      'cf-connecting-ip': '14.161.99.99',
    });
    const res = await enforceVnGeoBlock(req, ENABLED_CONFIG);
    expect(res?.status).toBe(403);
  });

  describe('geo-bypass pass cookie', () => {
    const origSecret = process.env.BETTER_AUTH_SECRET;
    const activePass: GeoBlockPassEntry = {
      id: 'pass-vn-001',
      label: 'locnguyen - My Tho',
      createdAt: '2026-12-15T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      revokedAt: null,
    };

    beforeEach(() => {
      process.env.BETTER_AUTH_SECRET = 'guard-test-hmac-secret-32-bytes';
    });

    afterEach(() => {
      if (origSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
      else process.env.BETTER_AUTH_SECRET = origSecret;
    });

    it('allows non-allowlisted VN visitor with a valid active sophia_geo_pass cookie', async () => {
      const token = await signGeoBypassToken(activePass.id);
      const req = makeRequest('/vi/dashboard', {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.99.99',
        cookie: `${GEO_BYPASS_COOKIE_NAME}=${token}`,
      });
      const res = await enforceVnGeoBlock(req, { ...ENABLED_CONFIG, passes: [activePass] });
      expect(res).toBeNull();
    });

    it('blocks VN visitor when sophia_geo_pass cookie is revoked or tampered', async () => {
      const token = await signGeoBypassToken(activePass.id);
      const req = makeRequest('/vi/dashboard', {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.99.99',
        cookie: `${GEO_BYPASS_COOKIE_NAME}=${token}`,
      });
      const revokedRes = await enforceVnGeoBlock(req, {
        ...ENABLED_CONFIG,
        passes: [{ ...activePass, revokedAt: '2026-12-15T12:00:00.000Z' }],
      });
      expect(revokedRes?.status).toBe(403);

      const tamperedReq = makeRequest('/vi/dashboard', {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.99.99',
        cookie: `${GEO_BYPASS_COOKIE_NAME}=pass-vn-001.${'0'.repeat(64)}`,
      });
      const tamperedRes = await enforceVnGeoBlock(tamperedReq, {
        ...ENABLED_CONFIG,
        passes: [activePass],
      });
      expect(tamperedRes?.status).toBe(403);
    });
  });

  describe('/api/mcp VN geo-block pass', () => {
    it('allows GET /api/mcp from non-allowlisted VN IP', async () => {
      const req = new NextRequest('https://sophia.test/api/mcp', {
        method: 'GET',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
        },
      });
      expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();
    });

    it('allows POST /api/mcp with Bearer Authorization header from non-allowlisted VN IP', async () => {
      const req = new NextRequest('https://sophia.test/api/mcp', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'Bearer sk_live_test_mcp_token_123',
        },
      });
      expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();

      const lowerBearerReq = new NextRequest('https://sophia.test/api/mcp', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'bearer sk_live_test_mcp_token_456',
        },
      });
      expect(await enforceVnGeoBlock(lowerBearerReq, ENABLED_CONFIG)).toBeNull();
    });

    it('blocks unauthenticated POST /api/mcp without valid Bearer token from VN IP', async () => {
      const noAuthReq = new NextRequest('https://sophia.test/api/mcp', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
        },
      });
      const noAuthRes = await enforceVnGeoBlock(noAuthReq, ENABLED_CONFIG);
      expect(noAuthRes?.status).toBe(403);
      expect(await noAuthRes?.json()).toEqual({
        error: 'GEO_BLOCKED_VN',
        message: 'Access from this region is restricted.',
      });

      const emptyBearerReq = new NextRequest('https://sophia.test/api/mcp', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'Bearer   ',
        },
      });
      expect((await enforceVnGeoBlock(emptyBearerReq, ENABLED_CONFIG))?.status).toBe(403);

      const basicAuthReq = new NextRequest('https://sophia.test/api/mcp', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'Basic dXNlcjpwYXNz',
        },
      });
      expect((await enforceVnGeoBlock(basicAuthReq, ENABLED_CONFIG))?.status).toBe(403);
    });

    it('does not bypass other API routes or traversal paths with Bearer Authorization', async () => {
      const otherApiReq = new NextRequest('https://sophia.test/api/campaigns', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'Bearer sk_live_test_mcp_token_123',
        },
      });
      expect((await enforceVnGeoBlock(otherApiReq, ENABLED_CONFIG))?.status).toBe(403);

      const traversalReq = new NextRequest('https://sophia.test/api/mcp/%2e%2e/campaigns', {
        method: 'POST',
        headers: {
          'cf-ipcountry': 'VN',
          'cf-connecting-ip': '14.161.99.99',
          authorization: 'Bearer sk_live_test_mcp_token_123',
        },
      });
      expect((await enforceVnGeoBlock(traversalReq, ENABLED_CONFIG))?.status).toBe(403);
    });
  });
});
