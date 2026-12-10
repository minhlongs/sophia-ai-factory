/**
 * Unit Economics Calculator for Converged Factory Jobs (Gate S8, Supreme #02.1 P6)
 *
 * Computes the 5 required unit-economics metrics with zero-division safety and
 * explicit separation between `measured`, `estimated`, and `unknown` model costs.
 * Never substitutes a fabricated cost of zero for an unknown cost.
 *
 * Layer: tree/convergence (pure domain calculator)
 */

import type { ConvergenceLedgerRecord, CostMeasurementStatus, UnitEconomicsSummary } from './convergence-types';

function roundMetric(value: number): number {
  if (!Number.isFinite(value) || Number.isNaN(value)) return 0;
  return Math.round(value * 10000) / 10000;
}

export function resolveRecordCostStatus(rec: ConvergenceLedgerRecord): CostMeasurementStatus {
  if (rec.costStatus === 'unknown' || rec.verificationReport?.costStatus === 'unknown') return 'unknown';
  if (!Number.isFinite(rec.actualCostUsd) || Number.isNaN(rec.actualCostUsd) || rec.actualCostUsd < 0) return 'unknown';
  if (rec.costStatus === 'estimated' || rec.verificationReport?.costStatus === 'estimated') return 'estimated';
  return 'measured';
}

interface EconomicsAccumulator {
  totalActualCostUsd: number;
  totalRetryCostUsd: number;
  verifiedJobsCount: number;
  knownCostVerifiedJobsCount: number;
  acceptedJobsCount: number;
  knownCostAcceptedArtifactsCount: number;
  executedJobsCount: number;
  unknownCostJobsCount: number;
  hasEstimatedCost: boolean;
}

function safeRatio(numerator: number, denominator: number): number {
  return denominator > 0 ? roundMetric(numerator / denominator) : 0;
}

function accumulateLedgerRecord(acc: EconomicsAccumulator, rec: ConvergenceLedgerRecord): void {
  const status = resolveRecordCostStatus(rec);
  const isUnknownCost = status === 'unknown';
  if (isUnknownCost) acc.unknownCostJobsCount += 1;
  if (status === 'estimated') acc.hasEstimatedCost = true;

  if (!isUnknownCost) {
    acc.totalActualCostUsd += Math.max(0, rec.actualCostUsd || 0);
    acc.totalRetryCostUsd += Math.max(0, rec.retryCostUsd || 0);
  }

  if (rec.executionOutcome !== 'pending') {
    acc.executedJobsCount += 1;
  }

  const isVerified =
    rec.verificationOutcome === 'verified' && rec.verificationReport.hasVerifiedMedia;
  if (!isVerified) return;

  acc.verifiedJobsCount += 1;
  if (!isUnknownCost) acc.knownCostVerifiedJobsCount += 1;

  if (rec.businessOutcome === 'accepted') {
    acc.acceptedJobsCount += 1;
    if (!isUnknownCost) {
      const verifiedArtifacts = rec.artifactManifest.filter((a) => a.verified).length;
      acc.knownCostAcceptedArtifactsCount += Math.max(1, verifiedArtifacts);
    }
  }
}

function resolveCostStatusFields(
  unknownCostJobsCount: number,
  hasEstimatedCost: boolean,
): Partial<Pick<UnitEconomicsSummary, 'unknownCostJobsCount' | 'costStatus'>> {
  if (unknownCostJobsCount > 0) {
    return { unknownCostJobsCount, costStatus: 'unknown' as const };
  }
  if (hasEstimatedCost) {
    return { costStatus: 'estimated' as const };
  }
  return {};
}

export function calculateUnitEconomics(records: ConvergenceLedgerRecord[]): UnitEconomicsSummary {
  if (records.length === 0) {
    return {
      costPerVerifiedJob: 0,
      costPerAcceptedArtifact: 0,
      verificationYield: 0,
      businessAcceptanceYield: 0,
      retryOverhead: 0,
    };
  }

  const acc: EconomicsAccumulator = {
    totalActualCostUsd: 0,
    totalRetryCostUsd: 0,
    verifiedJobsCount: 0,
    knownCostVerifiedJobsCount: 0,
    acceptedJobsCount: 0,
    knownCostAcceptedArtifactsCount: 0,
    executedJobsCount: 0,
    unknownCostJobsCount: 0,
    hasEstimatedCost: false,
  };

  for (const rec of records) {
    accumulateLedgerRecord(acc, rec);
  }

  const totalSpendUsd = acc.totalActualCostUsd + acc.totalRetryCostUsd;

  return {
    costPerVerifiedJob: safeRatio(totalSpendUsd, acc.knownCostVerifiedJobsCount),
    costPerAcceptedArtifact: safeRatio(totalSpendUsd, acc.knownCostAcceptedArtifactsCount),
    verificationYield: safeRatio(acc.verifiedJobsCount, acc.executedJobsCount),
    businessAcceptanceYield: safeRatio(acc.acceptedJobsCount, acc.verifiedJobsCount),
    retryOverhead: safeRatio(acc.totalRetryCostUsd, totalSpendUsd),
    ...resolveCostStatusFields(acc.unknownCostJobsCount, acc.hasEstimatedCost),
  };
}
