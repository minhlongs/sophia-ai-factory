/**
 * Unit Tests for License ROI Projection & Video Analytics Mapper Hardening
 *
 * @module land/analytics/__tests__/roi-projection.test
 */

import { describe, it, expect } from 'vitest';
import {
  extractLicenseCost,
  sumUsageCredits,
  formatRoiMetrics,
} from '../roi-projection';
import { mapAggregateRow } from '../video-analytics-mapper';

describe('roi-projection', () => {
  it('extractLicenseCost handles valid, missing, negative, and non-finite metadata', () => {
    expect(extractLicenseCost({ amount_usd: { amount: 199.99 } })).toBe(199.99);
    expect(extractLicenseCost({ price: 49.5 })).toBe(49.5);
    expect(extractLicenseCost({ price: -100 })).toBe(0);
    expect(extractLicenseCost({ price: Number.NaN })).toBe(0);
    expect(extractLicenseCost({ amount_usd: { amount: Number.POSITIVE_INFINITY } })).toBe(0);
    expect(extractLicenseCost(null)).toBe(0);
  });

  it('sumUsageCredits ignores null, negative, and non-finite credit rows', () => {
    expect(
      sumUsageCredits([
        { credits_used: 100 },
        { credits_used: null },
        { credits_used: -50 },
        { credits_used: Number.NaN },
        { credits_used: Number.POSITIVE_INFINITY },
        { credits_used: 25 },
      ]),
    ).toBe(125);
    expect(sumUsageCredits(null)).toBe(0);
  });

  it('formatRoiMetrics returns paybackMonths = 0 when projectedAnnual or licenseCost is 0', () => {
    const zeroProjected = formatRoiMetrics({
      projectedAnnual: 0,
      actualYTD: 0,
      licenseCost: 100,
      totalCreditsUsed: 0,
    });
    expect(zeroProjected.paybackMonths).toBe(0);
    expect(zeroProjected.roiPercent).toBe(-100);
    expect(zeroProjected.costPerUsage).toBe(0);

    const zeroCost = formatRoiMetrics({
      projectedAnnual: 1200,
      actualYTD: 100,
      licenseCost: 0,
      totalCreditsUsed: 50,
    });
    expect(zeroCost.paybackMonths).toBe(0);
    expect(zeroCost.roiPercent).toBe(0);
  });

  it('formatRoiMetrics computes finite deterministic values for normal and NaN/Infinity inputs', () => {
    const normal = formatRoiMetrics({
      projectedAnnual: 2400,
      actualYTD: 200,
      licenseCost: 600,
      totalCreditsUsed: 2000,
    });
    expect(normal.paybackMonths).toBe(3);
    expect(normal.roiPercent).toBe(300);
    expect(normal.costPerUsage).toBe(0.3);

    const corrupted = formatRoiMetrics({
      projectedAnnual: Number.NaN,
      actualYTD: Number.POSITIVE_INFINITY,
      licenseCost: Number.NEGATIVE_INFINITY,
      totalCreditsUsed: -5,
    });
    for (const val of Object.values(corrupted)) {
      expect(Number.isFinite(val)).toBe(true);
      expect(Object.is(val, -0)).toBe(false);
    }
  });
});

describe('video-analytics-mapper mapAggregateRow', () => {
  it('handles zero-cost positive revenue, clawback negative revenue, and NaN rows', () => {
    const freeRev = mapAggregateRow({
      job_count: 2,
      total_views: 5000,
      total_revenue: 12.5,
      total_cost: 0,
      avg_hook: 82.45,
      avg_retention: 64.12,
    });
    expect(freeRev.roiPercent).toBe(1000);
    expect(freeRev.totalNetMarginUsd).toBe(12.5);

    const clawback = mapAggregateRow({
      job_count: 1,
      total_views: 100,
      total_revenue: -5,
      total_cost: 0,
      avg_hook: Number.NaN,
      avg_retention: Number.POSITIVE_INFINITY,
    });
    expect(clawback.roiPercent).toBe(-100);
    expect(clawback.avgHookScore).toBe(0);
    expect(clawback.avgRetentionScore).toBe(0);
  });
});
