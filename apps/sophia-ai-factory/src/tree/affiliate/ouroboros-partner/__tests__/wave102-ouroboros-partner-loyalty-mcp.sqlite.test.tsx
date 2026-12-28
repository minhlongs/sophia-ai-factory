// @vitest-environment jsdom
/**
 * End-to-End Real-SQLite + RTL Verification Suite for Ouroboros Partner,
 * Double-Sided Referral, OPC Loyalty & Risk-Annotated MCP Engine (X1 -> X5).
 */

import React from 'react';
import { createRequire } from 'node:module';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { D1Database } from '@/seed/db/client';

interface SqliteConn {
  exec(sql: string): void;
  close(): void;
  prepare(sql: string): {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): { lastInsertRowid?: bigint; changes?: number };
  };
}

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (dbPath: string) => SqliteConn;
};

let activeTestDb: D1Database | null = null;
const cookieSetMock = vi.fn();

vi.mock('@/navigation', () => ({
  Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn(() => undefined),
    set: cookieSetMock,
  })),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async (namespace: string) => {
    const map: Record<string, Record<string, string>> = {
      'landing.ref': {
        brand: 'Sophia AI Factory',
        subtitle: 'Affiliate video automation',
        cta: 'Get Started Free',
        footer: 'Powered by Sophia',
      },
      'landing.features.items': {
        'ai_engine.title': 'AI Engine',
        'ai_engine.description': 'Core AI infrastructure.',
        'video_factory.title': 'Video Factory',
        'video_factory.description': 'Produce videos at scale.',
        'api.title': 'API & Integrations',
        'api.description': 'Connect Sophia to your stack.',
      },
    };
    return (key: string) => map[namespace]?.[key] ?? key;
  }),
}));

vi.mock('@/seed/db/client', () => ({
  getD1Raw: vi.fn(async () => {
    if (!activeTestDb) throw new Error('No active test DB');
    return activeTestDb;
  }),
  getD1: vi.fn(async () => activeTestDb),
}));

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn(async () => ({ success: true, remaining: 9, resetAt: Date.now() + 60_000 })),
  getClientIdentifier: vi.fn(() => '203.0.113.10'),
}));

vi.mock('@/tree/email/sender', () => ({
  sendEmail: vi.fn(async () => ({ success: true, provider: 'cloudflare-email' as const })),
}));

import ReferralPage from '@/app/ref/[code]/page';
import { POST as invoiceRequestPost } from '@/app/api/geo/b2b-vault/invoice-request/route';
import { OpcSandboxReferralCard } from '@/components/opc/opc-sandbox-referral-card';
import {
  computeDoubleSidedPartnerOffer,
  computeMultiTouchCommissionSplits,
  evaluateClickVelocityFraudGate,
  evaluateOpcPartnerLoyaltyTier,
  replayApprovedFraudReviewItem,
} from '@/tree/affiliate/ouroboros-partner';
import {
  MCP_TOOL_DESCRIPTORS,
  SOPHIA_MCP_TOOL_NAMES,
} from '@/tree/mcp-video-agent';
import {
  ZAI_LOCAL_MCP_TOOL_NAMES,
  buildCliLocalMediaMuscleBlock,
} from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';
import {
  evaluatePartnerPayoutTaxReadiness,
  exportPortablePartnerLedgerCsv,
  exportPortablePartnerLedgerJson,
  signOutboundPartnerWebhook,
  verifyOutboundPartnerWebhook,
  type PortablePartnerLedgerRow,
} from '@/land/affiliates/ouroboros-payday-and-exit';

function wrapSqliteAsD1(sqlite: SqliteConn): D1Database {
  const makeStatement = (sql: string, bound: unknown[] = []) => ({
    bind: (...params: unknown[]) => makeStatement(sql, params),
    all: async <T,>() => {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bound as never[])) as T[];
      return { results: rows, success: true, meta: { changes: 0 } };
    },
    first: async <T,>() => {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bound as never[])) as T | undefined;
      return row ?? null;
    },
    run: async () => {
      const stmt = sqlite.prepare(sql);
      const res = stmt.run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes ?? 0) } };
    },
  });
  return {
    prepare: (sql: string) => makeStatement(sql),
  } as unknown as D1Database;
}

