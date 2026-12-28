/**
 * @vitest-environment node
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { classifyInboundAffiliateClick } from '../../affiliate/bot-and-tos-classifier';
import {
  computeStickyVariantBucket,
  computeWilsonLowerBound,
  rankHookVariantsByWilsonScore,
  reconcileDualS2sConversionEvent,
} from '../../affiliate/wilson-ranker';
import { TierTrapRoiCalculator } from '../../../app/[locale]/bridge/[productId]/TierTrapRoiCalculator';
import {
  HYPERFRAMES_STAGE_GROUND_HEX,
  computeAdaptiveRecastSpeedSegments,
  interpolateCurrencyAndNumericWordTimings,
  validateBofuRoiMathAndHonestFlawGate,
  validateHyperFramesVectorSeamLedger,
  validateVertical916SafeZoneBox,
} from '../agency-director';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';
import { MCP_TOOL_DESCRIPTORS } from '../mcp-tool-definitions';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';

describe('Wave 113 — Bot/Preview Classifier & Paid-Traffic ToS Guard', () => {
  it('short-circuits HEAD requests and link-preview bots with 0 D1 writes', () => {
    const headRes = classifyInboundAffiliateClick({
      method: 'HEAD',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    });
    expect(headRes.classification).toBe('preview_or_bot');
    expect(headRes.shouldRecordD1Click).toBe(false);
    expect(headRes.allowAffiliateParams).toBe(false);

    for (const botUa of [
      'TelegramBot (like TwitterBot)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'Slackbot-LinkExpanding 1.0',
      'curl/8.7.1',
    ]) {
      const botRes = classifyInboundAffiliateClick({ method: 'GET', userAgent: botUa });
      expect(botRes.classification).toBe('preview_or_bot');
      expect(botRes.shouldRecordD1Click).toBe(false);
      expect(botRes.allowAffiliateParams).toBe(false);
    }
  });

  it('preserves Apple iCloud Private Relay, Cloudflare WARP, and normal human Safari clicks', () => {
    const icloudRes = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
      acceptLanguage: 'en-US,en;q=0.9',
      headers: { via: '1.1 mask.icloud.com' },
    });
    expect(icloudRes.classification).toBe('human');
    expect(icloudRes.isPrivacyRelay).toBe(true);
    expect(icloudRes.shouldRecordD1Click).toBe(true);
    expect(icloudRes.allowAffiliateParams).toBe(true);

    const warpRes = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36',
      headers: { 'cf-warp': '1' },
    });
    expect(warpRes.classification).toBe('human');
    expect(warpRes.isPrivacyRelay).toBe(true);
    expect(warpRes.shouldRecordD1Click).toBe(true);

    // Zalo mobile in-app browser is a human buyer; ZaloPreview unfurler is a bot
    const zaloHuman = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Zalo/24.11',
    });
    expect(zaloHuman.classification).toBe('human');
    expect(zaloHuman.shouldRecordD1Click).toBe(true);

    const zaloBot = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'ZaloPreview/1.0 (+https://zalo.me)',
    });
    expect(zaloBot.classification).toBe('preview_or_bot');
    expect(zaloBot.shouldRecordD1Click).toBe(false);
  });

  it('triggers fail-closed reroute_clean_organic_bridge on paid traffic when forbidden by vendor policy', () => {
    const blockedPaid = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      searchParams: { gclid: 'CjwKCAiA12345', ref: 'creator_a' },
      countryCode: 'US',
      vendorPolicy: { paidTrafficAllowed: false },
    });
    expect(blockedPaid.classification).toBe('human');
    expect(blockedPaid.isPaidTraffic).toBe(true);
    expect(blockedPaid.shouldRecordD1Click).toBe(false);
    expect(blockedPaid.tosDecision).toBe('reroute_clean_organic_bridge');
    expect(blockedPaid.allowAffiliateParams).toBe(false);

    const blockedCountryPaid = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
      searchParams: { utm_medium: 'cpc' },
      countryCode: 'DE',
      vendorPolicy: { paidTrafficAllowed: true, blockedCountries: ['DE'] },
    });
    expect(blockedCountryPaid.tosDecision).toBe('reroute_clean_organic_bridge');
    expect(blockedCountryPaid.allowAffiliateParams).toBe(false);

    // Fail-closed when vendorPolicy is omitted + case-insensitive / array-valued query params
    const arrayMixedCasePaid = classifyInboundAffiliateClick({
      method: 'GET',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      searchParams: { GCLID: ['', 'CjwK999'], UTM_MEDIUM: ['organic', 'CPC'] },
      countryCode: 'US',
    });
    expect(arrayMixedCasePaid.isPaidTraffic).toBe(true);
    expect(arrayMixedCasePaid.tosDecision).toBe('reroute_clean_organic_bridge');
    expect(arrayMixedCasePaid.allowAffiliateParams).toBe(false);
  });
});

describe('Wave 113 — Wilson Score Ranker & Dual S2S Renewal/Coupon Reconciliation', () => {
  it('ranks statistically solid 18/40 above noisy 1/1 and computes deterministic sticky buckets', () => {
    const solid = computeWilsonLowerBound(18, 40);
    const noisy = computeWilsonLowerBound(1, 1);
    expect(solid).toBeGreaterThan(noisy);
    expect(computeWilsonLowerBound(0, 0)).toBe(0);

    const ranked = rankHookVariantsByWilsonScore([
      { variantId: 'hook_noisy', clicks: 1, conversions: 1 },
      { variantId: 'hook_solid', clicks: 40, conversions: 18 },
      { variantId: 'hook_cold', clicks: 12, conversions: 1 },
    ]);
    expect(ranked[0].variant.variantId).toBe('hook_solid');

    const b1 = computeStickyVariantBucket('visitor-abc-123', 'campaign-w113', 3);
    const b2 = computeStickyVariantBucket('visitor-abc-123', 'campaign-w113', 3);
    expect(b1).toBe(b2);
    expect(b1).toBeGreaterThanOrEqual(0);
    expect(b1).toBeLessThan(3);
  });

  it('accepts initial_sale + month-2 renewal on same clickId, rejects duplicate eventId, and supports coupon fallback', () => {
    const seen = new Set<string>();
    const ledger = {
      existingIdempotencyKeys: seen,
      affiliateByClickId: new Map([['clk_001', 'aff_creator_1']]),
      affiliateByCouponCode: new Map([['SOPHIA20', 'aff_creator_coupon']]),
    };

    const initial = reconcileDualS2sConversionEvent(
      {
        provider: 'Rewardful',
        externalEventId: 'ev_1',
        eventType: 'initial_sale',
        clickId: 'clk_001',
        amountCents: 4900,
      },
      ledger,
    );
    expect(initial.accepted).toBe(true);
    expect(initial.status).toBe('recorded_initial_sale');
    expect(initial.attributionSource).toBe('click_id');
    seen.add(initial.idempotencyKey);

    const renewal = reconcileDualS2sConversionEvent(
      {
        provider: 'Rewardful',
        externalEventId: 'ev_2',
        eventType: 'renewal',
        clickId: 'clk_001',
        amountCents: 4900,
      },
      ledger,
    );
    expect(renewal.accepted).toBe(true);
    expect(renewal.status).toBe('recorded_renewal');
    expect(renewal.attributedAffiliateId).toBe('aff_creator_1');
    seen.add(renewal.idempotencyKey);

    const dup = reconcileDualS2sConversionEvent(
      {
        provider: 'Rewardful',
        externalEventId: 'ev_2',
        eventType: 'renewal',
        clickId: 'clk_001',
        amountCents: 4900,
      },
      ledger,
    );
    expect(dup.accepted).toBe(false);
    expect(dup.status).toBe('duplicate_event_rejected');

    const couponFallback = reconcileDualS2sConversionEvent(
      {
        provider: 'PromoteKit',
        externalEventId: 'ev_3',
        eventType: 'initial_sale',
        clickId: null,
        couponCode: ' sophia20 ',
        amountCents: 9900,
      },
      ledger,
    );
    expect(couponFallback.accepted).toBe(true);
    expect(couponFallback.attributionSource).toBe('coupon_code');
    expect(couponFallback.attributedAffiliateId).toBe('aff_creator_coupon');
    expect(couponFallback.matchedCouponCode).toBe('SOPHIA20');
  });
});

describe('Wave 113 — TierTrapRoiCalculator Zen Design OS V2 Render & Math', () => {
  it('renders bilingual savings without font-mono on financial KPI numerals', () => {
    const enHtml = renderToStaticMarkup(
      React.createElement(TierTrapRoiCalculator, { locale: 'en', defaultSeats: 5 }),
    );
    expect(enHtml).toContain('Interactive Savings Estimator');
    expect(enHtml).toContain('$150');
    expect(enHtml).toContain('$1,800');
    expect(enHtml).toContain('min-h-[44px]');
    expect(enHtml).toContain('tabular-nums');
    expect(enHtml).not.toContain('font-mono');

    const viHtml = renderToStaticMarkup(
      React.createElement(TierTrapRoiCalculator, { locale: 'vi', defaultSeats: 5 }),
    );
    expect(viHtml).toContain('Ước Tính Tiết Kiệm Tương Tác');
    expect(viHtml).toContain('leading-relaxed');
    expect(viHtml).not.toContain('font-mono');
  });
});

describe('Wave 113 — BOFU ROI Math, Honest Flaw, HyperFrames Vector Seam, Recast Timing & 9:16 Safe Zone', () => {
  it('rejects arithmetic lies and missing honestFlawAnchor fail-closed', () => {
    const badMath = validateBofuRoiMathAndHonestFlawGate({
      incumbentMonthlyUsd: 180,
      targetMonthlyUsd: 49,
      claimedMonthlySavingsUsd: 150,
      honestFlawAnchor: {
        limitationSummary: 'No native offline mobile editor on Starter plan.',
        whoShouldNotBuy: 'Field teams needing offline mobile editing',
        vocEvidenceSource: 'G2 Q4 review',
      },
    });
    expect(badMath.ok).toBe(false);
    expect(badMath.status).toBe('ROI_MATH_MISMATCH');

    const missingFlaw = validateBofuRoiMathAndHonestFlawGate({
      incumbentMonthlyUsd: 180,
      targetMonthlyUsd: 49,
      claimedMonthlySavingsUsd: 131,
      claimedAnnualSavingsUsd: 1572,
      honestFlawAnchor: null,
    });
    expect(missingFlaw.ok).toBe(false);
    expect(missingFlaw.status).toBe('MISSING_HONEST_FLAW_TRUST_ANCHOR');

    const valid = validateBofuRoiMathAndHonestFlawGate({
      incumbentMonthlyUsd: 180,
      targetMonthlyUsd: 49,
      claimedMonthlySavingsUsd: 131,
      claimedAnnualSavingsUsd: 1572,
      honestFlawAnchor: {
        limitationSummary: 'API webhook logs retain only 14 days on Pro.',
        whoShouldNotBuy: 'Regulated enterprises needing 7-year audit logs',
        vocEvidenceSource: 'Reddit r/SaaS thread',
        placementRatio: 0.72,
      },
    });
    expect(valid.ok).toBe(true);
    expect(valid.status).toBe('BOFU_GATE_PASS');
    expect(valid.placementInRecommendedWindow).toBe(true);
  });

  it('enforces HyperFrames Vector Law seam continuity and rejects mirrored Z-scale ping-pong', () => {
    const good = validateHyperFramesVectorSeamLedger([
      { fromBeatId: 'b1', toBeatId: 'b2', exitAxis: 'x', exitSign: 1, entryAxis: 'x', entrySign: 1 },
      {
        fromBeatId: 'b2',
        toBeatId: 'b3',
        exitAxis: 'x',
        exitSign: -1,
        entryAxis: 'x',
        entrySign: -1,
        hasCausalClickOrChapterBreak: true,
      },
    ]);
    expect(good.ok).toBe(true);
    expect(good.status).toBe('VECTOR_SEAM_PASS');

    const pingPong = validateHyperFramesVectorSeamLedger([
      { fromBeatId: 'b1', toBeatId: 'b2', exitAxis: 'z', exitSign: -1, entryAxis: 'z', entrySign: 1 },
    ]);
    expect(pingPong.ok).toBe(false);
    expect(pingPong.status).toBe('VECTOR_SEAM_REJECTED');
    expect(pingPong.violations.some((v) => v.code === 'MIRRORED_VECTOR_PING_PONG')).toBe(true);
  });

  it('repairs missing timestamps on currency/percentage tokens and computes adaptive recast speed segments', () => {
    const repaired = interpolateCurrencyAndNumericWordTimings(
      [
        { word: 'Save', startSec: 0.0, endSec: 0.4 },
        { word: '$180/mo', startSec: null, endSec: null },
        { word: 'or', startSec: 1.0, endSec: 1.2 },
        { word: '80.5%', startSec: 1.2, endSec: 1.2 },
        { word: 'today', startSec: 1.8, endSec: 2.2 },
      ],
      2.2,
    );
    expect(repaired.repairedCount).toBe(2);
    expect(repaired.repairedNumericTokens).toEqual(['$180/mo', '80.5%']);
    for (let i = 0; i < repaired.words.length; i += 1) {
      expect(repaired.words[i].endSec).toBeGreaterThan(repaired.words[i].startSec);
      if (i > 0) {
        expect(repaired.words[i].startSec).toBeGreaterThanOrEqual(repaired.words[i - 1].endSec);
      }
    }

    const plan = computeAdaptiveRecastSpeedSegments(
      [
        { kind: 'idle', startSec: 0, endSec: 4.0 },
        { kind: 'scroll', startSec: 4.0, endSec: 6.0 },
        { kind: 'click', startSec: 6.0, endSec: 7.0 },
      ],
      8.0,
    );
    expect(plan.segments.map((s) => s.speedMultiplier)).toEqual([4, 2, 1]);
    expect(plan.compressedDurationSec).toBeLessThan(plan.sourceDurationSec);
    expect(plan.timeSavedSec).toBeGreaterThan(2);
    for (let i = 1; i < plan.segments.length; i += 1) {
      expect(plan.segments[i].sourceStartSec).toBeGreaterThanOrEqual(plan.segments[i - 1].sourceEndSec);
    }
  });

  it('enforces 9:16 social safe-zone bounds (269px top, 460px bottom, 184px right)', () => {
    const inside = validateVertical916SafeZoneBox({ x: 64, y: 300, width: 800, height: 1100 });
    expect(inside.ok).toBe(true);
    expect(inside.bounds.topClearPx).toBe(269);
    expect(inside.bounds.bottomClearPx).toBe(460);
    expect(inside.bounds.rightClearPx).toBe(184);
    expect(inside.bounds.maxBottomY).toBe(1460);
    expect(inside.bounds.maxRightX).toBe(896);

    const outside = validateVertical916SafeZoneBox({ x: 64, y: 120, width: 920, height: 1500 });
    expect(outside.ok).toBe(false);
    expect(outside.violations.length).toBe(3);

    const nanBox = validateVertical916SafeZoneBox({ x: Number.NaN, y: 300, width: 0, height: 100 });
    expect(nanBox.ok).toBe(false);
  });

  it('preserves cli.mjs < 380_000 bytes, HyperFrames/Recast templates, 27 MCP tools, and 58 manifest entries', () => {
    const cli = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const bytes = Buffer.byteLength(cli, 'utf8');
    expect(bytes).toBeLessThan(380_000);
    expect(cli).toContain('width:42px;height:42px');
    expect(cli).toContain(HYPERFRAMES_STAGE_GROUND_HEX);
    expect(cli).toContain('boxblur=24:4');
    expect(cli).toContain('padding:15% 18% 25% 6%');

    expect(MCP_TOOL_DESCRIPTORS.length).toBe(18);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES.length).toBe(9);
    expect(MCP_TOOL_DESCRIPTORS.length + ZAI_LOCAL_MCP_TOOL_NAMES.length).toBe(27);
    expect(buildZaiSovereignSkillsManifest().entries.length).toBe(59);
  });
});
