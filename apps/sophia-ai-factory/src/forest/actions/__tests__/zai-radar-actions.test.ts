/**
 * ZAi Radar Server Actions — Vitest Suite
 *
 * Verifies authentication, zero BYOK key leakage, 7-day D1 cache hit,
 * BYOK LLM hook synthesis with deterministic fallback, and human-approved tenant CRM.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  dismissTenantZaiDealAction,
  listZaiRadarCatalogAction,
  probeSaasDomainWithByokAction,
  reauditMasterCatalogDealAction,
  restoreTenantZaiDealsAction,
  saveTenantZaiDealAction,
} from '../zai-radar-actions';
import {
  loadWorkspaceEmpiricalEpcByDomain,
  normalizeEmpiricalDomain,
  resolveEmpiricalStatsForDomain,
} from '../zai-empirical-epc-overlay';
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar';
import type { D1Database } from '@/seed/db/client';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetD1 = vi.fn();
const mockGetUserTier = vi.fn();
const mockLookupUserApiKey = vi.fn();
const mockFetchRejectRedirects = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));
vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));
vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => mockGetUserTier(...args),
}));
vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: (...args: unknown[]) => mockLookupUserApiKey(...args),
}));
vi.mock('@/seed/security/fetch-reject-redirects', () => ({
  fetchRejectRedirects: (...args: unknown[]) => mockFetchRejectRedirects(...args),
}));

function makeMockD1() {
  const store = new Map<string, string>();
  return {
    store,
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          params = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('SELECT value FROM tenant_settings')) {
            const [tenantId, ns] = params as [string, string];
            const val = store.get(`${tenantId}::${ns}`);
            return (val ? { value: val } : null) as T | null;
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO tenant_settings')) {
            const [, tenantId, ns, val] = params as [string, string, string, string];
            store.set(`${tenantId}::${ns}`, val);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
}

describe('zai-radar-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', (...args: unknown[]) => mockFetchRejectRedirects(...args));
    mockGetCurrentUser.mockResolvedValue({ id: 'usr_1', email: 'ceo@example.com' });
    mockResolveOrgId.mockResolvedValue('org_ws_1');
    mockGetUserTier.mockResolvedValue('BASIC');
    mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects unauthenticated callers on all 3 actions', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const listRes = await listZaiRadarCatalogAction();
    const probeRes = await probeSaasDomainWithByokAction({ url: 'https://framer.com' });
    const saveRes = await saveTenantZaiDealAction({ dealSlugOrDomain: 'heygen' });

    expect(listRes.success).toBe(false);
    expect(listRes.error).toBe('UNAUTHORIZED');
    expect(probeRes.success).toBe(false);
    expect(probeRes.error).toBe('UNAUTHORIZED');
    expect(saveRes.success).toBe(false);
    expect(saveRes.error).toBe('UNAUTHORIZED');
  });

  it('lists 24 verified direct-brand deals and reports hasByokLlmKey without exposing raw key', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'FOUND', key: 'sk-or-secret-never-leak' });

    const res = await listZaiRadarCatalogAction();
    expect(res.success).toBe(true);
    expect(res.data?.verifiedDeals).toHaveLength(24);
    expect(res.data?.hasByokLlmKey).toBe(true);
    expect(JSON.stringify(res)).not.toContain('sk-or-secret-never-leak');
  });

  it('probes a SaaS domain, synthesizes BYOK hook, caches in D1, and serves 2nd call from cache', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'sk-or-byok-key' });

    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      if (url.includes('openrouter.ai')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    hookAngleVi: 'Hook Tôn Tử BYOK dành riêng cho PulseCRM 30% recurring.',
                    hookAngleEn: 'BYOK Sun Tzu hook grounded in PulseCRM 30% recurring.',
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>PulseCRM</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>30% recurring commission, 90-day cookie, $59/mo.</p></html>',
        { status: 200 },
      );
    });

    const first = await probeSaasDomainWithByokAction({ url: 'https://pulsecrm.example', locale: 'vi' });
    expect(first.success).toBe(true);
    expect(first.data?.cacheHit).toBe(false);
    expect(first.data?.usedByokLlm).toBe(true);
    expect(first.data?.deal.hookAngleVi).toContain('Hook Tôn Tử BYOK');
    expect(JSON.stringify(first)).not.toContain('sk-or-byok-key');

    // Second call must hit 7-day D1 cache with 0 outbound fetches and MUST NOT leak Tenant A's BYOK hook
    mockFetchRejectRedirects.mockClear();
    const second = await probeSaasDomainWithByokAction({ url: 'https://pulsecrm.example', locale: 'vi' });
    expect(second.success).toBe(true);
    expect(second.data?.cacheHit).toBe(true);
    expect(second.data?.deal.hookAngleVi).not.toContain('Hook Tôn Tử BYOK');
    expect(mockFetchRejectRedirects).not.toHaveBeenCalled();
  });

  it('rejects javascript: and private-IP URLs in customDeal and fails closed when db is null', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    const xssRes = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'evil.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'evil',
        domain: 'evil.example',
        evidenceUrl: 'javascript:alert(1)',
      },
      approveForCampaign: true,
    });
    expect(xssRes.success).toBe(false);
    expect(xssRes.code).toBe('VALIDATION_ERROR');

    mockGetD1.mockResolvedValue(null);
    const noDbRes = await saveTenantZaiDealAction({
      dealSlugOrDomain: ZAI_VERIFIED_DEALS[0].slug,
      approveForCampaign: true,
    });
    expect(noDbRes.success).toBe(false);
    expect(noDbRes.code).toBe('STORE_UNAVAILABLE');
  });

  it('saves and human-approves a deal in the authenticated tenant CRM', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    const res = await saveTenantZaiDealAction({
      dealSlugOrDomain: ZAI_VERIFIED_DEALS[0].slug,
      approveForCampaign: true,
    });

    expect(res.success).toBe(true);
    expect(res.data?.entry.status).toBe('approved_for_campaign');
    expect(res.data?.entry.humanApprovedByUserId).toBe('usr_1');
    expect(res.data?.entry.humanApprovedAtIso).toBeTruthy();
    expect(res.data?.tenantCrmEntries).toHaveLength(1);
  });

  it('uses Anthropic BYOK fallback, handles org-resolve error, and saves without approval', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockRejectedValueOnce(new Error('org lookup timeout'));
    mockLookupUserApiKey
      .mockResolvedValueOnce({ status: 'NOT_CONFIGURED' })
      .mockResolvedValueOnce({ status: 'FOUND', key: 'sk-ant-byok-secret' });

    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      if (url.includes('api.anthropic.com')) {
        return new Response(
          JSON.stringify({
            content: [
              {
                text: JSON.stringify({
                  hookAngleVi: 'Hook Anthropic BYOK cực sắc cho MetricFlow 30% recurring.',
                  hookAngleEn: 'Anthropic BYOK Sun Tzu hook for MetricFlow 30% recurring.',
                }),
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>MetricFlow</title><p>30% recurring commission, 60-day cookie, $49/mo.</p></html>',
        { status: 200 },
      );
    });

    const probe = await probeSaasDomainWithByokAction({ url: 'https://metricflow.example', locale: 'en' });
    expect(probe.success).toBe(true);
    expect(probe.data?.usedByokLlm).toBe(true);
    expect(probe.data?.deal.hookAngleEn).toContain('Anthropic BYOK');
    expect(JSON.stringify(probe)).not.toContain('sk-ant-byok-secret');

    const saved = await saveTenantZaiDealAction({
      dealSlugOrDomain: ZAI_VERIFIED_DEALS[0].slug,
      approveForCampaign: false,
    });
    expect(saved.success).toBe(true);
    expect(saved.data?.entry.status).toBe('saved');
    expect(saved.data?.entry.humanApprovedByUserId).toBeUndefined();
  });

  it('falls back gracefully when BYOK LLM returns 401, 429, 500, invalid JSON, or throws', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'sk-or-test' });

    const cases: Array<{ domain: string; llmResponse: () => Promise<Response> }> = [
      { domain: 'err401.example', llmResponse: async () => new Response('unauthorized', { status: 401 }) },
      { domain: 'err429.example', llmResponse: async () => new Response('rate limit', { status: 429 }) },
      { domain: 'err500.example', llmResponse: async () => new Response('server err', { status: 500 }) },
      {
        domain: 'badjson.example',
        llmResponse: async () =>
          new Response(JSON.stringify({ choices: [{ message: { content: 'not json at all' } }] }), {
            status: 200,
          }),
      },
      {
        domain: 'shortjson.example',
        llmResponse: async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: JSON.stringify({ hookAngleVi: 'short', hookAngleEn: 'no' }) } }],
            }),
            { status: 200 },
          ),
      },
      {
        domain: 'throwllm.example',
        llmResponse: async () => {
          throw new Error('network reset');
        },
      },
    ];

    for (const [idx, tc] of cases.entries()) {
      mockResolveOrgId.mockResolvedValue(`org_fallback_${idx}`);
      mockFetchRejectRedirects.mockImplementation(async (url: string) => {
        if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
        if (url.includes('openrouter.ai')) return tc.llmResponse();
        return new Response(
          `<html><title>${tc.domain}</title><p>25% recurring commission, $39/mo.</p></html>`,
          { status: 200 },
        );
      });

      const res = await probeSaasDomainWithByokAction({ url: `https://${tc.domain}` });
      expect(res.success).toBe(true);
      expect(res.data?.usedByokLlm).toBe(false);
    }
  });

  it('delegates to ZAI_EDGE_WORKER_URL when configured and falls back on worker error', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    const prevWorkerUrl = process.env.ZAI_EDGE_WORKER_URL;
    process.env.ZAI_EDGE_WORKER_URL = 'https://zai-edge.example.com';

    try {
      const delegatedDeal = {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'delegated-saas',
        domain: 'delegated.example',
      };

      mockFetchRejectRedirects.mockResolvedValueOnce(
        new Response(JSON.stringify({ deal: delegatedDeal }), { status: 200 }),
      );
      const okRes = await probeSaasDomainWithByokAction({ url: 'https://delegated.example' });
      expect(okRes.success).toBe(true);
      expect(okRes.data?.deal.slug).toBe('delegated-saas');

      // Non-OK edge worker response falls back to local probe
      mockFetchRejectRedirects.mockImplementation(async (url: string) => {
        if (url.includes('zai-edge.example.com')) return new Response('bad gateway', { status: 502 });
        if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
        return new Response('<html><title>FallbackSaaS</title><p>30% recurring, $49/mo.</p></html>', {
          status: 200,
        });
      });
      const fallbackRes = await probeSaasDomainWithByokAction({ url: 'https://fallback-edge.example' });
      expect(fallbackRes.success).toBe(true);
      expect(fallbackRes.data?.deal.domain).toBe('fallback-edge.example');

      // Throwing edge worker falls back cleanly
      mockFetchRejectRedirects.mockImplementation(async (url: string) => {
        if (url.includes('zai-edge.example.com')) throw new Error('worker timeout');
        if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
        return new Response('<html><title>ThrowEdge</title><p>20% recurring, $29/mo.</p></html>', {
          status: 200,
        });
      });
      const throwFallbackRes = await probeSaasDomainWithByokAction({ url: 'https://throw-edge.example' });
      expect(throwFallbackRes.success).toBe(true);
    } finally {
      if (prevWorkerUrl === undefined) {
        delete process.env.ZAI_EDGE_WORKER_URL;
      } else {
        process.env.ZAI_EDGE_WORKER_URL = prevWorkerUrl;
      }
    }
  });

  it('handles validation errors, SSRF rejection, NOT_FOUND, and internal errors across actions', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    const shortUrl = await probeSaasDomainWithByokAction({ url: 'x' });
    expect(shortUrl.success).toBe(false);
    expect(shortUrl.code).toBe('ZAI_INVALID_URL');

    const ssrfUrl = await probeSaasDomainWithByokAction({ url: 'http://127.0.0.1/admin' });
    expect(ssrfUrl.success).toBe(false);

    const notFound = await saveTenantZaiDealAction({ dealSlugOrDomain: 'non-existent-slug-xyz' });
    expect(notFound.success).toBe(false);
    expect(notFound.code).toBe('NOT_FOUND');

    mockGetCurrentUser.mockRejectedValueOnce(new Error('session crash'));
    const listErr = await listZaiRadarCatalogAction();
    expect(listErr.success).toBe(false);
    expect(listErr.code).toBe('INTERNAL_ERROR');

    mockGetCurrentUser.mockRejectedValueOnce(new Error('probe crash'));
    const probeErr = await probeSaasDomainWithByokAction({ url: 'https://crash.example' });
    expect(probeErr.success).toBe(false);
    expect(probeErr.code).toBe('ZAI_FETCH_FAILED');

    mockGetCurrentUser.mockRejectedValueOnce(new Error('save crash'));
    const saveErr = await saveTenantZaiDealAction({ dealSlugOrDomain: ZAI_VERIFIED_DEALS[0].slug });
    expect(saveErr.success).toBe(false);
    expect(saveErr.code).toBe('INTERNAL_ERROR');
  });

  it('resolves 1-Key FAL_KEY for catalog & fal-ai/any-llm hook synthesis with zero key leakage', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockResolveOrgId.mockResolvedValue('org_fal_1key_ok');
    mockLookupUserApiKey.mockImplementation(async (_uid: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal-key-secret-do-not-leak' };
      return { status: 'NOT_CONFIGURED' };
    });

    const catalog = await listZaiRadarCatalogAction();
    expect(catalog.success).toBe(true);
    expect(catalog.data?.hasByokLlmKey).toBe(true);
    expect(JSON.stringify(catalog)).not.toContain('fal-key-secret-do-not-leak');

    let capturedEndpoint = '';
    let capturedAuth = '';
    let capturedBody: Record<string, unknown> = {};

    mockFetchRejectRedirects.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      if (url === 'https://fal.run/fal-ai/any-llm') {
        capturedEndpoint = url;
        capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
        capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            output: JSON.stringify({
              hookAngleVi: 'Hook FAL-RTK thực chiến cho VoiceStack 25% recurring.',
              hookAngleEn: 'FAL-RTK evidence hook grounded in VoiceStack 25% recurring.',
            }),
          }),
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>VoiceStack</title><p>25% recurring commission, 60-day cookie, $49/mo.</p></html>',
        { status: 200 },
      );
    });

    const probe = await probeSaasDomainWithByokAction({ url: 'https://voicestack.example', locale: 'en' });
    expect(probe.success).toBe(true);
    expect(probe.data?.usedByokLlm).toBe(true);
    expect(probe.data?.deal.hookAngleEn).toContain('FAL-RTK evidence hook');
    expect(capturedEndpoint).toBe('https://fal.run/fal-ai/any-llm');
    expect(capturedAuth).toBe('Key fal-key-secret-do-not-leak');
    expect(capturedBody.model).toBe('openai/gpt-4o-mini');
    expect(capturedBody.temperature).toBe(0.25);
    expect(Number(capturedBody.max_tokens)).toBeLessThanOrEqual(180);
    expect(JSON.stringify(probe)).not.toContain('fal-key-secret-do-not-leak');

    // Also verify fallback choices[0].message.content parsing for fal-ai
    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      if (url === 'https://fal.run/fal-ai/any-llm') {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    hookAngleVi: 'Hook FAL choices fallback cho ClipEngine 30% recurring.',
                    hookAngleEn: 'FAL choices fallback hook for ClipEngine 30% recurring.',
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>ClipEngine</title><p>30% recurring commission, $39/mo.</p></html>',
        { status: 200 },
      );
    });

    const probeChoices = await probeSaasDomainWithByokAction({ url: 'https://clipengine.example' });
    expect(probeChoices.success).toBe(true);
    expect(probeChoices.data?.usedByokLlm).toBe(true);
    expect(probeChoices.data?.deal.hookAngleEn).toContain('FAL choices fallback');
  });

  it('falls back cleanly when fal-ai returns 401/429/500 or throws and trips circuit breaker on 401', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    mockLookupUserApiKey.mockImplementation(async (_uid: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal-key-err-test' };
      return { status: 'NOT_CONFIGURED' };
    });

    const cases: Array<{ domain: string; org: string; llmResponse: () => Promise<Response> }> = [
      {
        domain: 'fal401.example',
        org: 'org_fal_401',
        llmResponse: async () => new Response('unauthorized', { status: 401 }),
      },
      {
        domain: 'fal429.example',
        org: 'org_fal_429',
        llmResponse: async () => new Response('rate limit', { status: 429 }),
      },
      {
        domain: 'fal500.example',
        org: 'org_fal_500',
        llmResponse: async () => new Response('server error', { status: 500 }),
      },
      {
        domain: 'falthrow.example',
        org: 'org_fal_throw',
        llmResponse: async () => {
          throw new Error('fal network drop');
        },
      },
    ];

    for (const tc of cases) {
      mockResolveOrgId.mockResolvedValue(tc.org);
      mockFetchRejectRedirects.mockImplementation(async (url: string) => {
        if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
        if (url === 'https://fal.run/fal-ai/any-llm') return tc.llmResponse();
        return new Response(
          `<html><title>${tc.domain}</title><p>25% recurring commission, $29/mo.</p></html>`,
          { status: 200 },
        );
      });

      const res = await probeSaasDomainWithByokAction({ url: `https://${tc.domain}` });
      expect(res.success).toBe(true);
      expect(res.data?.usedByokLlm).toBe(false);
      expect(JSON.stringify(res)).not.toContain('fal-key-err-test');
    }

    // Circuit breaker for org_fal_401 opened on 401 AUTH_FAILURE — next call must skip fal-ai fetch
    mockResolveOrgId.mockResolvedValue('org_fal_401');
    let falCalledAfterOpen = false;
    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      if (url === 'https://fal.run/fal-ai/any-llm') {
        falCalledAfterOpen = true;
        return new Response('should not be called', { status: 200 });
      }
      return new Response('<html><title>AfterOpen</title><p>30% recurring, $49/mo.</p></html>', {
        status: 200,
      });
    });
    const afterOpen = await probeSaasDomainWithByokAction({ url: 'https://afteropen.example' });
    expect(afterOpen.success).toBe(true);
    expect(afterOpen.data?.usedByokLlm).toBe(false);
    expect(falCalledAfterOpen).toBe(false);
  });

  it('accepts forward-compatible optional Tree 9A fields in customDeal and rejects unsafe landing paths', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    const validForwardCompat = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'future-9a.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'future-9a',
        domain: 'future-9a.example',
        recommendedLandingPath: '/pricing?via=sophia',
        matchedSignatures: ['firstpromoter.com/fpr.js'],
        breakEvenViews4Beat: 1200,
        recommendedProbeTier: 'tier1_fal_4beat',
        hookPack: {
          priceSwitchVi: 'Hook VI',
          priceSwitchEn: 'Hook EN',
          workflowProofVi: 'Proof VI',
          workflowProofEn: 'Proof EN',
          zeroRiskTrialVi: 'Trial VI',
          zeroRiskTrialEn: 'Trial EN',
        },
        empiricalStats: {
          clicks: 42,
          conversions: 3,
          revenueUsd: 189.5,
          epcUsd: 4.51,
          autoPauseRecommended: false,
        },
        safetyShield: {
          shieldCeilingPct: 95.5,
          shieldScorePct: 91.5,
          signupUrlProbed: 'https://app.future-9a.example/signup',
          signupTrackingIntact: true,
          firstPartyRootCookieDetected: true,
          effectiveIosCookieDays: 60,
          oauthReferralDropRisk: false,
          partnerBoundCouponProtected: true,
          predatoryClausesDetected: [],
          vendorLivenessVerified: true,
          tosBehindAuthWall: false,
        },
      },
      approveForCampaign: false,
    });
    expect(validForwardCompat.success).toBe(true);
    // Client-supplied empiricalStats must be stripped before persisting into tenant CRM
    expect(
      (validForwardCompat.data?.entry.deal as { empiricalStats?: unknown })?.empiricalStats,
    ).toBeUndefined();
    expect(validForwardCompat.data?.entry.deal.safetyShield?.shieldScorePct).toBe(91.5);
    expect(validForwardCompat.data?.entry.deal.safetyShield?.shieldCeilingPct).toBe(95.5);

    const badShieldSsrf = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'bad-shield-ssrf.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'bad-shield-ssrf',
        domain: 'bad-shield-ssrf.example',
        safetyShield: {
          shieldCeilingPct: 95.5,
          shieldScorePct: 80,
          signupUrlProbed: 'https://127.0.0.1/signup',
          signupTrackingIntact: true,
          firstPartyRootCookieDetected: true,
          effectiveIosCookieDays: 60,
          oauthReferralDropRisk: false,
          partnerBoundCouponProtected: false,
          predatoryClausesDetected: [],
          vendorLivenessVerified: true,
          tosBehindAuthWall: false,
        },
      },
    });
    expect(badShieldSsrf.success).toBe(false);

    const badShieldScore = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'bad-shield-score.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'bad-shield-score',
        domain: 'bad-shield-score.example',
        safetyShield: {
          shieldCeilingPct: 95.5,
          shieldScorePct: 96,
          signupUrlProbed: null,
          signupTrackingIntact: true,
          firstPartyRootCookieDetected: true,
          effectiveIosCookieDays: 60,
          oauthReferralDropRisk: false,
          partnerBoundCouponProtected: false,
          predatoryClausesDetected: [],
          vendorLivenessVerified: true,
          tosBehindAuthWall: false,
        },
      },
    });
    expect(badShieldScore.success).toBe(false);

    const unsafeLandingPaths = [
      'javascript:alert(1)',
      'java\tscript:alert(1)',
      '//127.0.0.1/secret',
      '//evil.example/phish',
      'https://127.0.0.1/secret',
      'file:///etc/passwd',
    ];
    for (const [idx, badPath] of unsafeLandingPaths.entries()) {
      const res = await saveTenantZaiDealAction({
        dealSlugOrDomain: `unsafe-9a-${idx}.example`,
        customDeal: {
          ...ZAI_VERIFIED_DEALS[0],
          slug: `unsafe-9a-${idx}`,
          domain: `unsafe-9a-${idx}.example`,
          recommendedLandingPath: badPath,
        } as typeof ZAI_VERIFIED_DEALS[0],
      });
      expect(res.success).toBe(false);
      expect(res.code).toBe('VALIDATION_ERROR');
    }
  });

  it('overlays workspace empirical EPC telemetry onto catalog deals and flags autoPauseRecommended', async () => {
    const firstDeal = ZAI_VERIFIED_DEALS[0];
    const secondDeal = ZAI_VERIFIED_DEALS[1];
    const baseDb = makeMockD1();
    const empiricalRows = [
      {
        destination_url: `https://try.${firstDeal.domain}/signup?via=sophia`,
        clicks: 20,
        conversions: 2,
        revenue_usd: 90,
      },
      {
        destination_url: `https://www.${firstDeal.domain}/pricing`,
        clicks: 5,
        conversions: 1,
        revenue_usd: 35,
      },
      {
        destination_url: `https://${secondDeal.domain}/?ref=test`,
        clicks: 35,
        conversions: 0,
        revenue_usd: 0,
      },
      {
        destination_url: 'https://zero-activity.example/go',
        clicks: 0,
        conversions: 0,
        revenue_usd: 0,
      },
      {
        destination_url: 'not-a-valid-host',
        clicks: 10,
        conversions: 0,
        revenue_usd: 0,
      },
    ];

    const dbWithTracking = {
      ...baseDb,
      prepare(sql: string) {
        const baseStmt = baseDb.prepare(sql);
        return {
          ...baseStmt,
          bind(...args: unknown[]) {
            baseStmt.bind(...args);
            return this;
          },
          async all<T>() {
            if (sql.includes('FROM tracking_links')) {
              return { results: empiricalRows as T[] };
            }
            return { results: [] as T[] };
          },
        };
      },
    };

    mockGetD1.mockResolvedValue(dbWithTracking);
    // Save firstDeal into tenant CRM so we verify CRM entries also receive empiricalStats
    await saveTenantZaiDealAction({ dealSlugOrDomain: firstDeal.slug, approveForCampaign: true });

    const res = await listZaiRadarCatalogAction();
    expect(res.success).toBe(true);
    expect(res.data?.verifiedDeals).toHaveLength(24);

    const deal0 = res.data?.verifiedDeals.find((d) => d.slug === firstDeal.slug);
    expect(deal0?.empiricalStats).toEqual({
      clicks: 25,
      conversions: 3,
      revenueUsd: 125,
      epcUsd: 5,
      autoPauseRecommended: false,
    });

    const deal1 = res.data?.verifiedDeals.find((d) => d.slug === secondDeal.slug);
    expect(deal1?.empiricalStats).toEqual({
      clicks: 35,
      conversions: 0,
      revenueUsd: 0,
      epcUsd: 0,
      autoPauseRecommended: true,
    });

    const dealUnmatched = res.data?.verifiedDeals.find((d) => d.slug === ZAI_VERIFIED_DEALS[2].slug);
    expect(dealUnmatched?.empiricalStats).toBeUndefined();

    expect(res.data?.tenantCrmEntries[0]?.deal.empiricalStats?.epcUsd).toBe(5);
    expect(res.data?.workspaceEmpiricalByDomain?.[firstDeal.domain]?.clicks).toBe(25);
    expect(res.data?.workspaceEmpiricalByDomain?.[secondDeal.domain]?.autoPauseRecommended).toBe(true);
    expect(res.data?.workspaceEmpiricalByDomain?.['zero-activity.example']).toBeUndefined();
  });

  it('loadWorkspaceEmpiricalEpcByDomain & helpers fail open cleanly on null/minimal/throwing D1', async () => {
    expect(await loadWorkspaceEmpiricalEpcByDomain(null, 'org_1')).toEqual(new Map());
    expect(await loadWorkspaceEmpiricalEpcByDomain({} as D1Database, 'org_1')).toEqual(new Map());

    const throwingDb = {
      prepare() {
        return {
          bind() {
            return {
              async all() {
                throw new Error('no such table: tracking_links');
              },
            };
          },
        };
      },
    } as unknown as D1Database;
    expect(await loadWorkspaceEmpiricalEpcByDomain(throwingDb, 'org_1')).toEqual(new Map());

    expect(normalizeEmpiricalDomain('https://try.elevenlabs.io/abc')).toBe('elevenlabs.io');
    expect(normalizeEmpiricalDomain('https://www.heygen.com/pricing')).toBe('heygen.com');
    expect(normalizeEmpiricalDomain('https://go.brand.co.uk/deal')).toBe('brand.co.uk');
    expect(normalizeEmpiricalDomain('https://try.co.uk/deal')).toBe('try.co.uk');
    expect(normalizeEmpiricalDomain('example.com:8080/path')).toBe('example.com');
    expect(normalizeEmpiricalDomain('javascript:alert(document.domain)')).toBeNull();
    expect(normalizeEmpiricalDomain('.a')).toBeNull();
    expect(normalizeEmpiricalDomain('')).toBeNull();
    expect(normalizeEmpiricalDomain('http://[::1')).toBeNull();

    const subMap = new Map([
      [
        'custom.acme.io',
        { clicks: 30, conversions: 0, revenueUsd: 0, epcUsd: 0, autoPauseRecommended: true },
      ],
    ]);
    expect(resolveEmpiricalStatsForDomain(subMap, 'acme.io')).toEqual({
      clicks: 30,
      conversions: 0,
      revenueUsd: 0,
      epcUsd: 0,
      autoPauseRecommended: true,
    });
    expect(resolveEmpiricalStatsForDomain(new Map(), 'acme.io')).toBeUndefined();
  });

  it('dismisses, undoes, restores all, returns dismissedDomains in catalog, and auto-restores on explicit save', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);
    const dealA = ZAI_VERIFIED_DEALS[0];
    const dealB = ZAI_VERIFIED_DEALS[1];

    // Unauthenticated callers rejected
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const unauthDismiss = await dismissTenantZaiDealAction({ domainOrSlug: dealA.domain });
    expect(unauthDismiss.success).toBe(false);
    expect(unauthDismiss.code).toBe('UNAUTHORIZED');

    mockGetCurrentUser.mockResolvedValueOnce(null);
    const unauthRestore = await restoreTenantZaiDealsAction();
    expect(unauthRestore.success).toBe(false);
    expect(unauthRestore.code).toBe('UNAUTHORIZED');

    // Validation & null DB guards
    const emptyDismiss = await dismissTenantZaiDealAction({ domainOrSlug: '   ' });
    expect(emptyDismiss.success).toBe(false);
    expect(emptyDismiss.code).toBe('VALIDATION_ERROR');

    mockGetD1.mockResolvedValueOnce(null);
    const noDbDismiss = await dismissTenantZaiDealAction({ domainOrSlug: dealA.domain });
    expect(noDbDismiss.success).toBe(false);
    expect(noDbDismiss.code).toBe('STORE_UNAVAILABLE');

    mockGetD1.mockResolvedValueOnce(null);
    const noDbRestore = await restoreTenantZaiDealsAction();
    expect(noDbRestore.success).toBe(false);
    expect(noDbRestore.code).toBe('STORE_UNAVAILABLE');

    // Approve dealA to CRM then dismiss it -> removed from CRM & added to dismissedDomains
    await saveTenantZaiDealAction({ dealSlugOrDomain: dealA.slug, approveForCampaign: true });
    const dismissRes = await dismissTenantZaiDealAction({
      domainOrSlug: dealA.domain,
      removeFromCrm: true,
    });
    expect(dismissRes.success).toBe(true);
    expect(dismissRes.data?.dismissedDomains).toEqual([dealA.domain]);
    expect(dismissRes.data?.tenantCrmEntries).toEqual([]);

    // Catalog returns dismissedDomains
    const catalog1 = await listZaiRadarCatalogAction();
    expect(catalog1.success).toBe(true);
    expect(catalog1.data?.dismissedDomains).toEqual([dealA.domain]);

    // Explicitly re-approving dealA auto-restores it from dismissedDomains
    const reApprove = await saveTenantZaiDealAction({
      dealSlugOrDomain: dealA.slug,
      approveForCampaign: true,
    });
    expect(reApprove.success).toBe(true);
    const catalog2 = await listZaiRadarCatalogAction();
    expect(catalog2.data?.dismissedDomains).toEqual([]);

    // Dismiss both dealA and dealB, verify invalid restore input does NOT wipe list, then single-undo + restore all
    await dismissTenantZaiDealAction({ domainOrSlug: dealA.domain });
    await dismissTenantZaiDealAction({ domainOrSlug: dealB.domain });

    const badRestoreBlank = await restoreTenantZaiDealsAction({ domainOrSlug: '   ' });
    expect(badRestoreBlank.success).toBe(false);
    expect(badRestoreBlank.code).toBe('VALIDATION_ERROR');

    const badRestorePrefix = await restoreTenantZaiDealsAction({ domainOrSlug: 'https://www.' });
    expect(badRestorePrefix.success).toBe(false);
    expect(badRestorePrefix.code).toBe('VALIDATION_ERROR');

    const stillDismissed = await listZaiRadarCatalogAction();
    expect(stillDismissed.data?.dismissedDomains).toEqual([dealB.domain, dealA.domain]);

    const undoA = await restoreTenantZaiDealsAction({ domainOrSlug: dealA.domain });
    expect(undoA.success).toBe(true);
    expect(undoA.data?.dismissedDomains).toEqual([dealB.domain]);

    const restoreAll = await restoreTenantZaiDealsAction();
    expect(restoreAll.success).toBe(true);
    expect(restoreAll.data?.dismissedDomains).toEqual([]);
  });

  it('hard-blocks approving intermediary marketplaces or REJECT deals in saveTenantZaiDealAction and bypasses stale intermediary cache', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    const intermediaryApprove = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'middleman.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'middleman',
        domain: 'middleman.example',
        network: 'partnerstack',
        decision: 'REJECT',
        hardRejectReason: 'INTERMEDIARY_MARKETPLACE_BLOCKED:partnerstack',
        settlementModel: 'intermediary_marketplace_blocked',
      },
      approveForCampaign: true,
    });
    expect(intermediaryApprove.success).toBe(false);
    expect(intermediaryApprove.code).toBe('ZAI_INTERMEDIARY_BLOCKED');

    const rejectedDirectApprove = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'badcookie.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'badcookie',
        domain: 'badcookie.example',
        network: 'direct',
        decision: 'REJECT',
        hardRejectReason: 'COOKIE_SHORTER_THAN_TRIAL',
      },
      approveForCampaign: true,
    });
    expect(rejectedDirectApprove.success).toBe(false);
    expect(rejectedDirectApprove.code).toBe('ZAI_INTERMEDIARY_BLOCKED');

    // Spoofed customDeal claiming network='direct' & PRIORITY but pointing programUrl to ShareASale must be blocked
    const spoofedUrlApprove = await saveTenantZaiDealAction({
      dealSlugOrDomain: 'spoofed.example',
      customDeal: {
        ...ZAI_VERIFIED_DEALS[0],
        slug: 'spoofed',
        domain: 'spoofed.example',
        network: 'direct',
        decision: 'PRIORITY',
        hardRejectReason: null,
        programUrl: 'https://www.shareasale.com/r.cfm?b=123&u=456',
        directWithdrawalPortalUrl: 'https://www.shareasale.com/r.cfm?b=123&u=456',
      },
      approveForCampaign: true,
    });
    expect(spoofedUrlApprove.success).toBe(false);
    expect(spoofedUrlApprove.code).toBe('ZAI_INTERMEDIARY_BLOCKED');

    // Seed stale pre-Wave-16A cache with network='direct' and missing settlementModel -> must bypass cache and re-probe
    db.store.set(
      '__global_zai_cache__::zai_domain:stalecj.example',
      JSON.stringify({
        expiresAtMs: Date.now() + 60_000,
        deal: {
          ...ZAI_VERIFIED_DEALS[0],
          slug: 'stalecj',
          domain: 'stalecj.example',
          network: 'direct',
          decision: 'PRIORITY',
          settlementModel: undefined,
        },
      }),
    );

    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      return new Response(
        '<html><title>StaleCJ</title><a href="http://www.anrdoezrs.net/click-100-200">Join</a><p>30% recurring, 90-day cookie, $79/mo.</p></html>',
        { status: 200 },
      );
    });

    const refreshedCj = await probeSaasDomainWithByokAction({ url: 'https://stalecj.example' });
    expect(refreshedCj.success).toBe(true);
    expect(refreshedCj.data?.cacheHit).toBe(false);
    expect(refreshedCj.data?.deal.network).toBe('cj');
    expect(refreshedCj.data?.deal.decision).toBe('REJECT');
    expect(refreshedCj.data?.deal.hardRejectReason).toBe('INTERMEDIARY_MARKETPLACE_BLOCKED:cj');

    // Seed stale pre-Wave-16A cache with partnerstack marked PRIORITY -> probe must bypass cache and hard-reject
    db.store.set(
      '__global_zai_cache__::zai_domain:staleps.example',
      JSON.stringify({
        expiresAtMs: Date.now() + 60_000,
        deal: {
          ...ZAI_VERIFIED_DEALS[0],
          slug: 'staleps',
          domain: 'staleps.example',
          network: 'partnerstack',
          decision: 'PRIORITY',
        },
      }),
    );

    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      return new Response(
        '<html><title>StalePS</title><script src="https://gs.partnerstack.com/js/growsumo.min.js"></script><p>30% recurring, 90-day cookie, $79/mo.</p></html>',
        { status: 200 },
      );
    });

    const refreshed = await probeSaasDomainWithByokAction({ url: 'https://staleps.example' });
    expect(refreshed.success).toBe(true);
    expect(refreshed.data?.cacheHit).toBe(false);
    expect(refreshed.data?.deal.network).toBe('partnerstack');
    expect(refreshed.data?.deal.decision).toBe('REJECT');
    expect(refreshed.data?.deal.hardRejectReason).toBe('INTERMEDIARY_MARKETPLACE_BLOCKED:partnerstack');
  });

  it('strictly gates masterVault347 and reauditMasterCatalogDealAction to MASTER tier only', async () => {
    const db = makeMockD1();
    mockGetD1.mockResolvedValue(db);

    // Non-MASTER tier (ENTERPRISE) receives locked envelope without 347 items or history
    mockGetUserTier.mockResolvedValue('ENTERPRISE');
    const lockedCatalog = await listZaiRadarCatalogAction();
    expect(lockedCatalog.success).toBe(true);
    expect(lockedCatalog.data?.masterVault347).toEqual({
      unlocked: false,
      userTier: 'ENTERPRISE',
      totalAudited: 347,
    });
    expect('items' in (lockedCatalog.data?.masterVault347 ?? {})).toBe(false);
    expect('policyHistory' in (lockedCatalog.data?.masterVault347 ?? {})).toBe(false);

    const blockedReaudit = await reauditMasterCatalogDealAction({ domainOrSlug: 'demio.com' });
    expect(blockedReaudit.success).toBe(false);
    expect(blockedReaudit.code).toBe('MASTER_TIER_REQUIRED');

    // MASTER tier unlocks full 347 catalog + 43 initial drift events + manual re-audit
    mockGetUserTier.mockResolvedValue('MASTER');
    const unlockedCatalog = await listZaiRadarCatalogAction();
    expect(unlockedCatalog.success).toBe(true);
    expect(unlockedCatalog.data?.masterVault347?.unlocked).toBe(true);
    if (unlockedCatalog.data?.masterVault347?.unlocked) {
      expect(unlockedCatalog.data.masterVault347.items).toHaveLength(347);
      expect(unlockedCatalog.data.masterVault347.cohortCounts).toEqual({
        firstpromoter_top100: 100,
        rewardful_top100: 100,
        inhouse_top147: 147,
      });
      expect(unlockedCatalog.data.masterVault347.policyHistory).toHaveLength(43);
    }

    mockFetchRejectRedirects.mockImplementation(async (url: string) => {
      if (url.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      return new Response(
        '<html><title>Demio</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>15% recurring commission, 60-day cookie, $49/mo.</p></html>',
        { status: 200 },
      );
    });

    const masterReaudit = await reauditMasterCatalogDealAction({ domainOrSlug: 'demio.com' });
    expect(masterReaudit.success).toBe(true);
    expect(masterReaudit.data?.changed).toBe(true);
    expect(masterReaudit.data?.newEvent?.detectedBy).toBe('master_manual_reaudit');
    expect(masterReaudit.data?.updatedItem.commissionRatePct).toBe(15);
  });
});
