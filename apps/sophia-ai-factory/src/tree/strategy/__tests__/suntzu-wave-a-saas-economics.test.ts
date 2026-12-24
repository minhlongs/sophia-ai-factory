/**
 * Wave A — Sun Tzu Nodes 2, 3, 6, 7 SaaS Recurring Economics & Trial-Aware Scaling Tests
 *
 * @module tree/strategy/__tests__/suntzu-wave-a-saas-economics.test
 */

import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  calculatePayback90dCommissionUsd,
  calculateSaasRecurringLtv,
  resolveEstimatedVideoCostUsd,
  RENDER_MODE_ESTIMATED_COST_USD,
} from '@/seed/finance/saas-payback-math';
import {
  parsePayback90dCommissionUsdFromTerms,
  parseRecurringMonthsFromTerms,
} from '@/tree/affiliate/offers/commission-terms-parser';
import { calculateBreakEvenViews, evaluateMieuToan } from '@/tree/strategy/mieu-toan-evaluator';
import {
  evaluateCapitalTier,
  TIER_1_5_HYBRID_MAX_COST_USD,
  TIER_1_5_HYBRID_MIN_COST_USD,
} from '@/tree/strategy/capital-ladder';
import { routeChannelStrategy } from '@/tree/strategy/hu-thuc-channel-router';
import { evaluateCampaignScaling } from '@/tree/affiliate/scaling/auto-campaign-scaler';
import { evaluateStopLoss } from '@/tree/strategy/cuu-bien-stop-loss';
import { calculateSaasAffiliateMrrLtv } from '@/land/affiliates/scout/scoring/saas-mrr-ltv-calculator';
import { runDailyWarRoomScaler } from '@/forest/cron/daily-war-room-scaler-cron';
import {
  fetchConversionRowBySource,
  hasApprovedRoiRecord,
} from '@/forest/inngest/functions/conversion-to-ledger-queries';

const ROI_AND_TRIALS_DDL = `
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
CREATE TABLE IF NOT EXISTS conversion_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS workspace_external_commissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  campaign_id TEXT,
  network TEXT NOT NULL,
  sub_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  event_type TEXT,
  gross_amount_cents INTEGER NOT NULL DEFAULT 0,
  commission_cents INTEGER NOT NULL DEFAULT 0,
  occurred_at INTEGER NOT NULL DEFAULT 0
);
`;

