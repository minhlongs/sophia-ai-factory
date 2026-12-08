/**
 * Unit Tests for Video Pipeline Net ROI & Unit Economics Calculator
 *
 * @module tree/analytics/__tests__/roi-calculator.test
 */

import { describe, it, expect } from 'vitest';
import {
  calculateFinancialAttribution,
  aggregateChannelRoi,
  BASE_RENDER_COST_PER_MCU_USD,
} from '../roi-calculator';

describe('ROI Calculator', () => {
  it('calculates single video attribution with positive net margin', () => {
    // 20 MCU * $0.005 = $0.10, BYOK = $0.05, total = $0.15. Rev = $1.50 -> Net = $1.35
    const result = calculateFinancialAttribution({
      mcuCost: 20,
      byokCostUsd: 0.05,
      revenueUsd: 1.5,
    });

    expect(result.mcuCost).toBe(20);
    expect(result.mcuCostUsd).toBe(0.1);
    expect(result.byokCostUsd).toBe(0.05);
    expect(result.totalCostUsd).toBe(0.15);
    expect(result.revenueUsd).toBe(1.5);
    expect(result.netMarginUsd).toBe(1.35);
    expect(result.roiPercent).toBe(900); // (1.50 - 0.15) / 0.15 * 100 = 900%
    expect(result.roiPerMcu).toBe(0.0725); // (1.50 - 0.05) / 20 = 0.0725 $/MCU
  });

  it('handles zero revenue and computes negative net margin', () => {
    const result = calculateFinancialAttribution({
      mcuCost: 10,
      byokCostUsd: 0.02,
      revenueUsd: 0,
    });

    expect(result.totalCostUsd).toBe(0.07);
    expect(result.netMarginUsd).toBe(-0.07);
    expect(result.roiPercent).toBe(-100);
    expect(result.roiPerMcu).toBe(-0.002);
  });

  it('handles custom MCU cost rate override', () => {
    const result = calculateFinancialAttribution({
      mcuCost: 10,
      costPerMcuUsd: 0.01,
      revenueUsd: 0.5,
    });

    expect(result.mcuCostUsd).toBe(0.1);
    expect(result.netMarginUsd).toBe(0.4);
  });

  it('aggregates channel metrics across multiple videos', () => {
    const attr1 = calculateFinancialAttribution({ mcuCost: 20, revenueUsd: 1.0 });
    const attr2 = calculateFinancialAttribution({ mcuCost: 30, revenueUsd: 2.0 });

    const aggregate = aggregateChannelRoi([attr1, attr2]);

    expect(aggregate.totalRevenueUsd).toBe(3.0);
    expect(aggregate.totalCostUsd).toBe(0.25);
    expect(aggregate.totalNetMarginUsd).toBe(2.75);
    expect(aggregate.overallRoiPercent).toBe(1100);
    expect(aggregate.avgRoiPerMcu).toBe(0.06); // 3.0 / 50 MCU
  });

  it('handles empty attribution list in aggregate gracefully', () => {
    const aggregate = aggregateChannelRoi([]);
    expect(aggregate.totalRevenueUsd).toBe(0);
    expect(aggregate.totalCostUsd).toBe(0);
    expect(aggregate.totalNetMarginUsd).toBe(0);
    expect(aggregate.overallRoiPercent).toBe(0);
  });

  it('handles zero spend and zero conversions without NaN or Infinity', () => {
    const result = calculateFinancialAttribution({
      mcuCost: 0,
      byokCostUsd: 0,
      revenueUsd: 0,
    });

    expect(result.totalCostUsd).toBe(0);
    expect(result.revenueUsd).toBe(0);
    expect(result.netMarginUsd).toBe(0);
    expect(result.roiPercent).toBe(0);
    expect(result.roiPerMcu).toBe(0);
  });

  it('handles zero spend with positive affiliate commission deterministically', () => {
    const result = calculateFinancialAttribution({
      mcuCost: 0,
      byokCostUsd: 0,
      revenueUsd: 42.5,
    });

    expect(result.totalCostUsd).toBe(0);
    expect(result.revenueUsd).toBe(42.5);
    expect(result.netMarginUsd).toBe(42.5);
    expect(result.roiPercent).toBe(1000);
    expect(result.roiPerMcu).toBe(0);
  });

  it('deducts affiliate clawback adjustments accurately including net-negative revenue', () => {
    const partial = calculateFinancialAttribution({
      mcuCost: 20, // $0.10
      byokCostUsd: 0.9, // total cost = $1.00
      revenueUsd: 5.0,
      clawbackUsd: 2.0, // net revenue = $3.00 -> net margin = $2.00 -> ROI = 200%
    });
    expect(partial.revenueUsd).toBe(3);
    expect(partial.netMarginUsd).toBe(2);
    expect(partial.roiPercent).toBe(200);

    const exceeded = calculateFinancialAttribution({
      mcuCost: 20, // $0.10
      byokCostUsd: 0.9, // total cost = $1.00
      revenueUsd: 2.0,
      clawbackUsd: 5.0, // net revenue = -$3.00 -> net margin = -$4.00 -> ROI = -400%
    });
    expect(exceeded.revenueUsd).toBe(-3);
    expect(exceeded.netMarginUsd).toBe(-4);
    expect(exceeded.roiPercent).toBe(-400);

    const zeroCostClawback = calculateFinancialAttribution({
      mcuCost: 0,
      revenueUsd: 0,
      clawbackUsd: 10,
    });
    expect(zeroCostClawback.revenueUsd).toBe(-10);
    expect(zeroCostClawback.roiPercent).toBe(-100);
  });

  it('guards against NaN, Infinity, -Infinity, and negative raw inputs', () => {
    const result = calculateFinancialAttribution({
      mcuCost: Number.NaN,
      costPerMcuUsd: Number.POSITIVE_INFINITY,
      byokCostUsd: -10,
      additionalAssetCostUsd: Number.NEGATIVE_INFINITY,
      revenueUsd: Number.NaN,
      clawbackUsd: Number.POSITIVE_INFINITY,
    });

    for (const val of Object.values(result)) {
      expect(Number.isFinite(val)).toBe(true);
      expect(Object.is(val, -0)).toBe(false);
    }
    expect(result.totalCostUsd).toBe(0);
    expect(result.revenueUsd).toBe(0);
    expect(result.roiPercent).toBe(0);
  });

  it('eliminates IEEE-754 float accumulation drift in aggregateChannelRoi', () => {
    const attrs = Array.from({ length: 10 }, () =>
      calculateFinancialAttribution({
        mcuCost: 20, // $0.10
        byokCostUsd: 0.2, // total = $0.30
        revenueUsd: 0.3,
      }),
    );

    const agg = aggregateChannelRoi(attrs);
    expect(agg.totalCostUsd).toBe(3);
    expect(agg.totalRevenueUsd).toBe(3);
    expect(agg.totalNetMarginUsd).toBe(0);
    expect(agg.overallRoiPercent).toBe(0);
    expect(BASE_RENDER_COST_PER_MCU_USD).toBe(0.005);
  });

  it('sanitizes corrupted NaN/Infinity entries in aggregateChannelRoi', () => {
    const agg = aggregateChannelRoi([
      {
        mcuCost: Number.NaN,
        mcuCostUsd: Number.NaN,
        byokCostUsd: Number.POSITIVE_INFINITY,
        totalCostUsd: Number.NaN,
        revenueUsd: Number.POSITIVE_INFINITY,
        netMarginUsd: Number.NaN,
        roiPercent: Number.NaN,
        roiPerMcu: Number.NaN,
      },
      calculateFinancialAttribution({ mcuCost: 0, revenueUsd: 10 }),
    ]);

    expect(agg.totalRevenueUsd).toBe(10);
    expect(agg.totalCostUsd).toBe(0);
    expect(agg.totalNetMarginUsd).toBe(10);
    expect(agg.overallRoiPercent).toBe(1000);
    expect(agg.avgRoiPerMcu).toBe(0);
  });

  it('preserves sub-cent BYOK/MCU spend without snapping to zero-cost 1000% sentinel', () => {
    const micro = calculateFinancialAttribution({
      mcuCost: 0,
      byokCostUsd: 0.004,
      revenueUsd: 0.5,
    });

    expect(micro.byokCostUsd).toBe(0.004);
    expect(micro.totalCostUsd).toBe(0.004);
    expect(micro.netMarginUsd).toBe(0.496);
    expect(micro.roiPercent).toBe(12400);

    const batch = Array.from({ length: 1000 }, () => micro);
    const agg = aggregateChannelRoi(batch);
    expect(agg.totalCostUsd).toBe(4);
    expect(agg.totalRevenueUsd).toBe(500);
    expect(agg.totalNetMarginUsd).toBe(496);
    expect(agg.overallRoiPercent).toBe(12400);
  });

  it('keeps single-video aggregateChannelRoi avgRoiPerMcu consistent with roiPerMcu when BYOK > 0', () => {
    const single = calculateFinancialAttribution({
      mcuCost: 20,
      byokCostUsd: 0.05,
      revenueUsd: 1.5,
    });
    const agg = aggregateChannelRoi([single]);
    expect(agg.avgRoiPerMcu).toBe(single.roiPerMcu);
  });
});
