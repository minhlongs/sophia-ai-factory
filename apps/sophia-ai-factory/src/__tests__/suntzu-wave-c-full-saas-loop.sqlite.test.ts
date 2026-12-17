/**
 * Wave C — Full 8-Node Sun Tzu Global SaaS Affiliate KOL E2E SQLite Loop Test
 *
 * Exercises the complete SaaS lifecycle end-to-end:
 *   Node 1: Persona-Offer Fit & Anchor Stack hydration
 *   Node 2: Miếu Toán Payback-90d ($29/mo x 30% recurring 12m, Hybrid $0.45 -> GREEN_GO)
 *   Node 3: Capital Ladder Tier 1.5 + Hư Thực Payback-90d routing
 *   Node 4: Hybrid 12s/48s A-Roll extraction (>= 75% HeyGen credit savings)
 *   Node 5: /c/[slug]?src={campaignId} -> /api/track/{linkId}?cid={campaignId} -> tracking_clicks.source_campaign_id
 *   Node 6: Day 15 Initial (roi_conv_*) + Day 45 Renewal (roi_renew_*) -> 1 conversion, 2x revenue, Day-0 cost preserved
 *   Node 7: Day 2 HOLD_TRIAL_BAKING protection during 14-day Free Trial
 *   Node 8: Hook Vault auto-seed + 4-metric ROI/clicks sync + 80/20 winning hook injection into next video
 *
 * @module __tests__/suntzu-wave-c-full-saas-loop.sqlite.test
 */

import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { assertPersonaOfferFit } from '@/tree/video/persona/persona-offer-fit';
import { parsePayback90dCommissionUsdFromTerms } from '@/tree/affiliate/offers/commission-terms-parser';
import { evaluateMieuToan } from '@/tree/strategy/mieu-toan-evaluator';
import { evaluateCapitalTier } from '@/tree/strategy/capital-ladder';
import { routeChannelStrategy } from '@/tree/strategy/hu-thuc-channel-router';
import { extractHybridARollScript } from '@/tree/video/render/hybrid-aroll-extractor';
import {
  resolveAnchorItemUrl,
  sanitizeSourceCampaignId,
} from '@/tree/aeo/kol-toolkit-builder';
import { evaluateCampaignScaling } from '@/tree/affiliate/scaling/auto-campaign-scaler';
import { runDailyWarRoomScaler } from '@/forest/cron/daily-war-room-scaler-cron';
import {
  computeDeterministicHookRoll,
  loadActivePersonaHooks,
  resolvePersonaHookDirectiveForCampaign,
  seedPersonaHookBestEffort,
  selectNextPersonaHookDirective,
} from '@/tree/strategy/persona-hook-selector';
import { syncPersonaHooksFromRoi } from '@/land/strategy/persona-hook-vault-service';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { synthesizeNicheScript } from '@/tree/video/render/niche-script-synthesizer';