describe('Wave A — Node 2: SaaS Payback-90d & Dynamic Render Cost', () => {
  it('computes 90-day churn-discounted payback for B2B (3%) and B2C (6%) recurring SaaS', () => {
    // $19/mo * 30% = $5.70/mo -> B2C 6% churn: 5.70 * (1 + 0.94 + 0.8836) = 16.09
    const b2cPayback = calculatePayback90dCommissionUsd({
      month1CommissionUsd: 5.7,
      recurringMonths: 12,
      segment: 'b2c',
    });
    expect(b2cPayback).toBeCloseTo(16.09, 2);

    // B2B 3% churn: 10 * (1 + 0.97 + 0.9409) = 29.11
    const b2bPayback = calculatePayback90dCommissionUsd({
      month1CommissionUsd: 10,
      recurringMonths: 12,
      segment: 'b2b',
    });
    expect(b2bPayback).toBeCloseTo(29.11, 2);

    // Non-recurring (1 month) returns month1 directly; invalid returns 0; 100% churn yields exact 1-month payback
    expect(calculatePayback90dCommissionUsd({ month1CommissionUsd: 15, recurringMonths: 1 })).toBe(15);
    expect(calculatePayback90dCommissionUsd({ month1CommissionUsd: 0, recurringMonths: 12 })).toBe(0);
    expect(
      calculatePayback90dCommissionUsd({
        month1CommissionUsd: 20,
        recurringMonths: 12,
        monthlyChurnRate: 1,
      }),
    ).toBe(20);

    // NaN / negative inputs in calculateSaasRecurringLtv never leak NaN
    const nanSafe = calculateSaasRecurringLtv({
      monthlyArpuUsd: Number.NaN,
      commissionRatePct: -10,
      commissionDurationMonths: Number.NaN,
      monthlyChurnRate: Number.NaN,
    });
    expect(nanSafe.affiliateLtvUsd).toBe(0);
    expect(nanSafe.payback90dCommissionUsd).toBe(0);
  });

  it('parses recurring months and computes payback90d from terms text', () => {
    expect(parseRecurringMonthsFromTerms('30% recurring 12 months')).toBe(12);
    expect(parseRecurringMonthsFromTerms('25% lifetime recurring')).toBe(12);
    expect(parseRecurringMonthsFromTerms('$50 CPA one-time')).toBe(1);
    expect(parseRecurringMonthsFromTerms('30% non-recurring, 3 months cookie')).toBe(1);
    expect(parseRecurringMonthsFromTerms('30% CPA, 6 months refund window')).toBe(1);
    expect(parseRecurringMonthsFromTerms(null)).toBe(1);

    const payback = parsePayback90dCommissionUsdFromTerms('30% recurring 12 months', {
      productPriceUsd: 19,
      segment: 'b2c',
    });
    expect(payback).toBeCloseTo(16.09, 2);
  });

  it('resolves dynamic renderMode cost and approves $19/mo recurring SaaS on Hybrid $0.45', () => {
    expect(resolveEstimatedVideoCostUsd('TIER_1_WEBCODECS', 2.5)).toBe(
      RENDER_MODE_ESTIMATED_COST_USD.TIER_1_WEBCODECS,
    );
    expect(resolveEstimatedVideoCostUsd('TIER_1_5_HYBRID_20_80', 2.5)).toBe(0.45);
    expect(resolveEstimatedVideoCostUsd('TIER_2_FULL_AVATAR', 2.5)).toBe(2.2);
    expect(resolveEstimatedVideoCostUsd(undefined, 1.75)).toBe(1.75);

    const metrics = calculateBreakEvenViews({
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 5.7,
      payback90dCommissionUsd: 16.09,
      renderMode: 'TIER_1_5_HYBRID_20_80',
    });
    expect(metrics.breakEvenViews).toBeLessThan(100);

    const evalResult = evaluateMieuToan({
      offerId: 'offer_saas_plg_19',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 5.7,
      payback90dCommissionUsd: 16.09,
      renderMode: 'TIER_1_5_HYBRID_20_80',
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });
    expect(evalResult.verdict).toBe('GREEN_GO');

    const ltv = calculateSaasAffiliateMrrLtv({
      monthlyArpuUsd: 49,
      commissionRatePct: 30,
      commissionDurationMonths: 12,
      monthlyChurnRate: 0.05,
    });
    expect(ltv.payback90dCommissionUsd).toBeGreaterThan(ltv.monthlyCommissionUsd * 2.5);
    expect(calculateSaasRecurringLtv({
      monthlyArpuUsd: 49,
      commissionRatePct: 30,
      commissionDurationMonths: 12,
      monthlyChurnRate: 0.05,
    }).affiliateLtvUsd).toBe(ltv.affiliateLtvUsd);
  });
});

describe('Wave A — Node 3: Capital Ladder Tier 1.5 & Hư Thực Payback Routing', () => {
  it('routes unverified SaaS hybrid probes to TIER_1_5_HYBRID_20_80 ($0.35-$0.55) with 3-video/72h cap', () => {
    const active = evaluateCapitalTier({
      currentTier: 'TIER_0_SCOUT',
      scoutPassed: true,
      preferHybrid: true,
      probeVideosIn72h: 1,
    });
    expect(active.recommendedTier).toBe('TIER_1_5_HYBRID_20_80');
    expect(active.canProduce).toBe(true);
    expect(active.estimatedCostUsdRange).toEqual({
      min: TIER_1_5_HYBRID_MIN_COST_USD,
      max: TIER_1_5_HYBRID_MAX_COST_USD,
    });

    const capped = evaluateCapitalTier({
      currentTier: 'TIER_1_5_HYBRID_20_80',
      scoutPassed: true,
      probeVideosIn72h: 3,
    });
    expect(capped.canProduce).toBe(false);
    expect(capped.reason).toBe('TIER_1_5_HYBRID_72H_CAP_REACHED');

    const promotedByTrials = evaluateCapitalTier({
      currentTier: 'TIER_1_5_HYBRID_20_80',
      scoutPassed: true,
      probeVideosIn72h: 3,
      trialLeads: 2,
    });
    expect(promotedByTrials.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(promotedByTrials.reason).toBe('TIER_2_QUALIFIED_TRIAL_LEADS');
  });

  it('evaluates Hư Thực cold FYP threshold ($25) against payback90d or 0.5*LTV_12m', () => {
    // Month-1 commission is $10 (< $25), but payback90d is $29.11 (>= $25) -> viable for cold FYP
    const viaPayback = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: 10,
      payback90dCommissionUsd: 29.11,
      productName: 'Linear',
    });
    expect(viaPayback.shouldSwitch).toBe(false);
    expect(viaPayback.recommendedStrategy).toBe('FEED_COLD_FYP');

    // Fallback to 0.5 * ltv12mCommissionUsd ($60 * 0.5 = $30 >= $25)
    const viaLtv = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: 8,
      ltv12mCommissionUsd: 60,
      productName: 'Notion',
    });
    expect(viaLtv.shouldSwitch).toBe(false);

    // Low payback90d ($16.09 < $25) -> still steers to SEARCH_HIGH_INTENT with templates
    const lowPayback = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: 5.7,
      payback90dCommissionUsd: 16.09,
      productName: 'Loom',
    });
    expect(lowPayback.shouldSwitch).toBe(true);
    expect(lowPayback.recommendedStrategy).toBe('SEARCH_HIGH_INTENT');
    expect(lowPayback.searchIntentTitleTemplates.length).toBe(3);
  });
});

