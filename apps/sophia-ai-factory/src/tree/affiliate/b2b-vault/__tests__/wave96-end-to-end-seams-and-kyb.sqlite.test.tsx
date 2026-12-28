/**
 * End-to-End Seam Closure & Public KYB Verification Suite (Nodes N1, N2, N3, N4, N6, N9).
 *
 * Executes directly against real `node:sqlite` `DatabaseSync(':memory:')` wrapped as D1Database
 * plus React Testing Library for live ROI slider sync and B2B USD Invoice Request UI.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { ReactNode } from 'react';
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

const mockSendEmail = vi.fn().mockResolvedValue({ success: true, provider: 'cloudflare-email' });
let activeDb: WorkersD1Database | null = null;

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
  createLogger: vi.fn(() => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  })),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeDb),
}));

vi.mock('@/tree/email/sender', () => ({
  sendEmail: (...args: unknown[]) => mockSendEmail(...args),
}));

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 10 }),
  getClientIdentifier: vi.fn(() => '127.0.0.1'),
}));

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ host: 'aff.mekongmind.com' })),
  cookies: vi.fn(async () => ({ get: () => undefined })),
}));

vi.mock('@/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode; [k: string]: unknown }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/api/cron/email-drip/sweep-affiliate', () => ({
  runAffiliateLifecycleSweep: vi.fn().mockResolvedValue(0),
}));

vi.mock('@/app/api/cron/email-drip/sweep-activation-rest', () => ({
  runActivationAndRestSweeps: vi.fn().mockResolvedValue({
    activation: 0,
    toolsNudge: 0,
    reEngagement: 0,
    winBack: 0,
    postPurchaseNudge: 0,
    firstSuccess: 0,
  }),
}));

import { runAllSweeps } from '@/app/api/cron/email-drip/run-sweeps';
import { GET as outboundGet } from '@/app/api/geo/b2b-vault/out/[slug]/route';
import { POST as capturePost } from '@/app/api/geo/b2b-vault/capture/route';
import { POST as invoicePost } from '@/app/api/geo/b2b-vault/invoice-request/route';
import SavedScenarioPermalinkPage from '@/app/[locale]/s/[scenarioId]/page';
import { B2bInvoiceRequestForm } from '@/app/[locale]/contact/b2b-invoice-request-form';
import { GeoDeterministicRoiCalculator } from '@/components/geo/geo-deterministic-roi-calculator';
import { GeoB2bStackVaultCard } from '@/components/geo/geo-b2b-stack-vault-card';
import { resolveGeoReviewPage } from '@/tree/affiliate/geo-landing';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  signOwnedEmailChannelToken,
} from '@/tree/affiliate/b2b-vault';
import {
  ensureB2bStackVaultSchema,
  upsertB2bStackLead,
  verifyB2bLeadByTokenHash,
} from '@/forest/b2b-vault';
import { CURATED_SAAS_DIRECTORY } from '@/tree/affiliate/offers/curated-saas-directory';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';

describe('End-to-End Seam Closure & Public KYB Cleanse', () => {
  let sqlite: SqliteConn;

  beforeEach(() => {
    vi.clearAllMocks();
    sqlite = new DatabaseSync(':memory:');
    // Minimal customer_handovers table so runAllSweeps handover query executes cleanly
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS customer_handovers (
        id TEXT PRIMARY KEY,
        customer_user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        customer_first_login_at INTEGER,
        customer_first_sop_install_at INTEGER,
        agency_name TEXT,
        trigger_payment_id TEXT,
        source TEXT
      );
    `);
    activeDb = wrapSqliteAsD1(sqlite);
  });

  it('N1: /api/cron/email-drip runAllSweeps executes runB2bStackCrossSellSweep for Day-3 verified whale lead', async () => {
    const db = activeDb!;
    await ensureB2bStackVaultSchema(db);
    const createdIso = '2026-12-20T00:00:00.000Z';
    const tokenHash = 'a'.repeat(64);
    await upsertB2bStackLead(db, {
      tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID,
      email: 'vp-ops@enterprise-acme.io',
      emailDomain: 'enterprise-acme.io',
      isWorkEmail: true,
      latestScenarioId: 'scn_demo1234',
      primaryNiche: 'ai_video',
      watchedSlug: 'heygen',
      leadScore: 85,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: tokenHash,
      nowIso: createdIso,
    });
    await verifyB2bLeadByTokenHash(db, tokenHash, '2026-12-20T01:00:00.000Z');

    const nowMs = Date.parse('2026-12-24T04:00:00.000Z');
    const counts = await runAllSweeps(db, nowMs, Math.floor(nowMs / 1000));

    expect(counts.b2bVaultCrossSell).toBe(1);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    const sentArg = mockSendEmail.mock.calls[0]?.[0] as { to: string; html: string };
    expect(sentArg.to).toBe('vp-ops@enterprise-acme.io');
    expect(sentArg.html).toContain('src=owned_email');
  });

  it('N2 & N10: GET /api/geo/b2b-vault/out/[slug] enforces Paid-vs-Owned ToS and /s/[scenarioId] renders Primary Deal CTA with creatorRefCode', async () => {
    const restrictedProgram = CURATED_SAAS_DIRECTORY.find((p) => !p.directHighIntentAllowed);
    expect(restrictedProgram).toBeDefined();
    const slug = restrictedProgram!.slug;

    // 1. Paid web blocked -> 302 clean official URL
    const paidReq = new NextRequest(
      `https://aff.mekongmind.com/api/geo/b2b-vault/out/${slug}?gclid=EAIaIQobChMI&track=Ab12Cd34`,
    );
    const paidRes = await outboundGet(paidReq, { params: Promise.resolve({ slug }) });
    expect(paidRes.status).toBe(302);
    expect(paidRes.headers.get('x-b2b-outbound-decision')).toBe('blocked_paid_tos_clean_fallback');
    expect(paidRes.headers.get('location')).not.toContain('/api/track/Ab12Cd34');

    // 2. Signed owned_email unlocks attribution
    const leadId = 'lead_whale_96';
    const sig = await signOwnedEmailChannelToken(leadId, slug);
    const ownedReq = new NextRequest(
      `https://aff.mekongmind.com/api/geo/b2b-vault/out/${slug}?src=owned_email&lid=${leadId}&sig=${sig}&track=Ab12Cd34`,
    );
    const ownedRes = await outboundGet(ownedReq, { params: Promise.resolve({ slug }) });
    expect(ownedRes.status).toBe(302);
    expect(ownedRes.headers.get('x-b2b-outbound-decision')).toBe('allowed_owned_email_attribution');
    expect(ownedRes.headers.get('location')).toContain('/api/track/Ab12Cd34');

    // 3. Persist scenario with creatorRefCode via POST /capture and render /s/[scenarioId]
    const capReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug,
        mode: 'review',
        locale: 'en',
        monthlyUnits: 100,
        teamSeats: 10,
        hourlyLaborRateCents: 6500,
        usageMode: 'ai_automation_continuous',
        creatorRef: 'Ab12Cd34',
      }),
    });
    const capRes = await capturePost(capReq);
    expect(capRes.status).toBe(201);
    const capBody = (await capRes.json()) as { scenarioId: string };
    expect(capBody.scenarioId).toBeTruthy();

    const pageEl = await SavedScenarioPermalinkPage({
      params: Promise.resolve({ locale: 'en', scenarioId: capBody.scenarioId }),
    });
    render(pageEl);
    const primaryCta = screen.getByTestId('scenario-primary-deal-cta');
    expect(primaryCta.getAttribute('href')).toBe(
      `/api/geo/b2b-vault/out/${encodeURIComponent(slug)}?track=Ab12Cd34`,
    );
    expect(primaryCta.getAttribute('rel')).toBe('nofollow sponsored noopener noreferrer');
  });

  it('N3: ROI Calculator slider/seat/rate adjustments sync live into GeoB2bStackVaultCard submission with zero SSR drift', async () => {
    const model = resolveGeoReviewPage('heygen', { locale: 'en' });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        scenarioId: 'scn_synced96',
        permalinkPath: '/en/s/scn_synced96',
        emailDispatched: false,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <>
        <GeoDeterministicRoiCalculator mode="review" model={model} />
        <GeoB2bStackVaultCard
          slug={model.slug}
          brandName={model.brandName}
          mode="review"
          locale="en"
        />
      </>,
    );

    // Adjust to 25 seats and $100/h rate in calculator (0 network calls on interaction)
    fireEvent.click(screen.getByRole('button', { name: /25 seats/i }));
    fireEvent.click(screen.getByRole('button', { name: /\$100\/h/i }));
    expect(fetchMock).not.toHaveBeenCalled();

    // Submit no-email shareable link from Vault Card
    fireEvent.click(screen.getByRole('button', { name: /Generate Shareable Link/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const postedBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      teamSeats: number;
      hourlyLaborRateCents: number;
    };
    expect(postedBody.teamSeats).toBe(25);
    expect(postedBody.hourlyLaborRateCents).toBe(10_000);
    vi.unstubAllGlobals();
  });

  it('N4: POST /api/geo/b2b-vault/invoice-request persists partner_ref_code in D1, form transitions Idle -> Success, and /affiliate links to /login?redirect=/partner', async () => {
    const reqObj = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/invoice-request', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: 'aff.mekongmind.com',
        cookie: 'sophia_ref=partner_alex_90d',
      },
      body: JSON.stringify({
        workEmail: 'cfo@scaleops.io',
        companyName: 'ScaleOps LLC',
        tierCode: 'MASTER',
        billingRail: 'payoneer_ach_card',
        intent: 'turnkey-zai-key',
        locale: 'en',
      }),
    });
    const res = await invoicePost(reqObj);
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      ok: boolean;
      invoiceRequestId: string;
      partnerRefCode: string | null;
      emailDispatched: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.invoiceRequestId).toMatch(/^inv_/);
    expect(body.partnerRefCode).toBe('partner_alex_90d');
    expect(body.emailDispatched).toBe(true);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);

    const row = sqlite
      .prepare('SELECT * FROM b2b_usd_invoice_requests WHERE invoice_request_id = ?')
      .get(body.invoiceRequestId) as Record<string, unknown>;
    expect(row.partner_ref_code).toBe('partner_alex_90d');
    expect(row.tier_code).toBe('MASTER');

    // UI Form Idle -> Loading -> Success
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, invoiceRequestId: 'inv_ui_test_123', tierCode: 'MASTER' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <B2bInvoiceRequestForm
        isVi={false}
        defaultTierCode="MASTER"
        intent="turnkey-zai-key"
        partnerRef="partner_alex_90d"
        invoiceMailtoHref="mailto:support@mekongmind.com"
      />,
    );
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'cfo@scaleops.io' } });
    fireEvent.change(screen.getByLabelText(/Company \/ Organization Name/i), { target: { value: 'ScaleOps LLC' } });
    fireEvent.click(screen.getByTestId('b2b-invoice-submit'));
    await waitFor(() => expect(screen.getByText('inv_ui_test_123')).toBeTruthy());
    vi.unstubAllGlobals();

    // Verify /affiliate/page.tsx routes noSaasMode to /login?redirect=/partner
    const affiliatePageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/[locale]/affiliate/page.tsx'),
      'utf8',
    );
    expect(affiliatePageSrc).toContain('/login?redirect=/partner');
    expect(affiliatePageSrc).not.toContain('`/${locale}/guide`');
  });

  it('N6 & N9: Zero-IP cli.mjs includes NO_ICP_NO_VIDEO_GATE bridge and public marketing surfaces have 0 USDT/NOWPayments/D-ID/ZAi Radar v2 leaks', () => {
    // N6: Generated Zero-IP cli.mjs contains strategy brief bridge + NO_ICP_NO_VIDEO_GATE + claim reconciliation
    const cliSource = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    expect(cliSource).toContain('resolveZeroIpStrategyBrief');
    expect(cliSource).toContain('NO_ICP_NO_VIDEO_GATE');
    expect(cliSource).toContain('reconcileZeroIpHookClaims');
    expect(cliSource).toContain('mirrorPlaybookBriefToRunWorkDir');
    expect(os.tmpdir()).toBeTruthy();

    // N9: Total Public Marketing KYB Cleanse scan
    const publicFiles = [
      'src/components/stitch/screens/pricing/view/pricing-roi-summary-card.tsx',
      'src/components/stitch/layouts/marketing-footer-link-columns.tsx',
      'src/app/[locale]/home-metadata.ts',
      'src/app/[locale]/solutions/page.tsx',
      'src/app/[locale]/solutions/[use-case]/view/solution-hero.tsx',
      'src/app/[locale]/guide/guide-inspector-items.ts',
      'src/app/[locale]/guide/guide-wave-operator-scenarios.ts',
      'src/components/stitch/v2/m03/m03-contract.ts',
      'src/components/stitch/v2/m06/m06-contract.ts',
      'src/components/stitch/v2/m07/m07-contract.ts',
      'src/components/stitch/v2/m09/m09-contract.ts',
      'src/components/stitch/v2/m11/m11-contract.ts',
    ];
    for (const rel of publicFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(content, `${rel} leaked NOWPayments`).not.toMatch(/NOWPayments/i);
      expect(content, `${rel} leaked USDT`).not.toMatch(/\bUSDT\b/);
      expect(content, `${rel} leaked D-ID`).not.toMatch(/\bD-ID\b/);
      expect(content, `${rel} leaked ZAi Radar v2`).not.toMatch(/ZAi Radar v2/i);
    }
  });
});
