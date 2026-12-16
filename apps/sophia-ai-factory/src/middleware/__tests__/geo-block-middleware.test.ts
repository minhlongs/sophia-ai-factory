import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../../middleware';
import { GEO_BLOCK_KV_KEY, resetVnGeoBlockCache } from '@/seed/security/geo-block-config';

describe('Middleware VN Geo-Block Integration', () => {
  const g = globalThis as Record<string, unknown>;

  beforeEach(() => {
    resetVnGeoBlockCache();
    g.KV_KV = {
      get: async (key: string) =>
        key === GEO_BLOCK_KV_KEY
          ? JSON.stringify({
              enabled: true,
              allowlist: [{ cidr: '14.161.22.0/24', label: 'Admin' }],
              blockAffiliateRedirects: false,
            })
          : null,
      put: async () => undefined,
    };
  });

  afterEach(() => {
    resetVnGeoBlockCache();
    delete g.KV_KV;
  });

  it('blocks non-allowlisted VN request through middleware with 403', async () => {
    const req = new NextRequest('http://localhost/vi/login', {
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const res = await proxy(req);
    expect(res.status).toBe(403);
  });

  it('allows whitelisted VN request through middleware', async () => {
    const req = new NextRequest('http://localhost/vi/login', {
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.22.10',
      },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
  });

  it('bypasses /api/webhooks/nowpayments even for non-allowlisted VN IP', async () => {
    const req = new NextRequest('http://localhost/api/webhooks/nowpayments', {
      method: 'POST',
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const res = await proxy(req);
    expect(res.status).not.toBe(403);
  });

  it('bypasses /api/track/Ab12Cd34 for VN IP when blockAffiliateRedirects is false and blocks with 403 when true', async () => {
    const allowedReq = new NextRequest('http://localhost/api/track/Ab12Cd34', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const allowedRes = await proxy(allowedReq);
    expect(allowedRes.status).not.toBe(403);
    expect(allowedRes.status).not.toBe(401);

    resetVnGeoBlockCache();
    g.KV_KV = {
      get: async (key: string) =>
        key === GEO_BLOCK_KV_KEY
          ? JSON.stringify({
              enabled: true,
              allowlist: [{ cidr: '14.161.22.0/24', label: 'Admin' }],
              blockAffiliateRedirects: true,
            })
          : null,
      put: async () => undefined,
    };

    const blockedReq = new NextRequest('http://localhost/api/track/Ab12Cd34', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const blockedRes = await proxy(blockedReq);
    expect(blockedRes.status).toBe(403);
  });
});