describe('Wave A — Node 6: Dụng Gián Initial vs Renewal & Lifetime Cohort Cost', () => {
  it('counts 1 initial + 11 renewals as 1 conversion while preserving day-0 render cost and pending trials', async () => {
    const fake = createFakeD1([ROI_AND_TRIALS_DDL]);
    const nowMs = Date.UTC(2026, 11, 20, 12, 0, 0);
    const day0Ms = nowMs - 20 * 24 * 3_600_000; // 20 days ago (outside 72h lookback)
    const recentMs = nowMs - 6 * 3_600_000; // 6 hours ago (inside 72h lookback)

    // Day-0 render cost ($0.45 = 45 cents)
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
         VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
      )
      .run('roi_render_1', 'ws_1', 'camp_saas_1', 0, 45, day0Ms);

    // Initial paid conversion ($8.70 = 870 cents)
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
         VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
      )
      .run('roi_conv_1', 'ws_1', 'camp_saas_1', 870, 0, recentMs - 3_600_000);

    // 11 monthly renewals ($8.70 each)
    for (let m = 2; m <= 12; m++) {
      fake._db
        .prepare(
          `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, channel, recorded_at)
           VALUES (?, ?, 'campaign', ?, ?, ?, 'saas_global', ?)`,
        )
        .run(`roi_renew_m${m}`, 'ws_1', 'camp_saas_1', 870, 0, recentMs);
    }

    // 2 pending free-trial conversions (1 in conversion_events + 1 in workspace_external_commissions)
    fake._db
      .prepare(
        `INSERT INTO conversion_events (id, tenant_id, campaign_id, status) VALUES (?, ?, ?, 'pending')`,
      )
      .run('ce_p1', 'ws_1', 'camp_saas_1');
    fake._db
      .prepare(
        `INSERT INTO workspace_external_commissions (id, tenant_id, campaign_id, network, status, event_type, gross_amount_cents, commission_cents, occurred_at)
         VALUES (?, ?, ?, 'partnerstack', 'pending', 'initial', 2900, 870, ?)`,
      )
      .run('wec_p2', 'ws_1', 'camp_saas_1', Math.floor(recentMs / 1000));
    fake._db
      .prepare(
        `INSERT INTO workspace_external_commissions (id, tenant_id, campaign_id, network, status, event_type, gross_amount_cents, commission_cents, occurred_at)
         VALUES (?, ?, ?, 'partnerstack', 'approved', 'renewal', 2900, 870, ?)`,
      )
      .run('wec_r1', 'ws_1', 'camp_saas_1', Math.floor(recentMs / 1000));

    const fetchedRenewal = await fetchConversionRowBySource(
      fake as unknown as D1Database,
      'workspace_external_commissions',
      'wec_r1',
      'ws_1',
    );
    expect(fetchedRenewal?.event_type).toBe('renewal');

    const sentEvents: Array<{ data: { evaluatedMetrics: Array<Record<string, unknown>> } }> = [];
    const result = await runDailyWarRoomScaler({
      db: fake as unknown as D1Database,
      nowMs: () => nowMs,
      sendEvent: vi.fn(async (evt) => {
        sentEvents.push(evt as unknown as { data: { evaluatedMetrics: Array<Record<string, unknown>> } });
      }),
    });

    expect(result.success).toBe(true);
    expect(sentEvents).toHaveLength(1);
    const metric = sentEvents[0]?.data.evaluatedMetrics[0];
    expect(metric?.conversions).toBe(1); // 1 initial, NOT 12!
    expect(metric?.totalEarningsCents).toBe(870 * 12); // Full 12-month LTV summed
    expect(metric?.totalCostCents).toBe(45); // Day-0 render cost preserved across 20-day lag!
    expect(metric?.pendingTrialsCount).toBe(2);

    // Renewal clawback check matches both roi_conv_* and roi_renew_*
    expect(await hasApprovedRoiRecord('1', 'ws_1', fake as unknown as D1Database)).toBe(true);
    expect(await hasApprovedRoiRecord('m2', 'ws_1', fake as unknown as D1Database)).toBe(true);
    expect(await hasApprovedRoiRecord('missing', 'ws_1', fake as unknown as D1Database)).toBe(false);
  });
});

