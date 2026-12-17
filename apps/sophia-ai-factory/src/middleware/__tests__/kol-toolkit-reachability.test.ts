import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async () => await vi.importActual('next/server'));

import { NextRequest } from 'next/server';
import { GEO_BLOCK_KV_KEY, resetVnGeoBlockCache } from '@/seed/security/geo-block-config';

vi.mock('@/forest/middleware/rate-limiter', () => ({
  checkAuthRateLimit: vi.fn().mockResolvedValue(null),
  checkAdminRateLimit: vi.fn().mockResolvedValue(null),
}));

import { middleware } from '@/middleware';

describe('Middleware KOL toolkit /c/[slug] reachability', () => {
  const g = globalThis as Record<string, unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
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

  it('passes GET /c/alex-saas through without 307 redirect and attaches security headers', async () => {
    const req = new NextRequest('http://localhost/c/alex-saas', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.status).not.toBe(307);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
    expect(res.headers.get('content-security-policy')).toBeTruthy();
  });

  it('passes GET /c/alex-saas/md through without 307 redirect or /api/aeo/markdown rewrite even with Accept: text/markdown', async () => {
    const req = new NextRequest('http://localhost/c/alex-saas/md', {
      method: 'GET',
      headers: {
        accept: 'text/markdown, text/plain;q=0.9',
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.status).not.toBe(307);
    expect(res.headers.get('location')).toBeNull();
    const rewriteTarget = res.headers.get('x-middleware-rewrite');
    expect(rewriteTarget).toBeNull();
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });

  it('rewrites GET /c/alex-saas with Accept: text/markdown to /c/alex-saas/md instead of /api/aeo/markdown', async () => {
    const req = new NextRequest('http://localhost/c/alex-saas', {
      method: 'GET',
      headers: {
        accept: 'text/markdown',
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.status).not.toBe(307);
    const rewriteTarget = res.headers.get('x-middleware-rewrite');
    expect(rewriteTarget).toBe('http://localhost/c/alex-saas/md');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });

  it('rewrites GET /vi/c/alex-saas cleanly to /c/alex-saas without 307 redirect', async () => {
    const req = new NextRequest('http://localhost/vi/c/alex-saas', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'US',
        'cf-connecting-ip': '1.1.1.1',
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.status).not.toBe(307);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://localhost/c/alex-saas');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
  });

  it('bypasses VN geo-block for GET /c/alex-saas and GET /vi/c/alex-saas when blockAffiliateRedirects is false', async () => {
    const bareReq = new NextRequest('http://localhost/c/alex-saas', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const bareRes = await middleware(bareReq);
    expect(bareRes.status).toBe(200);
    expect(bareRes.status).not.toBe(403);

    const localeReq = new NextRequest('http://localhost/vi/c/alex-saas', {
      method: 'GET',
      headers: {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.88.10',
      },
    });
    const localeRes = await middleware(localeReq);
    expect(localeRes.status).toBe(200);
    expect(localeRes.status).not.toBe(403);
    expect(localeRes.headers.get('x-middleware-rewrite')).toBe('http://localhost/c/alex-saas');
  });
});
