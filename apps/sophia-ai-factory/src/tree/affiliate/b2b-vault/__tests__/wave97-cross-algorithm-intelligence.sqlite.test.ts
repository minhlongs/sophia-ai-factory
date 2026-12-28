/**
 * Wave 97 Real-SQLite Cross-Algorithm Intelligence Verification Suite (Circuits A1–A5, A8).
 *
 * Verifies against real `node:sqlite` `DatabaseSync(':memory:')` wrapped as D1Database:
 * - A1: Policy-Drift/Shaving Veto + 2-Regime Yield-Bandit (Sparse Regime 1 & Dense Thompson Regime 2)
 * - A2: `watch_price_drift` persistence + 24/7 Price-Drift Watchdog sweep (incl. `tier_c_hobby` + dedupe)
 * - A3: Adaptive Decision-Velocity x Safari-ITP Cadence (`[2, 5, 9]` vs `[3, 7, 14]`)
 * - A4: `workflow_automation_and_dev_ops` preset + Sophia Flat BYOK economics + seat-density whale bonus
 * - A5 & A8: Lanczos binomial shaving guard + zero-write `sub_id`/Shapley gateway + zero-PII MCP demand signals
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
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

let activeSqlite: SqliteConn;
let activeD1: WorkersD1Database;

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeD1),
  createServerClient: vi.fn(() => activeD1),
  tryCreateServerClientSync: vi.fn(() => activeD1),
}));

vi.mock('@/seed/security/rate-limiting-middleware', () => ({
  checkRateLimit: vi.fn(async () => ({ success: true, remaining: 19, reset: Date.now() + 60_000 })),
  getClientIdentifier: vi.fn(() => '203.0.113.97'),
}));

const sendEmailSpy = vi.fn<
  (params: { to: string; subject?: string; text?: string; headers?: Record<string, string> }) => Promise<{
    success: boolean;
    messageId: string;
    provider: 'dry-run';
  }>
>(async () => ({
  success: true,
  messageId: 'dry_run_w97_msg',
  provider: 'dry-run' as const,
}));

vi.mock('@/tree/email/sender', () => ({
  sendEmail: (params: { to: string; subject?: string; text?: string; headers?: Record<string, string> }) =>
    sendEmailSpy(params),
}));

import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  planAdjacentSaasCrossSells,
  queryAnonymizedB2bVaultDemandSignals,
  signOwnedEmailChannelToken,
} from '@/tree/affiliate/b2b-vault';
import {
  computeDeterministicComparisonRoi,
  computeDeterministicSaasRoi,
  resolveSaasRoiPreset,
} from '@/tree/affiliate/geo-landing/geo-roi-calculator';
import { resolveGeoComparisonPage } from '@/tree/affiliate/geo-landing/geo-affiliate-compiler';
import {
  computeThreeStageFunnelShapleyWeights,
  evaluateCloudClickToSignupShaving,
} from '@/tree/affiliate/optimization/lanczos-binomial-shaving-guard';
import {
  ingestExternalPolicyHistoryEvents,
  type ZaiMaster347LiveOverlay,
} from '@/tree/affiliate/zai-radar/zai-policy-history-ledger';
import { executeSophiaMcpToolAsync } from '@/tree/mcp-video-agent/mcp-tool-handlers';
import {
  ensureB2bStackVaultSchema,
  resolveAdaptiveCrossSellCadenceDays,
  runB2bPriceDriftWatchdogSweep,
  runB2bStackCrossSellSweep,
  saveB2bScenario,
  upsertB2bStackLead,
} from '@/forest/b2b-vault';
import { POST as capturePost } from '@/app/api/geo/b2b-vault/capture/route';
import { GET as outGet } from '@/app/api/geo/b2b-vault/out/[slug]/route';

function createTenantSettingsTable(sqlite: SqliteConn): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS tenant_settings (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      value TEXT NOT NULL,
      schema_version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(tenant_id, namespace)
    )
  `);
}

describe('Wave 97 — Cross-Algorithm Intelligence OS (Circuits A1–A5, A8)', () => {
  beforeEach(() => {
    activeSqlite = new DatabaseSync(':memory:');
    createTenantSettingsTable(activeSqlite);
    activeD1 = wrapSqliteAsD1(activeSqlite);
    sendEmailSpy.mockClear();
  });

  it('A1: vetoes policy-drifted/shaving programs, ranks Regime 1 yield (sophia wins Stage 3), and activates deterministic Regime 2 Thompson Sampling', () => {
    const liveOverlays: Record<string, ZaiMaster347LiveOverlay> = {
      'make.com': {
        domain: 'make.com',
        lastVerifiedAtIso: '2026-12-28T00:00:00Z',
        commissionRatePct: 0,
        cookieDays: 0,
        decision: 'REJECT',
        auditBucket: 'POLICY_BLOCKED',
        platform: 'direct',
        commissionSummary: 'Paused',
        hasPolicyDrift: true,
        driftSummary: 'Program paused',
        evidenceUrl: 'https://www.make.com/en/partners-directory',
        evidenceSha256: null,
      },
      'activepieces.com': {
        domain: 'activepieces.com',
        lastVerifiedAtIso: '2026-12-28T00:00:00Z',
        commissionRatePct: 0,
        cookieDays: 30,
        decision: 'REJECT',
        auditBucket: 'REJECT',
        platform: 'firstpromoter',
        commissionSummary: '0%',
        hasPolicyDrift: true,
        driftSummary: 'Commission cut to 0%',
        evidenceUrl: 'https://www.activepieces.com',
        evidenceSha256: null,
      },
    };

    const sparsePlan = planAdjacentSaasCrossSells({
      primaryNiche: 'analytics_data',
      watchedSlugs: ['cometly'],
      leadTier: 'tier_a_whale',
      consentVerified: true,
      unsubscribedAt: null,
      mode: 'drip',
      liveOverlays,
      monthlyVerifiedConversions: 12,
    });

    expect(sparsePlan).toHaveLength(3);
    expect(sparsePlan[0]?.program.slug).not.toBe('make');
    expect(sparsePlan[0]?.program.slug).not.toBe('activepieces');
    expect(sparsePlan[0]?.selectionRegime).toBe('deterministic_yield_ranked');
    expect(sparsePlan[2]?.program.slug).toBe('sophia-ai-factory');
    expect(sparsePlan[2]?.riskAdjustedYieldScore).toBeGreaterThan(50);

    const denseInput = {
      primaryNiche: 'analytics_data' as const,
      watchedSlugs: ['cometly'],
      leadTier: 'tier_a_whale' as const,
      consentVerified: true,
      unsubscribedAt: null,
      mode: 'permalink_preview' as const,
      monthlyVerifiedConversions: 180,
      accountAgeDays: 45,
      deterministicSeed: 42_097,
      armStatsBySlug: {
        make: { impressions: 2_000, conversions: 12, totalRewardCents: 12_000 },
        activepieces: { impressions: 2_000, conversions: 210, totalRewardCents: 420_000 },
        dub: { impressions: 2_000, conversions: 10, totalRewardCents: 10_000 },
        lemlist: { impressions: 2_000, conversions: 90, totalRewardCents: 270_000 },
        rewardful: { impressions: 2_000, conversions: 20, totalRewardCents: 40_000 },
        refgrow: { impressions: 2_000, conversions: 15, totalRewardCents: 30_000 },
        cal: { impressions: 2_000, conversions: 10, totalRewardCents: 15_000 },
        'sophia-ai-factory': { impressions: 2_000, conversions: 250, totalRewardCents: 1_492_500 },
        opusclip: { impressions: 2_000, conversions: 20, totalRewardCents: 15_000 },
        submagic: { impressions: 2_000, conversions: 20, totalRewardCents: 18_000 },
        beehiiv: { impressions: 2_000, conversions: 20, totalRewardCents: 25_000 },
      },
    };

    const run1 = planAdjacentSaasCrossSells(denseInput);
    const run2 = planAdjacentSaasCrossSells(denseInput);
    expect(run1[0]?.selectionRegime).toBe('thompson_sampling_bandit');
    expect(run1.map((r) => r.program.slug)).toEqual(run2.map((r) => r.program.slug));
    expect(run1[0]?.program.slug).toBe('activepieces');
  });

  it('A2: persists watch_price_drift on capture, alerts opted-in tier_c_hobby leads with signed replacement on downgrade, and deduplicates repeat runs', async () => {
    const captureReq = new NextRequest('https://aff.mekongmind.com/api/geo/b2b-vault/capture', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'aff.mekongmind.com' },
      body: JSON.stringify({
        slug: 'make',
        mode: 'review',
        locale: 'en',
        monthlyUnits: 1,
        teamSeats: 1,
        hourlyLaborRateCents: 1_500,
        usageMode: 'one_off',
        email: 'solo@gmail.com',
        watchPriceDrift: true,
      }),
    });
    const res = await capturePost(captureReq);
    expect(res.status).toBe(201);
    const body = (await res.json()) as { ok: boolean; leadId: string; leadTier: string };
    expect(body.ok).toBe(true);
    expect(body.leadTier).toBe('tier_c_hobby');

    // Verify Double-Opt-In and set created_at before drift event
    activeSqlite
      .prepare(`UPDATE b2b_stack_leads SET consent_verified = 1, created_at = ? WHERE lead_id = ?`)
      .run('2026-12-01T00:00:00.000Z', body.leadId);

    const row = activeSqlite
      .prepare(`SELECT watch_price_drift FROM b2b_stack_leads WHERE lead_id = ?`)
      .get(body.leadId) as { watch_price_drift: number };
    expect(row.watch_price_drift).toBe(1);

    await ingestExternalPolicyHistoryEvents(activeD1, [
      {
        id: 'evt_w97_make_cut',
        dedupeKey: 'w97:make.com:terms_cut:5:15',
        domain: 'make.com',
        brandName: 'Make.com',
        sourceSheet: 'inhouse_top147',
        detectedAtIso: '2026-12-20T12:00:00.000Z',
        detectedBy: 'sophia_edge_cron',
        verdict: 'terms_cut',
        isCritical: true,
        previousDecision: 'PRIORITY',
        newDecision: 'REJECT',
        previousRatePct: 20,
        newRatePct: 5,
        previousCookieDays: 120,
        newCookieDays: 15,
        summaryVi: 'Make.com giảm hoa hồng xuống 5%',
        summaryEn: 'Make.com cut commission rate from 20% to 5%',
        evidenceUrl: 'https://www.make.com/en/partners-directory',
        previousSha256: null,
        currentSha256: null,
      },
    ]);

    sendEmailSpy.mockClear();
    const firstSweep = await runB2bPriceDriftWatchdogSweep(
      activeD1,
      Date.parse('2026-12-28T00:00:00.000Z'),
    );
    expect(firstSweep.alertsSent).toBe(1);
    expect(firstSweep.dispatches[0]?.leadId).toBe(body.leadId);
    expect(firstSweep.dispatches[0]?.replacementSlug).toBeTruthy();
    expect(firstSweep.dispatches[0]?.replacementOwnedEmailUrl).toContain('src=owned_email');
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);

    // Repeat run must deduplicate via notified_drift_keys_json
    const secondSweep = await runB2bPriceDriftWatchdogSweep(
      activeD1,
      Date.parse('2026-12-28T01:00:00.000Z'),
    );
    expect(secondSweep.alertsSent).toBe(0);
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
  });

  it('A3: compresses cross-sell cadence to [2, 5, 9] for high-velocity whales while keeping [3, 7, 14] for standard leads', async () => {
    await ensureB2bStackVaultSchema(activeD1);
    const createdIso = '2026-12-01T00:00:00.000Z';
    const scenario = await saveB2bScenario(activeD1, {
      slug: 'cometly',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 100,
      teamSeats: 15,
      hourlyRateCents: 6_500,
      usageMode: 'ai_automation_continuous',
      estimatedSpendCents: 49_900,
      estimatedSavingsCents: 500_000,
      breakEvenDays: 3,
      leadScore: 95,
      leadTier: 'tier_a_whale',
      nowIso: createdIso,
    });

    const whaleLead = await upsertB2bStackLead(activeD1, {
      email: 'vp-growth@whale.io',
      emailDomain: 'whale.io',
      isWorkEmail: true,
      latestScenarioId: scenario.scenarioId,
      primaryNiche: 'analytics_data',
      watchedSlug: 'cometly',
      leadScore: 95,
      leadTier: 'tier_a_whale',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: null,
      nowIso: createdIso,
    });
    const standardLead = await upsertB2bStackLead(activeD1, {
      email: 'ops@standard.io',
      emailDomain: 'standard.io',
      isWorkEmail: true,
      latestScenarioId: null,
      primaryNiche: 'analytics_data',
      watchedSlug: 'cometly',
      leadScore: 55,
      leadTier: 'tier_b_pro',
      firstTrafficChannel: 'organic_web',
      verifyTokenHash: null,
      nowIso: createdIso,
    });

    activeSqlite
      .prepare(`UPDATE b2b_stack_leads SET consent_verified = 1 WHERE lead_id IN (?, ?)`)
      .run(whaleLead.leadId, standardLead.leadId);

    expect(
      resolveAdaptiveCrossSellCadenceDays({
        lead: whaleLead,
        scenario,
        watchedPrograms: [],
      }),
    ).toEqual([2, 5, 9]);
    expect(
      resolveAdaptiveCrossSellCadenceDays({
        lead: standardLead,
        scenario: null,
        watchedPrograms: [],
      }),
    ).toEqual([3, 7, 14]);

    // At Day 2: only the high-velocity whale fires Stage 1; standard lead waits until Day 3
    const day2Sweep = await runB2bStackCrossSellSweep(
      activeD1,
      Date.parse('2026-12-03T00:00:00.000Z'),
    );
    expect(day2Sweep.sent).toBe(1);
    expect(day2Sweep.dispatches[0]?.leadId).toBe(whaleLead.leadId);
    expect(day2Sweep.dispatches[0]?.stage).toBe(1);
  });

  it('A4: maps make to workflow_automation_and_dev_ops, models Sophia flat BYOK economics, and applies seat-density bonus only for >= 10 seats', () => {
    expect(resolveSaasRoiPreset('make').id).toBe('workflow_automation_and_dev_ops');
    expect(resolveSaasRoiPreset('activepieces').id).toBe('workflow_automation_and_dev_ops');
    expect(resolveSaasRoiPreset('sophia-ai-factory').id).toBe('byok_vs_credit_video_stack');

    const compModel = resolveGeoComparisonPage('sophia-vs-heygen-saas', { locale: 'en' });
    const compRoi = computeDeterministicComparisonRoi(compModel, {
      monthlyUnits: 150,
      teamSeats: 10,
      hourlyLaborRateCents: 5_000,
      usageMode: 'ai_automation_continuous',
    });
    // Sophia BYOK has $0 extra-seat tax and $5.40/15-min marginal cost vs HeyGen credit overages + $20/seat
    expect(compRoi.leftResult.estimatedSaasSpendMonthlyCents).toBeLessThan(
      compRoi.rightResult.estimatedSaasSpendMonthlyCents,
    );
    expect(compRoi.leftResult.calculationBasis).toContain('seats(9*0c)');
    expect(compRoi.leftResult.calculationBasis).toContain('vol(9*540c)');

    // Seat-density bonus applies for >= 10 seats (+15) and >= 25 seats (+25), 0 for 1 seat
    const seat1 = computeDeterministicSaasRoi({
      slug: 'make',
      brandName: 'Make.com',
      network: 'direct',
      startingPriceUsd: 9,
      recurringPct: 20,
      verifiedAtIso: '2026-12-28T00:00:00Z',
      evidenceDigestSha256: 'a'.repeat(64),
      monthlyUnits: 5,
      teamSeats: 1,
      hourlyLaborRateCents: 1_500,
      usageMode: 'one_off',
    });
    const seat25 = computeDeterministicSaasRoi({
      slug: 'make',
      brandName: 'Make.com',
      network: 'direct',
      startingPriceUsd: 9,
      recurringPct: 20,
      verifiedAtIso: '2026-12-28T00:00:00Z',
      evidenceDigestSha256: 'a'.repeat(64),
      monthlyUnits: 5,
      teamSeats: 25,
      hourlyLaborRateCents: 1_500,
      usageMode: 'one_off',
    });
    expect(seat25.leadScore - seat1.leadScore).toBeGreaterThanOrEqual(25);
  });

  it('A5 & A8: detects Lanczos binomial shaving, attaches zero-write sub_id + Shapley header on /out/[slug], and exposes zero-PII demand signals via MCP', async () => {
    const shaving = evaluateCloudClickToSignupShaving({
      highIntentClicks: 120,
      observedTrialSignups: 0,
      expectedClickToTrialRate: 0.035,
    });
    expect(shaving.verdict).toBe('CRITICAL_BROKEN_TRACKING_OR_SHAVING');
    expect(shaving.isCritical).toBe(true);
    expect(shaving.pValue).toBeLessThan(0.02);

    const shapleyAll = computeThreeStageFunnelShapleyWeights({
      videoDiscovery: true,
      tcoPermalink: true,
      ownedEmail: true,
    });
    expect(
      Number(
        (
          shapleyAll.videoDiscoveryWeight +
          shapleyAll.tcoPermalinkWeight +
          shapleyAll.ownedEmailWeight
        ).toFixed(4),
      ),
    ).toBe(1);

    const sig = await signOwnedEmailChannelToken('lead_w97_1', 'cometly');
    const outReq = new NextRequest(
      `https://aff.mekongmind.com/api/geo/b2b-vault/out/cometly?src=owned_email&lid=lead_w97_1&sig=${sig}&stage=2&sc=scen123&track=Ab12Cd34`,
    );
    const outRes = await outGet(outReq, { params: Promise.resolve({ slug: 'cometly' }) });
    expect(outRes.status).toBe(302);
    const loc = outRes.headers.get('location') ?? '';
    expect(loc).toContain('sub_id=vlt_s2_scen123');
    const shapleyHeader = JSON.parse(outRes.headers.get('x-b2b-shapley-weights') ?? '{}') as {
      videoDiscoveryWeight: number;
      tcoPermalinkWeight: number;
      ownedEmailWeight: number;
      activeTouchCount: number;
    };
    expect(shapleyHeader.activeTouchCount).toBe(3);
    expect(
      Number(
        (
          shapleyHeader.videoDiscoveryWeight +
          shapleyHeader.tcoPermalinkWeight +
          shapleyHeader.ownedEmailWeight
        ).toFixed(4),
      ),
    ).toBe(1);

    // A8: Seed SQLite scenarios and verify zero-PII demand signals returned by MCP telemetry
    await ensureB2bStackVaultSchema(activeD1);
    await saveB2bScenario(activeD1, {
      tenantScopeId: DEFAULT_OPERATOR_TENANT_SCOPE_ID,
      slug: 'cometly',
      mode: 'review',
      locale: 'en',
      monthlyUnits: 100,
      teamSeats: 10,
      hourlyRateCents: 6_500,
      usageMode: 'ai_automation_continuous',
      estimatedSpendCents: 49_900,
      estimatedSavingsCents: 300_000,
      breakEvenDays: 4,
      leadScore: 95,
      leadTier: 'tier_a_whale',
    });

    const signals = await queryAnonymizedB2bVaultDemandSignals(activeD1);
    expect(signals).toHaveLength(1);
    expect(signals[0]?.slug).toBe('cometly');
    expect(signals[0]?.whaleScenarioCount).toBe(1);
    expect(signals[0]?.demandBoostMultiplier).toBeGreaterThan(1);
    expect(Object.keys(signals[0] ?? {})).not.toContain('email');
    expect(Object.keys(signals[0] ?? {})).not.toContain('leadId');

    const mcpRes = await executeSophiaMcpToolAsync(
      'sophia_pull_marketing_telemetry',
      {
        campaignId: 'camp_w97',
        brandName: 'Cometly',
        network: 'firstpromoter',
        expectedUsd: 500,
        reportedPortalUsd: 500,
        observedTrialSignups: 0,
        expectedClickToTrialRate: 0.035,
        hookVariants: [
          {
            variantId: 'short_01',
            subId: 'cmt_sh1',
            impressions3s: 10_000,
            retainedAt3s: 6_000,
            bridgeClicks: 400,
            couponCopies: 200,
            outboundVendorClicks: 160,
            attributedRevenueUsd: 500,
          },
        ],
      },
      { ownerId: 'owner_w97', db: activeD1 },
    );
    expect(mcpRes.ok).toBe(true);
    if (mcpRes.ok) {
      const payload = mcpRes.data as {
        shavingGuard?: { verdict: string; isCritical: boolean };
        bottleneckDiagnosis: { code: string };
        b2bVaultDemandSignals?: Array<{ slug: string; whaleScenarioCount: number }>;
      };
      expect(payload.shavingGuard?.verdict).toBe('CRITICAL_BROKEN_TRACKING_OR_SHAVING');
      expect(payload.bottleneckDiagnosis.code).toBe('STAGE_4_ATTRIBUTION_RECONCILIATION_GAP');
      expect(payload.b2bVaultDemandSignals?.[0]?.slug).toBe('cometly');
      expect(payload.b2bVaultDemandSignals?.[0]?.whaleScenarioCount).toBe(1);
    }
  });
});