describe('Wave A — Node 7: Cửu Biến & Auto-Scaler Trial-Aware HOLD_TRIAL_BAKING', () => {
  it('holds SaaS campaign in HOLD_TRIAL_BAKING on Day 2 when clicks >= 15 or pendingTrials >= 1', () => {
    const decision = evaluateCampaignScaling({
      campaignId: 'camp_saas_trial',
      hookName: 'Demo Hook',
      niche: 'saas_global',
      impressions: 2000,
      clicks: 60, // 3% CTR, 0 paid conversions on Day 2
      conversions: 0,
      totalEarningsCents: 0,
      totalCostCents: 45,
      observedWindowHours: 48, // Day 2 of 14-day trial
      publishedVideosCount: 2,
      pendingTrialsCount: 3,
    });
    expect(decision.action).toBe('HOLD_TRIAL_BAKING');
    expect(decision.recommendedDailyVideos).toBe(1);
  });

  it('prunes SaaS campaign early on confirmed Hook death (CTR < 0.8%, >= 500 impressions, 0 pending trials) and holds low-impression trial campaigns', () => {
    const lowImpInsideTrial = evaluateCampaignScaling({
      campaignId: 'camp_saas_low_imp',
      hookName: 'Early Impressions',
      niche: 'saas_global',
      impressions: 300, // < 500 EARLY_HOOK_DEATH_MIN_IMPRESSIONS
      clicks: 1, // 0.33% CTR
      conversions: 0,
      totalEarningsCents: 0,
      observedWindowHours: 48,
      publishedVideosCount: 1,
    });
    expect(lowImpInsideTrial.action).toBe('MAINTAIN_STEADY');

    const deadHook = evaluateCampaignScaling({
      campaignId: 'camp_saas_dead_hook',
      hookName: 'Weak Hook',
      niche: 'saas_global',
      impressions: 1000,
      clicks: 3, // 0.3% CTR
      conversions: 0,
      totalEarningsCents: 0,
      observedWindowHours: 48,
      publishedVideosCount: 2,
    });
    expect(deadHook.action).toBe('KILL_PRUNE');
  });

  it('prunes SaaS campaign after 14d + 2d grace when conversions === 0 and pendingTrials === 0', () => {
    const expiredTrial = evaluateCampaignScaling({
      campaignId: 'camp_saas_expired',
      hookName: 'No Convert Hook',
      niche: 'saas_global',
      impressions: 3000,
      clicks: 80,
      conversions: 0,
      pendingTrialsCount: 2, // Stale pending rows must not block post-trial prune
      totalEarningsCents: 0,
      observedWindowHours: 17 * 24, // Day 17 > 16d cutoff
      publishedVideosCount: 3,
    });
    expect(expiredTrial.action).toBe('KILL_PRUNE');
  });

  it('protects Cửu Biến stop-loss during active SaaS trial window and pauses once expired', () => {
    const baking = evaluateStopLoss({
      consecutiveZeroClickVideos: 0,
      consecutiveSuppressedVideos: 0,
      totalByokSpendUsd: 12,
      commissionUsd: 8,
      conversions: 0,
      trialWindowDays: 14,
      observedWindowHours: 72,
      clicks: 20,
      pendingTrialsCount: 1,
    });
    expect(baking.status).toBe('HOLD_TRIAL_BAKING');
    expect(baking.shouldPause).toBe(false);

    const expired = evaluateStopLoss({
      consecutiveZeroClickVideos: 0,
      consecutiveSuppressedVideos: 0,
      totalByokSpendUsd: 12,
      commissionUsd: 8,
      conversions: 0,
      trialWindowDays: 14,
      observedWindowHours: 17 * 24,
      clicks: 20,
      pendingTrialsCount: 0,
    });
    expect(expired.status).toBe('PAUSED_STOP_LOSS');
    expect(expired.shouldPause).toBe(true);
  });
});
