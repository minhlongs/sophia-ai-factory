import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { enforceVnGeoBlock, isGeoBlockBypassedPath } from '../geo-block-guard';
import type { VnGeoBlockEffectiveConfig } from '../geo-block-config';

const ENABLED_CONFIG: VnGeoBlockEffectiveConfig = {
  enabled: true,
  allowlist: [{ cidr: '14.161.22.0/24', label: 'Founder Office' }],
  blockAffiliateRedirects: false,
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
      '/_next/static/chunk.js',
      '/favicon.ico',
      '/robots.txt',
      '/sitemap.xml',
    ];

    for (const path of mandatoryPaths) {
      const req = makeRequest(path, {
        'cf-ipcountry': 'VN',
        'cf-connecting-ip': '14.161.99.99',
      });
      expect(await enforceVnGeoBlock(req, ENABLED_CONFIG)).toBeNull();
    }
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
});