describe('Ouroboros Partner, Double-Sided Referral, OPC Loyalty & Risk-Annotated MCP Engine', () => {
  let sqlite: SqliteConn;

  beforeEach(() => {
    cookieSetMock.mockReset();
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL
      );
      CREATE TABLE affiliate_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        code TEXT UNIQUE NOT NULL
      );
      CREATE TABLE affiliate_partners (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        partner_code TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL DEFAULT 'active'
      );
      CREATE TABLE referral_codes (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        user_id TEXT,
        code TEXT UNIQUE NOT NULL
      );
      CREATE TABLE click_events (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        link_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        ip_hash TEXT,
        ua TEXT,
        referrer TEXT,
        country TEXT,
        clicked_at INTEGER NOT NULL
      );
    `);
    sqlite
      .prepare('INSERT INTO users (id, email) VALUES (?, ?)')
      .run('usr-partner-77', 'ceo@firm.io');
    sqlite
      .prepare('INSERT INTO affiliate_partners (id, user_id, partner_code, status) VALUES (?, ?, ?, ?)')
      .run('partner-77', 'usr-partner-77', 'SOVEREIGN77', 'active');
    activeTestDb = wrapSqliteAsD1(sqlite);
  });

  afterEach(() => {
    cleanup();
    sqlite.close();
    activeTestDb = null;
  });

  it('X1: resolves affiliate_partners on /ref/[code], sets 90d sophia_ref cookie, auto-stitches B2B invoice, blocks self-referral, and runs Sandbox Simulator', async () => {
    const element = await ReferralPage({ params: Promise.resolve({ code: 'SOVEREIGN77' }) });
    render(element);

    expect(screen.getByTestId('double-sided-buyer-bonus-pill').textContent).toContain('10% Off');
    expect(screen.getByRole('link', { name: 'Get Started Free' }).getAttribute('href')).toBe(
      '/register?ref=SOVEREIGN77',
    );
    expect(cookieSetMock).toHaveBeenCalledWith(
      'sophia_ref',
      'SOVEREIGN77',
      expect.objectContaining({ maxAge: 90 * 24 * 60 * 60, httpOnly: true, secure: true, sameSite: 'lax' }),
    );

    // Third-party B2B buyer with Cookie: sophia_ref=SOVEREIGN77 gets attribution + buyer bonus
    const validReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/invoice-request', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'sophia_ref=SOVEREIGN77',
      },
      body: JSON.stringify({
        workEmail: 'cfo@acme-buyer.io',
        companyName: 'Acme Corp',
        tierCode: 'MASTER',
        billingRail: 'payoneer_ach_card',
      }),
    });
    const validRes = await invoiceRequestPost(validReq);
    expect(validRes.status).toBe(201);
    const validJson = (await validRes.json()) as {
      partnerRefCode: string | null;
      selfReferralBlocked: boolean;
      buyerBonusApplied?: { discountPct: number; maxDiscountUsd: number };
    };
    expect(validJson.partnerRefCode).toBe('SOVEREIGN77');
    expect(validJson.selfReferralBlocked).toBe(false);
    expect(validJson.buyerBonusApplied).toEqual({ discountPct: 10, maxDiscountUsd: 250 });

    // Self-referral alias (ceo+alias@firm.io vs partner ceo@firm.io) is blocked
    const selfRefReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/invoice-request', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'sophia_ref=SOVEREIGN77',
      },
      body: JSON.stringify({
        workEmail: 'ceo+alias@firm.io',
        companyName: 'Firm LLC',
        tierCode: 'MASTER',
        billingRail: 'payoneer_ach_card',
      }),
    });
    const selfRefRes = await invoiceRequestPost(selfRefReq);
    expect(selfRefRes.status).toBe(201);
    const selfRefJson = (await selfRefRes.json()) as {
      partnerRefCode: string | null;
      selfReferralBlocked: boolean;
      buyerBonusApplied?: { discountPct: number; maxDiscountUsd: number };
    };
    expect(selfRefJson.selfReferralBlocked).toBe(true);
    expect(selfRefJson.partnerRefCode).toBeNull();
    expect(selfRefJson.buyerBonusApplied).toBeUndefined();

    // 1-Click Sandbox Simulator UI renders 6-step SANDBOX_SIMULATION trace in memory
    cleanup();
    render(<OpcSandboxReferralCard locale="en" partnerCode="SOVEREIGN77" />);
    fireEvent.click(screen.getByTestId('opc-sandbox-referral-run-btn'));
    const trace = screen.getByTestId('opc-sandbox-referral-trace');
    expect(trace.textContent).toContain('SANDBOX_SIMULATION');
    expect(trace.textContent).toContain('$499.90');
  });

  it('X2: preserves exact integer cents across all 4 attribution models and quarantines/replays click-velocity spikes', () => {
    const models = ['first_touch', 'last_touch', 'linear_50_50', 'position_40_20_40'] as const;
    const touchpointSets = [
      [{ partnerCode: 'P1', touchedAtMs: 100 }],
      [
        { partnerCode: 'P1', touchedAtMs: 100 },
        { partnerCode: 'P2', touchedAtMs: 200 },
      ],
      [
        { partnerCode: 'P1', touchedAtMs: 100 },
        { partnerCode: 'P2', touchedAtMs: 200 },
        { partnerCode: 'P3', touchedAtMs: 300 },
      ],
      [
        { partnerCode: 'P1', touchedAtMs: 100 },
        { partnerCode: 'P2', touchedAtMs: 200 },
        { partnerCode: 'P3', touchedAtMs: 300 },
        { partnerCode: 'P1', touchedAtMs: 400 },
      ],
    ];

    for (const model of models) {
      for (const touchpoints of touchpointSets) {
        const splits = computeMultiTouchCommissionSplits({
          totalCommissionCents: 49_991, // prime cent amount
          touchpoints,
          model,
        });
        const total = splits.reduce((sum, s) => sum + s.amountCents, 0);
        expect(total).toBe(49_991);
      }
    }

    const pos2 = computeMultiTouchCommissionSplits({
      totalCommissionCents: 10_000,
      touchpoints: touchpointSets[1],
      model: 'position_40_20_40',
    });
    expect(pos2.map((s) => s.amountCents)).toEqual([5000, 5000]);

    const gate = evaluateClickVelocityFraudGate({
      partnerCode: 'P2',
      ipSubnetHash: 'subnet_deadbeef',
      recentClicksInWindow: 42,
      maxClicksPerMinute: 25,
      totalCommissionCents: 49_990,
      touchpoints: touchpointSets[2],
      model: 'position_40_20_40',
    });
    expect(gate.disposition).toBe('ESCROW_FRAUD_REVIEW');
    if (gate.disposition === 'ESCROW_FRAUD_REVIEW') {
      const replayed = replayApprovedFraudReviewItem(gate);
      expect(replayed.disposition).toBe('ESCROW_HOLD_30D');
      expect(replayed.releasedSplits).toEqual(gate.frozenSplits);
    }
  });

  it('X3: computes Double-Sided buyer bonus ($250 cap) and deterministic STANDARD -> PRO -> SOVEREIGN OPC loyalty tiers', () => {
    const masterOffer = computeDoubleSidedPartnerOffer({
      partnerCode: 'sovereign77',
      partnerTier: 'SOVEREIGN',
      licenseTierCode: 'MASTER',
      grossInvoiceCents: 499_900,
    });
    expect(masterOffer.buyerDiscountCents).toBe(25_000);
    expect(masterOffer.netInvoiceCents).toBe(474_900);
    expect(masterOffer.partnerCommissionCents).toBe(49_990);

    // Zero-invoice comped MASTER pays $0; tier bounties are strictly monotonic
    const zeroMaster = computeDoubleSidedPartnerOffer({
      partnerCode: 'sovereign77',
      partnerTier: 'SOVEREIGN',
      licenseTierCode: 'MASTER',
      grossInvoiceCents: 0,
    });
    expect(zeroMaster.partnerCommissionCents).toBe(0);
    const stdMaster = computeDoubleSidedPartnerOffer({
      partnerCode: 'std1',
      partnerTier: 'STANDARD',
      licenseTierCode: 'MASTER',
      grossInvoiceCents: 499_900,
    });
    const proMaster = computeDoubleSidedPartnerOffer({
      partnerCode: 'pro1',
      partnerTier: 'PRO',
      licenseTierCode: 'MASTER',
      grossInvoiceCents: 499_900,
    });
    expect(stdMaster.partnerCommissionCents).toBeLessThan(proMaster.partnerCommissionCents);
    expect(proMaster.partnerCommissionCents).toBeLessThan(masterOffer.partnerCommissionCents);

    const std = evaluateOpcPartnerLoyaltyTier({
      published4kPacksCount: 0,
      verifiedB2bLeadsCount: 2,
      approvedReferralsCount: 0,
    });
    expect(std.tier).toBe('STANDARD');
    expect(std.commissionRatePct).toBe(20);

    const pro = evaluateOpcPartnerLoyaltyTier({
      published4kPacksCount: 1,
      verifiedB2bLeadsCount: 5,
      approvedReferralsCount: 0,
    });
    expect(pro.tier).toBe('PRO');
    expect(pro.commissionRatePct).toBe(25);

    const sov = evaluateOpcPartnerLoyaltyTier({
      published4kPacksCount: 3,
      verifiedB2bLeadsCount: 15,
      approvedReferralsCount: 1,
      meanBrierScore: 0.18,
    });
    expect(sov.tier).toBe('SOVEREIGN');
    expect(sov.commissionRatePct).toBe(30);
  });

  it('X4: annotates all 18 Cloud MCP tools and all 9 Zero-IP zai-local tools without altering exact tool counts', () => {
    expect(SOPHIA_MCP_TOOL_NAMES).toHaveLength(18);
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);

    for (const descriptor of MCP_TOOL_DESCRIPTORS) {
      expect(descriptor.annotations).toBeDefined();
      expect(typeof descriptor.annotations.readOnlyHint).toBe('boolean');
      expect(typeof descriptor.annotations.destructiveHint).toBe('boolean');
      expect(typeof descriptor.annotations.idempotentHint).toBe('boolean');
      expect(typeof descriptor.annotations.openWorldHint).toBe('boolean');
      expect(['safe', 'mutating', 'destructive']).toContain(descriptor.annotations.riskLevel);
    }

    const cliLocalBlock = buildCliLocalMediaMuscleBlock();
    for (const localName of ZAI_LOCAL_MCP_TOOL_NAMES) {
      expect(cliLocalBlock).toContain(`name: "${localName}"`);
    }
    const annotationMatches = cliLocalBlock.match(/annotations:\s*\{\s*readOnlyHint:/g) ?? [];
    expect(annotationMatches).toHaveLength(9);
  });

  it('X5: enforces W-9 / W-8BEN / VN_SELF_DECLARATION tax gate, neutralizes CSV formulas, and verifies HMAC-SHA256 webhooks', async () => {
    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-us',
        country: 'US',
        submittedForms: [],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: false, code: 'TAX_FORM_MISSING_BEFORE_PAYOUT', requiredForm: 'W9' });
    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-us',
        country: 'US',
        submittedForms: ['W9'],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: true, requiredForm: 'W9' });

    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-sg',
        country: 'SG',
        submittedForms: [],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: false, code: 'TAX_FORM_MISSING_BEFORE_PAYOUT', requiredForm: 'W8BEN' });
    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-de',
        country: 'DE',
        submittedForms: ['W8BEN'],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: true, requiredForm: 'W8BEN' });

    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-vn',
        country: 'VN',
        submittedForms: ['W8BEN'],
        amountCents: 49_990,
      }),
    ).toMatchObject({
      allowed: false,
      code: 'TAX_FORM_MISSING_BEFORE_PAYOUT',
      requiredForm: 'VN_SELF_DECLARATION',
    });
    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-vn',
        country: 'VN',
        submittedForms: ['VN_SELF_DECLARATION'],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: true, requiredForm: 'VN_SELF_DECLARATION' });

    expect(
      evaluatePartnerPayoutTaxReadiness({
        partnerId: 'p-unk',
        country: 'INVALID',
        submittedForms: ['W9'],
        amountCents: 49_990,
      }),
    ).toMatchObject({ allowed: false, code: 'TAX_COUNTRY_UNKNOWN', requiredForm: 'UNKNOWN' });

    const ledgerRows: PortablePartnerLedgerRow[] = [
      {
        entryId: 'ent-1',
        partnerId: 'p-sg',
        partnerCode: '=CMD()|bad',
        invoiceId: 'inv-100',
        attributionModel: 'position_40_20_40',
        grossInvoiceCents: 499_900,
        buyerDiscountCents: 25_000,
        commissionCents: 49_990,
        escrowStatus: 'ELIGIBLE',
        taxFormStatus: 'VERIFIED',
        createdAtIso: '2026-12-28T00:00:00.000Z',
      },
    ];
    const jsonExport = exportPortablePartnerLedgerJson(ledgerRows, '2026-12-28T00:00:00.000Z');
    expect(jsonExport.schemaVersion).toBe('sophia.partner_ledger_exit.v1');
    expect(jsonExport.totalCommissionCents).toBe(49_990);

    const csv = exportPortablePartnerLedgerCsv(ledgerRows);
    expect(csv).toContain("'=CMD()|bad");
    expect(csv).not.toContain(',=CMD()|bad');

    const signed = await signOutboundPartnerWebhook({
      payload: { event: 'partner.commission.eligible', amountCents: 49_990 },
      secret: 'whsec_test_ouroboros_secret',
      timestampSec: 1_760_000_000,
    });
    expect(
      await verifyOutboundPartnerWebhook({
        rawBody: signed.rawBody,
        timestampHeader: signed.headers['X-Sophia-Partner-Timestamp'],
        signatureHeader: signed.headers['X-Sophia-Partner-Signature'],
        secret: 'whsec_test_ouroboros_secret',
        nowSec: 1_760_000_120,
      }),
    ).toEqual({ ok: true, timestampSec: 1_760_000_000 });

    // Reject replay > 300s
    expect(
      await verifyOutboundPartnerWebhook({
        rawBody: signed.rawBody,
        timestampHeader: signed.headers['X-Sophia-Partner-Timestamp'],
        signatureHeader: signed.headers['X-Sophia-Partner-Signature'],
        secret: 'whsec_test_ouroboros_secret',
        nowSec: 1_760_000_500,
      }),
    ).toEqual({ ok: false, reason: 'REPLAY_WINDOW_EXCEEDED' });

    // Reject empty webhook secret fail-closed
    expect(
      await verifyOutboundPartnerWebhook({
        rawBody: signed.rawBody,
        timestampHeader: signed.headers['X-Sophia-Partner-Timestamp'],
        signatureHeader: signed.headers['X-Sophia-Partner-Signature'],
        secret: '',
        nowSec: 1_760_000_120,
      }),
    ).toEqual({ ok: false, reason: 'MISSING_SECRET' });

    // Reject body tampering
    expect(
      await verifyOutboundPartnerWebhook({
        rawBody: signed.rawBody.replace('49990', '99999'),
        timestampHeader: signed.headers['X-Sophia-Partner-Timestamp'],
        signatureHeader: signed.headers['X-Sophia-Partner-Signature'],
        secret: 'whsec_test_ouroboros_secret',
        nowSec: 1_760_000_120,
      }),
    ).toEqual({ ok: false, reason: 'SIGNATURE_MISMATCH' });
  });
});
