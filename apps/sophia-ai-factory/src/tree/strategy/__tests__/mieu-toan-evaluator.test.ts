/**
 * Unit tests for Sun Tzu Miếu Toán ROI Gate Evaluator.
 *
 * Covers break-even view math (Shopee vs SaaS), invalid/zero denominators,
 * all Ngũ Sự scoring branches, hard vetoes (mock offer & V_BE > 5000),
 * YELLOW_PROBE_ONLY vs GREEN_GO, and bilingual CEO summaries.
 */

import { describe, expect, it } from 'vitest';
import {
  calculateBreakEvenViews,
  evaluateMieuToan,
} from '../mieu-toan-evaluator';

describe('calculateBreakEvenViews', () => {
  it('computes EPC, EPMV, and breakEvenViews accurately for high-ticket SaaS offer', () => {
    // C_video = $2.50, P_comm = $40, CTR = 0.02, CR = 0.04, R_refund = 0.05
    // netComm = 38, EPC = 1.52, revPerView = 0.0304, EPMV = 30.4, V_BE = 2.5 / 0.0304 = 82.2368...
    const metrics = calculateBreakEvenViews({
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 40,
      ctr: 0.02,
      conversionRate: 0.04,
      refundRate: 0.05,
    });

    expect(metrics.epc).toBeCloseTo(1.52, 6);
    expect(metrics.epmv).toBeCloseTo(30.4, 6);
    expect(metrics.breakEvenViews).toBeCloseTo(82.2368, 3);
  });

  it('computes high breakEvenViews for low-commission Shopee/e-commerce offer', () => {
    // C_video = $2.50, P_comm = $0.30, default CTR=0.015, CR=0.03, refund=0.05
    // netComm = 0.285, EPC = 0.00855, revPerView = 0.00012825, V_BE = 19493.177...
    const metrics = calculateBreakEvenViews({
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 0.3,
    });

    expect(metrics.breakEvenViews).toBeGreaterThan(15_000);
    expect(metrics.epmv).toBeLessThan(0.2);
  });

  it('returns Infinity and zero EPC/EPMV on zero or invalid denominators', () => {
    const cases = [
      { estimatedVideoCostUsd: 2.5, commissionUsd: 0 },
      { estimatedVideoCostUsd: 2.5, commissionUsd: -10 },
      { estimatedVideoCostUsd: 2.5, commissionUsd: 40, ctr: 0 },
      { estimatedVideoCostUsd: 2.5, commissionUsd: 40, conversionRate: 0 },
      { estimatedVideoCostUsd: 2.5, commissionUsd: 40, refundRate: 1 },
      { estimatedVideoCostUsd: -1, commissionUsd: 40 },
      { estimatedVideoCostUsd: Number.NaN, commissionUsd: 40 },
    ];

    for (const input of cases) {
      const metrics = calculateBreakEvenViews(input);
      expect(metrics.breakEvenViews).toBe(Number.POSITIVE_INFINITY);
      expect(metrics.epc).toBe(0);
      expect(metrics.epmv).toBe(0);
    }
  });
});