const FULL_LOOP_DDL = `
CREATE TABLE IF NOT EXISTS tracking_links (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT,
  destination_url TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS tracking_clicks (
  id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL,
  ts TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  referrer TEXT,
  country TEXT,
  source_campaign_id TEXT
);
CREATE TABLE IF NOT EXISTS roi_records (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  roi REAL NOT NULL DEFAULT 0,
  channel TEXT,
  recorded_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS persona_hook_vault (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  persona_id TEXT NOT NULL,
  campaign_id TEXT,
  hook_pattern TEXT NOT NULL,
  zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
  angle_type TEXT NOT NULL DEFAULT 'contrarian',
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

describe('Wave C — Complete 8-Node Sun Tzu SaaS Affiliate KOL Business Loop', () => {
  it('executes Nodes 1-8 end-to-end: $29/mo SaaS -> Hybrid $0.45 -> /c/[kol]?src= -> Day 2 HOLD -> Day 15 Initial + Day 45 Renewal -> 80/20 Hook Injection', async () => {
    const fake = createFakeD1([FULL_LOOP_DDL]);
    const db = fake as unknown as D1Database;
    const tenantId = 'ws_kol_1';
    const personaId = 'pers_devtools_1';
    const campaignId = 'camp_saas_video_12';

    // Node 1: Persona-Offer Fit
    expect(
      assertPersonaOfferFit({ displayName: 'Minh SaaS', niche: 'b2b_saas' }, 'saas_global'),
    ).toEqual({ ok: true });

    // Node 2: Miếu Toán Payback-90d ($29/mo x 30% recurring 12m, B2B 3% churn = $25.32) + Hybrid $0.45 -> GREEN_GO
    const payback90d = parsePayback90dCommissionUsdFromTerms('30% recurring 12 months', {
      productPriceUsd: 29,
      segment: 'b2b',
    });
    expect(payback90d).toBeCloseTo(25.32, 2);

    const mieuToan = evaluateMieuToan({
      offerId: 'offer_saas_29',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 8.7,
      payback90dCommissionUsd: payback90d,
      renderMode: 'TIER_1_5_HYBRID_20_80',
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });
    expect(mieuToan.verdict).toBe('GREEN_GO');
    expect(mieuToan.metrics.breakEvenViews).toBeLessThan(100);

    // Node 3: Capital Ladder Tier 1.5 & Hư Thực Payback-90d ($25.33 >= $25 -> Cold FYP viable!)
    const ladder = evaluateCapitalTier({
      currentTier: 'TIER_0_SCOUT',
      scoutPassed: true,
      preferHybrid: true,
      probeVideosIn72h: 0,
    });
    expect(ladder.recommendedTier).toBe('TIER_1_5_HYBRID_20_80');
    const huThuc = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: 8.7,
      payback90dCommissionUsd: payback90d,
      productName: 'Linear',
    });
    expect(huThuc.shouldSwitch).toBe(false);

    // Node 4: Hybrid 12s/48s A-Roll Extraction
    const fullNarration = Array.from({ length: 135 }, (_, i) =>
      i === 0 ? 'Stop' : i === 134 ? 'now.' : `word${i}`,
    ).join(' ');
    const aRoll = extractHybridARollScript(fullNarration);
    expect(aRoll.aRollWordCount).toBeLessThanOrEqual(30);
    expect(aRoll.creditSavingsRatio).toBeGreaterThanOrEqual(0.75);

    // Node 5: Cross-Tool Attribution (/c/[slug]?src=camp_saas_video_12 -> /api/track/Ab12Cd34?cid=camp_saas_video_12)
    expect(sanitizeSourceCampaignId(campaignId)).toBe(campaignId);
    expect(sanitizeSourceCampaignId('bad; DROP TABLE')).toBeUndefined();

    const toolkitHref = resolveAnchorItemUrl(
      { id: 'tool_2', name: 'Notion', category: 'Docs', tagline: '', trackLinkId: 'Ab12Cd34' },
      'https://aff.mekongmind.com',
      campaignId,
    );
    expect(toolkitHref).toBe(`https://aff.mekongmind.com/api/track/Ab12Cd34?cid=${campaignId}`);

    // Seed tracking_links (belongs to tool_2 / different campaign) + 20 cross-tool clicks attributed via source_campaign_id
    const day0Ms = Date.UTC(2026, 10, 1, 12, 0, 0);
    const day2Ms = day0Ms + 2 * 24 * 3_600_000;
    const day15Ms = day0Ms + 15 * 24 * 3_600_000;
    const day45Ms = day0Ms + 45 * 24 * 3_600_000;

    fake._db
      .prepare(`INSERT INTO tracking_links (id, tenant_id, campaign_id, destination_url, active) VALUES (?, ?, ?, ?, 1)`)
      .run('Ab12Cd34', tenantId, 'camp_other_tool', 'https://notion.so');
    for (let i = 0; i < 20; i++) {
      fake._db
        .prepare(
          `INSERT INTO tracking_clicks (id, link_id, ts, source_campaign_id) VALUES (?, ?, ?, ?)`,
        )
        .run(`clk_${i}`, 'Ab12Cd34', new Date(day45Ms - 3_600_000).toISOString(), campaignId);
    }

    // Node 7: Day 2 during 14-day Free Trial -> HOLD_TRIAL_BAKING (NOT killed!)
    const day2Decision = evaluateCampaignScaling({
      campaignId,
      hookName: 'Stop paying $99/seat for slow legacy tools.',
      niche: 'saas_global',
      impressions: 1200,
      clicks: 20,
      conversions: 0,
      totalEarningsCents: 0,
      totalCostCents: 45,
      observedWindowHours: (day2Ms - day0Ms) / 3_600_000,
      publishedVideosCount: 1,
    });
    expect(day2Decision.action).toBe('HOLD_TRIAL_BAKING');

    // Node 6: Day-0 render ($0.45) + Day-15 Initial ($8.70) + Day-45 Renewal ($8.70)
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
         VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
      )
      .run('roi_render_v12', tenantId, campaignId, 0, 45, day0Ms);
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
         VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
      )
      .run('roi_conv_m1', tenantId, campaignId, 870, 0, day15Ms);
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
         VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
      )
      .run('roi_renew_m2', tenantId, campaignId, 870, 0, day45Ms);

    const emitted: Array<{ data: { evaluatedMetrics: Array<Record<string, unknown>> } }> = [];
    const cronRes = await runDailyWarRoomScaler({
      db,
      nowMs: () => day45Ms + 3_600_000,
      sendEvent: vi.fn(async (e) => {
        emitted.push(e as unknown as { data: { evaluatedMetrics: Array<Record<string, unknown>> } });
      }),
    });
    expect(cronRes.success).toBe(true);
    const metric = emitted[0]?.data.evaluatedMetrics[0];
    expect(metric?.clicks).toBe(20); // Cross-tool clicks attributed to source_campaign_id!
    expect(metric?.conversions).toBe(1); // Renewal NOT double-counted!
    expect(metric?.totalEarningsCents).toBe(1740); // Initial + Renewal revenue summed!
    expect(metric?.totalCostCents).toBe(45); // Day-0 render cost preserved 45 days later!

    // Node 8: Auto-seed Hook Vault -> Sync 4 metrics -> 80/20 Winning Hook Injection into Next Video
    const seeded = await seedPersonaHookBestEffort(db, {
      tenantId,
      personaId,
      campaignId,
      hookPattern: 'Stop paying $99/seat for slow legacy tools.',
    });
    expect(seeded).toBe(true);

    const syncRes = await syncPersonaHooksFromRoi(db, tenantId, personaId);
    expect(syncRes.hooksUpdated).toBe(1);
    expect(syncRes.promotedToWinning).toBe(1);

    const activeHooks = await loadActivePersonaHooks(db, tenantId, personaId);
    expect(activeHooks[0]?.clicks).toBe(20);
    expect(activeHooks[0]?.conversions).toBe(1);
    expect(activeHooks[0]?.revenueCents).toBe(1740);
    expect(activeHooks[0]?.costCents).toBe(45);
    expect(activeHooks[0]?.angleType).toBe('winning');

    // 80% Chính Binh slot (roll=10) injects winning hook into next video script; 20% Kỳ Binh slot (roll=90) requests contrarian
    const chinhBinh = selectNextPersonaHookDirective(personaId, activeHooks, 10);
    expect(chinhBinh.mode).toBe('winning');
    expect(chinhBinh.winningHook).toBe('Stop paying $99/seat for slow legacy tools.');

    const kyBinh = selectNextPersonaHookDirective(personaId, activeHooks, 90);
    expect(kyBinh.mode).toBe('contrarian');

    const nextPlan = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      jurisdiction: 'US',
      affiliateCode: 'aff_linear_1',
      locale: 'en',
    });
    expect(nextPlan.ok).toBe(true);
    if (nextPlan.ok) {
      const nextScript = synthesizeNicheScript(nextPlan.value, 'en', {
        winningHook: chinhBinh.winningHook,
        hybridFormat: true,
      });
      expect(nextScript.scenes[0]?.narrationText).toBe('Stop paying $99/seat for slow legacy tools.');
    }
  });

  it('handles hook vault clicks-only sync, empty hooks fallback, and contrarian-only selection cleanly', async () => {
    const fake = createFakeD1([FULL_LOOP_DDL]);
    const db = fake as unknown as D1Database;

    // Empty hooks -> contrarian exploration directive
    const emptyDirective = selectNextPersonaHookDirective('pers_empty', [], 5);
    expect(emptyDirective.mode).toBe('contrarian');
    expect(emptyDirective.winningHook).toBeUndefined();

    // Seed a clicks-only campaign (no roi_records yet) + verify sync updates clicks
    fake._db
      .prepare(`INSERT INTO tracking_links (id, tenant_id, campaign_id, destination_url, active) VALUES (?, ?, ?, ?, 1)`)
      .run('LkClicks1', 'ws_clicks', 'camp_clicks_only', 'https://linear.app');
    fake._db
      .prepare(`INSERT INTO tracking_clicks (id, link_id, ts, source_campaign_id) VALUES (?, ?, ?, ?)`)
      .run('c1', 'LkClicks1', new Date().toISOString(), 'camp_clicks_only');

    expect(
      await seedPersonaHookBestEffort(db, {
        tenantId: 'ws_clicks',
        personaId: 'pers_clicks',
        campaignId: 'camp_clicks_only',
        hookPattern: 'Why 80% of engineering teams ditch Jira.',
      }),
    ).toBe(true);

    const syncClicksOnly = await syncPersonaHooksFromRoi(db, 'ws_clicks', 'pers_clicks');
    expect(syncClicksOnly.hooksUpdated).toBe(1);

    const hooks = await loadActivePersonaHooks(db, 'ws_clicks', 'pers_clicks');
    expect(hooks[0]?.clicks).toBe(1);
    expect(hooks[0]?.angleType).toBe('contrarian');

    // Only contrarian hooks exist -> even an 80% slot (roll=10) falls back to contrarian
    const contrarianOnlyDirective = selectNextPersonaHookDirective('pers_clicks', hooks, 10);
    expect(contrarianOnlyDirective.mode).toBe('contrarian');

    // Empty inputs fail closed cleanly
    expect(
      await seedPersonaHookBestEffort(db, {
        tenantId: '',
        personaId: 'pers_clicks',
        campaignId: 'camp_clicks_only',
        hookPattern: 'x',
      }),
    ).toBe(false);
    expect(await loadActivePersonaHooks(db, '', 'pers_clicks')).toEqual([]);

    // Second clicks-only sync with no new clicks is a no-op (hooksUpdated === 0)
    const noopSync = await syncPersonaHooksFromRoi(db, 'ws_clicks', 'pers_clicks');
    expect(noopSync.hooksUpdated).toBe(0);

    // Cross-tenant PK isolation: two tenants using the same campaignId do NOT collide
    expect(
      await seedPersonaHookBestEffort(db, {
        tenantId: 'ws_tenant_a',
        personaId: 'pers_1',
        campaignId: 'camp_shared_name',
        hookPattern: 'Tenant A winning hook',
        angleType: 'winning',
      }),
    ).toBe(true);
    expect(
      await seedPersonaHookBestEffort(db, {
        tenantId: 'ws_tenant_b',
        personaId: 'pers_1',
        campaignId: 'camp_shared_name',
        hookPattern: 'Tenant B winning hook',
        angleType: 'winning',
      }),
    ).toBe(true);
    const tenantAHooks = await loadActivePersonaHooks(db, 'ws_tenant_a', 'pers_1');
    const tenantBHooks = await loadActivePersonaHooks(db, 'ws_tenant_b', 'pers_1');
    expect(tenantAHooks).toHaveLength(1);
    expect(tenantBHooks).toHaveLength(1);
    expect(tenantAHooks[0]?.hookPattern).toBe('Tenant A winning hook');
    expect(tenantBHooks[0]?.hookPattern).toBe('Tenant B winning hook');

    // Deterministic roll + resolvePersonaHookDirectiveForCampaign returns consistent directive
    const roll1 = computeDeterministicHookRoll('pers_1', 'camp_next_1');
    const roll2 = computeDeterministicHookRoll('pers_1', 'camp_next_1');
    expect(roll1).toBe(roll2);
    expect(roll1).toBeGreaterThanOrEqual(0);
    expect(roll1).toBeLessThan(100);
    const directive = await resolvePersonaHookDirectiveForCampaign(
      db,
      'ws_tenant_a',
      'pers_1',
      'camp_next_1',
    );
    expect(directive).not.toBeNull();
  });
});
