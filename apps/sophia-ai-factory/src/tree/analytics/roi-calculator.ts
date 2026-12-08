/**
 * Video Pipeline Net ROI & Unit Economics Calculator
 * Links rendering costs, BYOK tokens, and conversion revenues.
 * Layer: tree (domain algorithms) | LOC: < 200 | Zero :any
 * @module tree/analytics/roi-calculator
 */

import type { VideoFinancialAttribution } from '@/seed/types/video-analytics-types';

export const BASE_RENDER_COST_PER_MCU_USD = 0.005;

export interface RoiCalculationInput {
  mcuCost: number;
  costPerMcuUsd?: number;
  byokCostUsd?: number;
  additionalAssetCostUsd?: number;
  revenueUsd: number;
  /** Optional verified affiliate commission clawback/reversal in USD (>= 0). */
  clawbackUsd?: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function safeNonNegativeFinite(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return normalizeZero(value);
}

function safeFinite(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return normalizeZero(value);
}

const MICROS_PER_USD = 10_000;

function toMicros(usd: number): number {
  if (!Number.isFinite(usd)) return 0;
  return normalizeZero(Math.round(usd * MICROS_PER_USD));
}

function fromMicros(micros: number): number {
  if (!Number.isFinite(micros)) return 0;
  return normalizeZero(Math.round(micros) / MICROS_PER_USD);
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return normalizeZero(Math.round(value * factor) / factor);
}

export function calculateFinancialAttribution(input: RoiCalculationInput): VideoFinancialAttribution {
  const mcuCost = safeNonNegativeFinite(input.mcuCost);
  const mcuUnitCost = safeNonNegativeFinite(input.costPerMcuUsd, BASE_RENDER_COST_PER_MCU_USD);
  const mcuCostMicros = toMicros(mcuCost * mcuUnitCost);
  const byokCostMicros = toMicros(safeNonNegativeFinite(input.byokCostUsd));
  const assetCostMicros = toMicros(safeNonNegativeFinite(input.additionalAssetCostUsd));

  const mcuCostUsd = fromMicros(mcuCostMicros);
  const byokCost = fromMicros(byokCostMicros);
  const totalCostMicros = normalizeZero(mcuCostMicros + byokCostMicros + assetCostMicros);
  const totalCostUsd = fromMicros(totalCostMicros);

  const grossRevenueMicros = toMicros(safeNonNegativeFinite(input.revenueUsd));
  const clawbackMicros = toMicros(safeNonNegativeFinite(input.clawbackUsd));
  const netRevenueMicros = normalizeZero(grossRevenueMicros - clawbackMicros);
  const revenueUsd = fromMicros(netRevenueMicros);

  const netMarginMicros = normalizeZero(netRevenueMicros - totalCostMicros);
  const netMarginUsd = fromMicros(netMarginMicros);

  // Zero-cost video attribution sentinel: +1000% for net-positive affiliate revenue, -100% for net clawback, 0% for break-even
  const roiPercent =
    totalCostMicros > 0
      ? roundTo(((netRevenueMicros - totalCostMicros) / totalCostMicros) * 100, 1)
      : netRevenueMicros > 0
        ? 1000
        : netRevenueMicros < 0
          ? -100
          : 0;

  const roiPerMcu =
    mcuCost > 0
      ? roundTo(fromMicros(netRevenueMicros - byokCostMicros) / mcuCost, 4)
      : 0;

  return {
    mcuCost,
    mcuCostUsd,
    byokCostUsd: byokCost,
    totalCostUsd,
    revenueUsd,
    netMarginUsd,
    roiPercent,
    roiPerMcu,
  };
}

export function aggregateChannelRoi(attributions: VideoFinancialAttribution[]): {
  totalRevenueUsd: number;
  totalCostUsd: number;
  totalNetMarginUsd: number;
  overallRoiPercent: number;
  avgRoiPerMcu: number;
} {
  if (attributions.length === 0) {
    return {
      totalRevenueUsd: 0,
      totalCostUsd: 0,
      totalNetMarginUsd: 0,
      overallRoiPercent: 0,
      avgRoiPerMcu: 0,
    };
  }

  let totalRevenueMicros = 0;
  let totalCostMicros = 0;
  let totalByokCostMicros = 0;
  let totalMcu = 0;

  for (const attr of attributions) {
    totalRevenueMicros += toMicros(safeFinite(attr.revenueUsd));
    totalCostMicros += toMicros(safeNonNegativeFinite(attr.totalCostUsd));
    totalByokCostMicros += toMicros(safeNonNegativeFinite(attr.byokCostUsd));
    totalMcu += safeNonNegativeFinite(attr.mcuCost);
  }

  const totalNetMarginMicros = normalizeZero(totalRevenueMicros - totalCostMicros);
  const totalRevenueUsd = fromMicros(totalRevenueMicros);
  const totalCostUsd = fromMicros(totalCostMicros);
  const totalNetMarginUsd = fromMicros(totalNetMarginMicros);

  const overallRoiPercent =
    totalCostMicros > 0
      ? roundTo(((totalRevenueMicros - totalCostMicros) / totalCostMicros) * 100, 1)
      : totalRevenueMicros > 0
        ? 1000
        : totalRevenueMicros < 0
          ? -100
          : 0;

  const avgRoiPerMcu =
    totalMcu > 0
      ? roundTo(fromMicros(totalRevenueMicros - totalByokCostMicros) / totalMcu, 4)
      : 0;

  return {
    totalRevenueUsd,
    totalCostUsd,
    totalNetMarginUsd,
    overallRoiPercent,
    avgRoiPerMcu,
  };
}