describe('evaluateMieuToan', () => {
  it('returns GREEN_GO (score >= 75) for high-intent SaaS offer with low V_BE', () => {
    const res = evaluateMieuToan({
      offerId: 'partnerstack-saas-01',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 50,
      ctr: 0.02,
      conversionRate: 0.03,
      refundRate: 0.05,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'RISING',
      funnelFriction: 'LOW',
      renderTier: 'TIER_2_HEYGEN',
      hasByokCap: true,
    });

    expect(res.verdict).toBe('GREEN_GO');
    expect(res.maxAllowedTier).toBe('TIER_2_HEYGEN');
    expect(res.breakdown).toEqual({
      dao: 25,
      thien: 15,
      dia: 20,
      tuong: 30,
      phap: 10,
    });
    expect(res.score).toBe(100);
    expect(res.vetoReasons).toEqual([]);
    expect(res.summaryVi).toContain('lượt xem');
    expect(res.summaryEn).toContain('views');
  });

  it('returns YELLOW_PROBE_ONLY (55 <= score < 75) and caps at TIER_1_FREE', () => {
    // V_BE ~ 1170 -> tuong=20, dao=18 (PROBLEM_AWARE), thien=12 (EVERGREEN), dia=8 (HIGH), phap=10 => 68
    const res = evaluateMieuToan({
      offerId: 'saas-mid-01',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 5,
      ctr: 0.015,
      conversionRate: 0.03,
      refundRate: 0.05,
      channelIntent: 'PROBLEM_AWARE',
      trendDirection: 'EVERGREEN',
      funnelFriction: 'HIGH',
      hasByokCap: true,
    });

    expect(res.breakdown.dao).toBe(18);
    expect(res.breakdown.thien).toBe(12);
    expect(res.breakdown.dia).toBe(8);
    expect(res.breakdown.tuong).toBe(20);
    expect(res.breakdown.phap).toBe(10);
    expect(res.score).toBe(68);
    expect(res.verdict).toBe('YELLOW_PROBE_ONLY');
    expect(res.maxAllowedTier).toBe('TIER_1_FREE');
    expect(res.summaryVi).toContain('THỬ NGHIỆM');
    expect(res.summaryEn).toContain('PROBE ONLY');
  });

  it('scores V_BE between 1501 and 5000 as tuong=10', () => {
    // V_BE ~ 2339 -> tuong=10
    const res = evaluateMieuToan({
      offerId: 'saas-marginal-01',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 2.5,
      ctr: 0.015,
      conversionRate: 0.03,
      refundRate: 0.05,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'EVERGREEN',
      funnelFriction: 'LOW',
      hasByokCap: true,
    });

    expect(res.metrics.breakEvenViews).toBeGreaterThan(1500);
    expect(res.metrics.breakEvenViews).toBeLessThanOrEqual(5000);
    expect(res.breakdown.tuong).toBe(10);
    expect(res.score).toBe(77);
    expect(res.verdict).toBe('GREEN_GO');
  });

  it('hard-vetoes when breakEvenViews > 5000 for Tier 2 HeyGen (e.g. Shopee low commission)', () => {
    const res = evaluateMieuToan({
      offerId: 'shopee-gadget-01',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 0.3,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'RISING',
      funnelFriction: 'LOW',
      renderTier: 'TIER_2_HEYGEN',
      hasByokCap: true,
    });

    expect(res.breakdown.tuong).toBe(0);
    expect(res.score).toBe(70); // Even though score >= 55, V_BE > 5000 triggers HARD VETO
    expect(res.verdict).toBe('RED_VETO');
    expect(res.maxAllowedTier).toBe('NONE');
    expect(res.vetoReasons).toContain('BREAK_EVEN_VIEWS_EXCEEDS_5000');
  });

  it('hard-vetoes mock offers by isMockOffer flag or /mock/i offerId even with great economics', () => {
    const byFlag = evaluateMieuToan({
      offerId: 'real-looking-id',
      isMockOffer: true,
      estimatedVideoCostUsd: 1,
      commissionUsd: 100,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'RISING',
      funnelFriction: 'LOW',
      hasByokCap: true,
    });
    expect(byFlag.verdict).toBe('RED_VETO');
    expect(byFlag.breakdown.phap).toBe(0);
    expect(byFlag.vetoReasons).toContain('MOCK_OFFER_FORBIDDEN');

    const byId = evaluateMieuToan({
      offerId: 'cb-MOCK-001',
      estimatedVideoCostUsd: 1,
      commissionUsd: 100,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'RISING',
      funnelFriction: 'LOW',
      hasByokCap: true,
    });
    expect(byId.verdict).toBe('RED_VETO');
    expect(byId.breakdown.phap).toBe(0);
    expect(byId.vetoReasons).toContain('MOCK_OFFER_FORBIDDEN');

    const byAmazonFixture = evaluateMieuToan({
      offerId: 'B0AMZOCK01',
      estimatedVideoCostUsd: 1,
      commissionUsd: 100,
      channelIntent: 'SEARCH_HIGH_INTENT',
      trendDirection: 'RISING',
      funnelFriction: 'LOW',
      hasByokCap: true,
    });
    expect(byAmazonFixture.verdict).toBe('RED_VETO');
    expect(byAmazonFixture.vetoReasons).toContain('MOCK_OFFER_FORBIDDEN');
  });

  it('does not falsely veto legitimate offer IDs containing "mock" as a substring (hammock-stand-01, mocktail-kit)', () => {
    for (const offerId of ['hammock-stand-01', 'mocktail-kit']) {
      const res = evaluateMieuToan({
        offerId,
        estimatedVideoCostUsd: 2.5,
        commissionUsd: 50,
        ctr: 0.02,
        conversionRate: 0.03,
        refundRate: 0.05,
        channelIntent: 'SEARCH_HIGH_INTENT',
        trendDirection: 'RISING',
        funnelFriction: 'LOW',
        hasByokCap: true,
      });
      expect(res.verdict, offerId).toBe('GREEN_GO');
      expect(res.vetoReasons, offerId).toEqual([]);
      expect(res.breakdown.phap, offerId).toBe(10);
    }
  });

  it('returns RED_VETO when score < 55 (cold FYP + declining + high friction + no BYOK cap)', () => {
    const res = evaluateMieuToan({
      offerId: 'cold-offer-01',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 5,
      channelIntent: 'FEED_COLD_FYP',
      trendDirection: 'DECLINING',
      funnelFriction: 'HIGH',
      hasByokCap: false,
    });

    expect(res.breakdown).toEqual({
      dao: 5,
      thien: 3,
      dia: 8,
      tuong: 20,
      phap: 0,
    });
    expect(res.score).toBe(36);
    expect(res.verdict).toBe('RED_VETO');
    expect(res.vetoReasons).toContain('SCORE_BELOW_MINIMUM_55');
  });

  it('returns RED_VETO with infinity symbol in summaries when economics are invalid', () => {
    const res = evaluateMieuToan({
      offerId: 'zero-comm-offer',
      estimatedVideoCostUsd: 2.5,
      commissionUsd: 0,
      channelIntent: 'SEARCH_HIGH_INTENT',
      hasByokCap: true,
    });

    expect(res.verdict).toBe('RED_VETO');
    expect(res.vetoReasons).toContain('INVALID_BREAK_EVEN_ECONOMICS');
    expect(res.summaryVi).toContain('∞');
    expect(res.summaryEn).toContain('∞');
  });
});
