/**
 * Full-Middleware `proxy(NextRequest)` -> Route Handler Contract Suite (D1 -> D10).
 *
 * Exercises the real `proxy` (`src/middleware.ts`), real CSRF check (`csrf.ts`),
 * real public-route allowlist (`public-routes.ts`), real AEO negotiation
 * (`aeo-negotiation.ts`), and real route handlers backed by in-memory `node:sqlite`
 * (`DatabaseSync(':memory:')`) wrapped as Cloudflare D1Database.
 *
 * @module forest/middleware/guard/__tests__/wave100-subnode-middleware-snapwire.sqlite.test
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { NextRequest } from 'next/server';
import type { D1Database as WorkersD1Database } from '@cloudflare/workers-types';

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (dbPath: string) => SqliteConn;
};

interface SqliteConn {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): { lastInsertRowid: bigint; changes: number };
  };
}

function wrapSqliteAsD1(sqlite: SqliteConn): WorkersD1Database {
  const makePrepared = (sql: string, boundParams: unknown[] = []) => ({
    bind: (...params: unknown[]) =>
      makePrepared(
        sql,
        params.map((p) => (p === undefined ? null : p)),
      ),
    first: async <T = Record<string, unknown>>() =>
      (sqlite.prepare(sql).get(...boundParams) ?? null) as T | null,
    all: async <T = Record<string, unknown>>() => ({
      results: sqlite.prepare(sql).all(...boundParams) as T[],
      success: true,
      meta: { changes: 0 },
    }),
    run: async () => {
      const r = sqlite.prepare(sql).run(...boundParams);
      return { success: true, meta: { changes: Number(r.changes ?? 0) } };
    },
    raw: async () => [],
  });

  return {
    prepare: (sql: string) => makePrepared(sql),
    batch: async (stmts: Array<{ run: () => Promise<unknown> }>) => {
      const results = [];
      for (const s of stmts) results.push(await s.run());
      return results;
    },
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    dump: async () => new ArrayBuffer(0),
  } as unknown as WorkersD1Database;
}

let activeSqlite: SqliteConn | null = null;
let activeDb: WorkersD1Database | null = null;
const mockSendEmail = vi.fn().mockResolvedValue({ success: true, provider: 'cloudflare-email' });

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeDb),
  createServerClient: () => ({
    prepare: (sql: string) => activeDb!.prepare(sql),
    from: (table: string) => {
      if (table === 'tracking_links') {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              single: async () => {
                const row = activeSqlite!
                  .prepare('SELECT destination_url, tenant_id, active FROM tracking_links WHERE id = ? LIMIT 1')
                  .get(val);
                return row ? { data: row, error: null } : { data: null, error: { message: 'not found' } };
              },
            }),
          }),
        };
      }
      if (table === 'tracking_clicks') {
        return {
          insert: async (payload: Record<string, unknown>) => {
            activeSqlite!
              .prepare(
                'INSERT INTO tracking_clicks (id, link_id, ts, ip_hash, user_agent, referrer, country) VALUES (?, ?, ?, ?, ?, ?, ?)',
              )
              .run(
                payload.id,
                payload.link_id,
                payload.ts,
                payload.ip_hash ?? null,
                payload.user_agent ?? '',
                payload.referrer ?? '',
                payload.country ?? '',
              );
            return { data: null, error: null };
          },
        };
      }
      return {};
    },
  }),
}));

vi.mock('@/tree/email/sender', () => ({
  sendEmail: (...args: unknown[]) => mockSendEmail(...args),
}));

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true, reset: Date.now() + 60_000 }),
  getClientIdentifier: vi.fn().mockReturnValue('203.0.113.42'),
  RATE_LIMITS: {
    api: { maxRequests: 100, windowMs: 60_000 },
    auth: { maxRequests: 10, windowMs: 60_000 },
    webhook: { maxRequests: 1000, windowMs: 60_000 },
    discovery: { maxRequests: 50, windowMs: 60_000 },
  },
}));

vi.mock('@/forest/middleware/rate-limiter', () => ({
  checkAuthRateLimit: vi.fn().mockResolvedValue(null),
  checkAdminRateLimit: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/seed/auth/better-auth-session', () => {
  class AuthSystemError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
      super(message);
      this.name = 'AuthSystemError';
    }
  }
  return {
    AuthSystemError,
    getCurrentUserFromHeaders: vi.fn().mockResolvedValue(null),
  };
});

vi.mock('@/tree/usage-metering', () => ({
  emitUsageEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/tree/signals/track', () => ({
  track: vi.fn(),
}));

import { proxy } from '@/middleware';
import { POST as capturePost } from '@/app/api/geo/b2b-vault/capture/route';
import { GET as verifyGet } from '@/app/api/geo/b2b-vault/verify/route';
import { POST as unsubscribePost } from '@/app/api/geo/b2b-vault/unsubscribe/route';
import { POST as invoicePost } from '@/app/api/geo/b2b-vault/invoice-request/route';
import { GET as outboundGet } from '@/app/api/geo/b2b-vault/out/[slug]/route';
import { GET as aeoMarkdownGet } from '@/app/api/aeo/markdown/route';
import { recordClick } from '@/land/tracking/link/click-ops';
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  signOwnedEmailChannelToken,
  signUnsubscribeToken,
} from '@/tree/affiliate/b2b-vault';
import {
  ensureB2bStackVaultSchema,
  listAuthorizedB2bStackLeads,
  runB2bPriceDriftWatchdogSweep,
  saveB2bScenario,
  upsertB2bStackLead,
  verifyB2bLeadByTokenHash,
} from '@/forest/b2b-vault';
import { ZAI_GLOBAL_CACHE_TENANT_ID } from '@/tree/affiliate/zai-radar/zai-tenant-store';
import { ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE } from '@/tree/affiliate/zai-radar/zai-policy-history-ledger';

const ORIGIN = 'https://aff.mekongmind.com';
const CSRF_TOKEN = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';

function makeRequest(
  pathWithQuery: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    withCsrf?: boolean;
  } = {},
): NextRequest {
  const headers: Record<string, string> = {
    host: 'aff.mekongmind.com',
    'cf-ipcountry': 'US',
    'user-agent': 'Mozilla/5.0 Chrome/126',
    ...(init.headers ?? {}),
  };
  if (init.withCsrf) {
    headers.cookie = headers.cookie
      ? `${headers.cookie}; csrf-token=${CSRF_TOKEN}`
      : `csrf-token=${CSRF_TOKEN}`;
    headers['x-csrf-token'] = CSRF_TOKEN;
  }
  if (init.body !== undefined && !headers['content-type']) {
    headers['content-type'] = 'application/json';
  }
  return new NextRequest(`${ORIGIN}${pathWithQuery}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Full-Middleware Contract Gate (D1 -> D10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('ALLOWED_HOSTS', 'aff.mekongmind.com');
    activeSqlite = new DatabaseSync(':memory:');
    activeSqlite.exec(`
      CREATE TABLE IF NOT EXISTS tracking_links (
        id TEXT PRIMARY KEY,
        destination_url TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL,
        ip_hash TEXT,
        user_agent TEXT,
        referrer TEXT,
        country TEXT
      );
      CREATE TABLE IF NOT EXISTS tenant_settings (
        tenant_id TEXT NOT NULL,
        namespace TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (tenant_id, namespace)
      );
    `);
    activeDb = wrapSqliteAsD1(activeSqlite);
  });

  it('D1 + D2: enforces double-submit CSRF on /capture and /invoice-request through real proxy() and allows public unauthenticated submissions', async () => {
    const capturePayload = {
      slug: 'cometly',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 50,
      teamSeats: 8,
      hourlyLaborRateCents: 6000,
      usageMode: 'scheduled_recurring',
      email: 'ops@acme-saas.io',
      watchPriceDrift: true,
    };

    // Without CSRF -> proxy() rejects 403
    const noCsrfCapRes = await proxy(
      makeRequest('/api/geo/b2b-vault/capture', { method: 'POST', body: capturePayload }),
    );
    expect(noCsrfCapRes.status).toBe(403);
    expect(await noCsrfCapRes.json()).toEqual({ error: 'csrf_token_invalid' });

    // With CSRF (no session) -> proxy() allows through (not 401/403) and handler persists
    const csrfCapReq = makeRequest('/api/geo/b2b-vault/capture', {
      method: 'POST',
      body: capturePayload,
      withCsrf: true,
    });
    const proxyCapRes = await proxy(csrfCapReq);
    expect(proxyCapRes.status).toBe(200);

    const handlerCapRes = await capturePost(
      makeRequest('/api/geo/b2b-vault/capture', {
        method: 'POST',
        body: capturePayload,
        withCsrf: true,
      }),
    );
    expect(handlerCapRes.status).toBe(201);
    const capBody = (await handlerCapRes.json()) as { ok: boolean; scenarioId: string; leadId: string };
    expect(capBody.ok).toBe(true);
    expect(capBody.scenarioId).toBeTruthy();

    // Invoice request without CSRF -> 403
    const invoicePayload = {
      workEmail: 'finance@acme-saas.io',
      companyName: 'Acme SaaS Inc',
      tierCode: 'ENTERPRISE',
      billingRail: 'payoneer_ach_card',
      locale: 'en',
    };
    const noCsrfInvRes = await proxy(
      makeRequest('/api/geo/b2b-vault/invoice-request', { method: 'POST', body: invoicePayload }),
    );
    expect(noCsrfInvRes.status).toBe(403);

    // Invoice request with CSRF -> proxy() allows through and handler persists
    const proxyInvRes = await proxy(
      makeRequest('/api/geo/b2b-vault/invoice-request', {
        method: 'POST',
        body: invoicePayload,
        withCsrf: true,
      }),
    );
    expect(proxyInvRes.status).toBe(200);

    const handlerInvRes = await invoicePost(
      makeRequest('/api/geo/b2b-vault/invoice-request', {
        method: 'POST',
        body: invoicePayload,
        withCsrf: true,
      }),
    );
    expect(handlerInvRes.status).toBe(201);
    const invBody = (await handlerInvRes.json()) as { ok: boolean; invoiceRequestId: string };
    expect(invBody.ok).toBe(true);
    expect(invBody.invoiceRequestId).toMatch(/^inv_/);
  });

  it('D1 + D2b + D8: allows cookieless RFC-8058 POST /unsubscribe through proxy(), rejects tampered sig, and supports explicit re-opt-in + /verify', async () => {
    // 1. Initial capture -> creates lead
    const captureBody = {
      slug: 'cometly',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 40,
      teamSeats: 5,
      hourlyLaborRateCents: 5000,
      usageMode: 'scheduled_recurring',
      email: 'buyer@reoptin-corp.io',
      watchPriceDrift: true,
    };
    const firstCap = await capturePost(
      makeRequest('/api/geo/b2b-vault/capture', { method: 'POST', body: captureBody, withCsrf: true }),
    );
    const { leadId } = (await firstCap.json()) as { leadId: string };
    expect(leadId).toBeTruthy();

    // 2. RFC 8058 Gmail 1-Click POST /unsubscribe with ZERO cookies
    const validSig = await signUnsubscribeToken(leadId, DEFAULT_OPERATOR_TENANT_SCOPE_ID);
    const unsubPath = `/api/geo/b2b-vault/unsubscribe?lid=${encodeURIComponent(leadId)}&tenant=${encodeURIComponent(DEFAULT_OPERATOR_TENANT_SCOPE_ID)}&sig=${validSig}`;
    const proxyUnsubRes = await proxy(makeRequest(unsubPath, { method: 'POST' }));
    expect(proxyUnsubRes.status).toBe(200);

    const handlerUnsubRes = await unsubscribePost(makeRequest(unsubPath, { method: 'POST' }));
    expect(handlerUnsubRes.status).toBe(200);

    // Tampered sig fails closed 403 in handler
    const tamperedPath = `/api/geo/b2b-vault/unsubscribe?lid=${encodeURIComponent(leadId)}&tenant=${encodeURIComponent(DEFAULT_OPERATOR_TENANT_SCOPE_ID)}&sig=${'0'.repeat(64)}`;
    const tamperedRes = await unsubscribePost(makeRequest(tamperedPath, { method: 'POST' }));
    expect(tamperedRes.status).toBe(403);

    // 3. Explicit re-opt-in via POST /capture resets unsubscribed_at & sends fresh verify token
    mockSendEmail.mockClear();
    const reOptRes = await capturePost(
      makeRequest('/api/geo/b2b-vault/capture', {
        method: 'POST',
        body: { ...captureBody, creatorRef: 'Ab12Cd34' },
        withCsrf: true,
      }),
    );
    expect(reOptRes.status).toBe(201);
    const reOptBody = (await reOptRes.json()) as { doubleOptInRequired: boolean; emailDispatched: boolean };
    expect(reOptBody.emailDispatched).toBe(true);
    expect(reOptBody.doubleOptInRequired).toBe(true);

    const sentText = String((mockSendEmail.mock.calls[0]?.[0] as { text: string }).text);
    const tokenMatch = /token=([A-Za-z0-9_-]+)/.exec(sentText);
    expect(tokenMatch?.[1]).toBeTruthy();

    // 4. GET /verify passes proxy() and re-verifies consent_verified=1, unsubscribed_at=NULL
    const verifyPath = `/api/geo/b2b-vault/verify?token=${encodeURIComponent(tokenMatch![1]!)}&locale=en`;
    const proxyVerifyRes = await proxy(makeRequest(verifyPath));
    expect(proxyVerifyRes.status).toBe(200);

    const verifyRes = await verifyGet(makeRequest(verifyPath));
    expect(verifyRes.status).toBe(302);

    const row = activeSqlite!
      .prepare('SELECT consent_verified, unsubscribed_at, creator_ref_code FROM b2b_stack_leads WHERE lead_id = ?')
      .get(leadId) as { consent_verified: number; unsubscribed_at: string | null; creator_ref_code: string | null };
    expect(row.consent_verified).toBe(1);
    expect(row.unsubscribed_at).toBeNull();
    expect(row.creator_ref_code).toBe('Ab12Cd34');
  });

  it('D3: preserves 2-hop outbound attribution (sub_id composite + sub_id2 vault lifecycle token) through proxy() -> out/[slug] -> recordClick', async () => {
    activeSqlite!
      .prepare('INSERT INTO tracking_links (id, destination_url, tenant_id, active) VALUES (?, ?, ?, 1)')
      .run('Ab12Cd34', 'https://www.cometly.com/signup?via=sophia', 'tenant_1');

    const leadId = 'lead_hop_100';
    const sig = await signOwnedEmailChannelToken(leadId, 'cometly');
    const outPath = `/api/geo/b2b-vault/out/cometly?track=Ab12Cd34&src=owned_email&stage=2&lid=${leadId}&sig=${sig}`;

    const proxyOutRes = await proxy(makeRequest(outPath));
    expect(proxyOutRes.status).toBe(200);

    const hop1Res = await outboundGet(makeRequest(outPath), {
      params: Promise.resolve({ slug: 'cometly' }),
    });
    expect(hop1Res.status).toBe(302);
    const hop1Location = hop1Res.headers.get('location')!;
    expect(hop1Location).toContain('/api/track/Ab12Cd34');
    const hop1Url = new URL(hop1Location);
    const vaultToken = hop1Url.searchParams.get('sub_id');
    expect(vaultToken).toMatch(/^vlt_s2_/);

    // Hop 2 passes proxy() and recordClick preserves composite sub_id + sub_id2
    const proxyTrackRes = await proxy(makeRequest(`${hop1Url.pathname}${hop1Url.search}`));
    expect(proxyTrackRes.status).toBe(200);

    const finalVendorUrl = new URL(
      await recordClick(
        'Ab12Cd34',
        new Request(hop1Location, { headers: { 'user-agent': 'Mozilla/5.0 Chrome/126' } }),
      ),
    );
    expect(parseCompositeSubId(finalVendorUrl.searchParams.get('sub_id')).linkId).toBe('Ab12Cd34');
    expect(finalVendorUrl.searchParams.get('sub_id2')).toBe(vaultToken);
  });

  it('D4: negotiates Accept: text/markdown through proxy() for /review, /compare, and D1 /s/[scenarioId] while returning 404 on unknown slugs', async () => {
    // 1. /en/review/cometly
    const revProxyRes = await proxy(
      makeRequest('/en/review/cometly', { headers: { accept: 'text/markdown' } }),
    );
    expect(revProxyRes.headers.get('vary')).toContain('Accept');

    const revMdRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/review/cometly&locale=en'),
    );
    expect(revMdRes.status).toBe(200);
    expect(revMdRes.headers.get('x-aeo-surface')).toBe('geo-review');
    const revMd = await revMdRes.text();
    expect(revMd).toContain('Cometly');
    expect(revMd).toContain('cometly.com');

    // 2. /en/compare/cometly-vs-heygen (both curated) + reject synthetic unknown side & extra segments
    const cmpMdRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/compare/cometly-vs-heygen&locale=en'),
    );
    expect(cmpMdRes.status).toBe(200);
    expect(cmpMdRes.headers.get('x-aeo-surface')).toBe('geo-compare');
    expect(await cmpMdRes.text()).toContain('Cometly vs HeyGen');

    const badCmpRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/compare/cometly-vs-nonexistent-xyz&locale=en'),
    );
    expect(badCmpRes.status).toBe(404);

    const extraSegRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/review/cometly/extra&locale=en'),
    );
    expect(extraSegRes.status).toBe(404);

    // 3. Saved D1 scenario /en/s/[scenarioId] (noindex + case-insensitive locale)
    const saved = await saveB2bScenario(activeDb!, {
      slug: 'cometly',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 60,
      teamSeats: 10,
      hourlyRateCents: 7500,
      usageMode: 'ai_automation_continuous',
      estimatedSpendCents: 49900,
      estimatedSavingsCents: 120000,
      breakEvenDays: 12,
      leadScore: 82,
      leadTier: 'tier_a_whale',
    });
    const scnRes = await aeoMarkdownGet(
      makeRequest(`/api/aeo/markdown?path=/EN/s/${saved.scenarioId}`),
    );
    expect(scnRes.status).toBe(200);
    expect(scnRes.headers.get('x-aeo-surface')).toBe('b2b-saved-scenario');
    expect(scnRes.headers.get('x-aeo-locale')).toBe('en');
    expect(scnRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    const scnMd = await scnRes.text();
    expect(scnMd).toContain(saved.scenarioId);
    expect(scnMd).toContain('cometly');

    // Unknown scenario and unknown review slug return 404 (not homepage)
    const missingScnRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/s/nonexistent999&locale=en'),
    );
    expect(missingScnRes.status).toBe(404);
    const missingRevRes = await aeoMarkdownGet(
      makeRequest('/api/aeo/markdown?path=/en/review/does-not-exist-xyz&locale=en'),
    );
    expect(missingRevRes.status).toBe(404);
  });

  it('D6 + D9: enforces fail-closed multi-tenant repository read scope and sends 1 consolidated Vietnamese digest for 2 drifted watched tools', async () => {
    const db = activeDb!;
    await ensureB2bStackVaultSchema(db);

    const viScenario = await saveB2bScenario(db, {
      slug: 'cometly',
      mode: 'review',
      locale: 'vi',
      monthlyUnits: 50,
      teamSeats: 6,
      hourlyRateCents: 5000,
      usageMode: 'scheduled_recurring',
      estimatedSpendCents: 29900,
      estimatedSavingsCents: 90000,
      breakEvenDays: 14,
      leadScore: 78,
      leadTier: 'tier_a_whale',
      creatorRefCode: 'Ab12Cd34',
      nowIso: '2026-12-20T00:00:00.000Z',
    });

    const tokenA = 'a'.repeat(64);
    await upsertB2bStackLead(db, {
      email: 'creator-lead@acme.vn',
      emailDomain: 'acme.vn',
      isWorkEmail: true,
      latestScenarioId: viScenario.scenarioId,
      primaryNiche: 'analytics_data',
      watchedSlug: 'cometly-vs-heygen',
      leadScore: 78,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      creatorRefCode: 'Ab12Cd34',
      verifyTokenHash: tokenA,
      watchPriceDrift: true,
      nowIso: '2026-12-20T00:00:00.000Z',
    });
    await verifyB2bLeadByTokenHash(db, tokenA, '2026-12-20T01:00:00.000Z');

    const tokenB = 'b'.repeat(64);
    await upsertB2bStackLead(db, {
      email: 'operator-only@other.io',
      emailDomain: 'other.io',
      isWorkEmail: true,
      latestScenarioId: null,
      primaryNiche: 'ai_video',
      watchedSlug: 'opusclip',
      leadScore: 70,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      creatorRefCode: null,
      verifyTokenHash: tokenB,
      watchPriceDrift: false,
      nowIso: '2026-12-20T00:00:00.000Z',
    });

    // D6: non-admin with no tracking codes -> 0 rows (fail-closed)
    expect(
      await listAuthorizedB2bStackLeads(db, { userRole: 'user', ownedTrackingCodes: [] }),
    ).toHaveLength(0);

    // D6: non-admin with ['Ab12Cd34'] -> sees ONLY creator-lead@acme.vn
    const creatorLeads = await listAuthorizedB2bStackLeads(db, {
      userRole: 'user',
      ownedTrackingCodes: ['Ab12Cd34'],
    });
    expect(creatorLeads.map((l) => l.email)).toEqual(['creator-lead@acme.vn']);

    // D6: admin -> sees all operator editorial leads
    const adminLeads = await listAuthorizedB2bStackLeads(db, { userRole: 'admin' });
    expect(adminLeads).toHaveLength(2);

    // D9: Seed 2 policy drift events for cometly.com and heygen.com
    const driftEvents = [
      {
        id: 'evt_cometly_1',
        dedupeKey: 'drift_cometly_20261226',
        domain: 'cometly.com',
        brandName: 'Cometly',
        sourceSheet: 'curated',
        detectedAtIso: '2026-12-26T10:00:00.000Z',
        detectedBy: 'sentinel',
        verdict: 'TERMS_CUT',
        isCritical: true,
        previousDecision: 'PRIORITY',
        newDecision: 'CONDITIONAL',
        previousRatePct: 25,
        newRatePct: 20,
        previousCookieDays: 90,
        newCookieDays: 60,
        summaryVi: 'Cometly vừa giảm thời hạn cookie từ 90 ngày xuống 60 ngày.',
        summaryEn: 'Cometly reduced cookie window from 90 days to 60 days.',
        evidenceUrl: 'https://cometly.com/affiliates',
      },
      {
        id: 'evt_heygen_1',
        dedupeKey: 'drift_heygen_20261227',
        domain: 'heygen.com',
        brandName: 'HeyGen',
        sourceSheet: 'curated',
        detectedAtIso: '2026-12-27T12:00:00.000Z',
        detectedBy: 'sentinel',
        verdict: 'DOWNGRADED_OR_NERFED',
        isCritical: true,
        previousDecision: 'PRIORITY',
        newDecision: 'CONDITIONAL',
        previousRatePct: 20,
        newRatePct: 15,
        previousCookieDays: 60,
        newCookieDays: 30,
        summaryVi: 'HeyGen vừa điều chỉnh mức hoa hồng từ 20% xuống 15%.',
        summaryEn: 'HeyGen adjusted commission rate from 20% to 15%.',
        evidenceUrl: 'https://heygen.com/affiliate',
      },
    ];
    activeSqlite!
      .prepare('INSERT INTO tenant_settings (tenant_id, namespace, value) VALUES (?, ?, ?)')
      .run(
        ZAI_GLOBAL_CACHE_TENANT_ID,
        ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE,
        JSON.stringify({ events: driftEvents }),
      );

    mockSendEmail.mockClear();
    const summary = await runB2bPriceDriftWatchdogSweep(db, Date.parse('2026-12-28T00:00:00.000Z'));
    expect(summary.alertsSent).toBe(1);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);

    const dispatched = summary.dispatches[0]!;
    expect(dispatched.locale).toBe('vi');
    expect(dispatched.bundledDedupeKeys).toEqual(['drift_heygen_20261227', 'drift_cometly_20261226']);

    const sentPayload = mockSendEmail.mock.calls[0]?.[0] as { subject: string; html: string };
    expect(sentPayload.subject).toContain('Tổng hợp 2 biến động');
    expect(sentPayload.html).toContain('HeyGen vừa điều chỉnh');
    expect(sentPayload.html).toContain('Cometly vừa giảm');

    // Second sweep sends 0 duplicate emails because both keys were atomically recorded
    mockSendEmail.mockClear();
    const secondSweep = await runB2bPriceDriftWatchdogSweep(
      db,
      Date.parse('2026-12-28T01:00:00.000Z'),
    );
    expect(secondSweep.alertsSent).toBe(0);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });
});
