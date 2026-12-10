import { describe, it, expect } from 'vitest';
import type { ConvergenceLedgerRecord } from '../convergence-types';
import {
  resolveRecordCostStatus,
  calculateUnitEconomics,
} from '../unit-economics-calculator';

function makeRecord(overrides: Partial<ConvergenceLedgerRecord> = {}): ConvergenceLedgerRecord {
  return {
    jobId: 'job_1',
    workspaceId: 'ws_1',
    userId: 'user_1',
    missionId: null,
    executionRunId: null,
    mekongJobId: null,
    idempotencyKey: 'idem_1',
    attemptNo: 1,
    leaseToken: null,
    leaseExpiresAt: null,
    version: 1,
    lifecycleStage: 'converged_terminal',
    executionOutcome: 'succeeded',
    verificationOutcome: 'verified',
    deliveryOutcome: 'confirmed',
    businessOutcome: 'accepted',
    executionMode: 'LOCAL_DETERMINISTIC',
    sideEffectUncertain: false,
    crashPreservedPath: null,
    estimatedCostUsd: 1,
    actualCostUsd: 2,
    retryCostUsd: 0.5,
    costStatus: 'measured',
    artifactManifest: [
      {
        artifactId: 'art_1',
        stageId: 'media_render_dispatch',
        kind: 'video',
        sha256: 'a'.repeat(64),
        sizeBytes: 1024,
        uri: 'r2://art_1',
        verified: true,
      },
    ],
    verificationReport: {
      hasVerifiedMedia: true,
      checkedCount: 1,
      passedCount: 1,
      checksumMatched: true,
      durationValid: true,
    },
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
    ...overrides,
  };
}

describe('resolveRecordCostStatus', () => {
  it('returns unknown when costStatus or verificationReport.costStatus is unknown', () => {
    expect(resolveRecordCostStatus(makeRecord({ costStatus: 'unknown' }))).toBe('unknown');
    expect(
      resolveRecordCostStatus(
        makeRecord({
          costStatus: 'measured',
          verificationReport: {
            hasVerifiedMedia: true,
            checkedCount: 1,
            passedCount: 1,
            checksumMatched: true,
            durationValid: true,
            costStatus: 'unknown',
          },
        }),
      ),
    ).toBe('unknown');
  });

  it('returns unknown for non-finite, NaN, or negative actualCostUsd', () => {
    expect(resolveRecordCostStatus(makeRecord({ actualCostUsd: Number.NaN }))).toBe('unknown');
    expect(resolveRecordCostStatus(makeRecord({ actualCostUsd: Number.POSITIVE_INFINITY }))).toBe('unknown');
    expect(resolveRecordCostStatus(makeRecord({ actualCostUsd: -1 }))).toBe('unknown');
  });

  it('returns estimated when costStatus or verificationReport marks estimated', () => {
    expect(resolveRecordCostStatus(makeRecord({ costStatus: 'estimated' }))).toBe('estimated');
    expect(
      resolveRecordCostStatus(
        makeRecord({
          costStatus: undefined,
          verificationReport: {
            hasVerifiedMedia: true,
            checkedCount: 1,
            passedCount: 1,
            checksumMatched: true,
            durationValid: true,
            costStatus: 'estimated',
          },
        }),
      ),
    ).toBe('estimated');
  });

  it('returns measured for finite non-negative actualCostUsd without estimated/unknown flags', () => {
    expect(resolveRecordCostStatus(makeRecord())).toBe('measured');
  });
});

describe('calculateUnitEconomics', () => {
  it('returns all zeros for empty records', () => {
    expect(calculateUnitEconomics([])).toEqual({
      costPerVerifiedJob: 0,
      costPerAcceptedArtifact: 0,
      verificationYield: 0,
      businessAcceptanceYield: 0,
      retryOverhead: 0,
    });
  });

  it('calculates measured unit economics across verified, accepted, and unverified records', () => {
    const rec1 = makeRecord({
      actualCostUsd: 3,
      retryCostUsd: 1,
      artifactManifest: [
        { artifactId: 'a1', stageId: 'media_render_dispatch', kind: 'video', sha256: 'a'.repeat(64), sizeBytes: 10, uri: 'u1', verified: true },
        { artifactId: 'a2', stageId: 'media_render_dispatch', kind: 'video', sha256: 'b'.repeat(64), sizeBytes: 10, uri: 'u2', verified: true },
      ],
    });
    const rec2 = makeRecord({
      jobId: 'job_2',
      actualCostUsd: 1,
      retryCostUsd: 0,
      verificationOutcome: 'failed',
      businessOutcome: 'rejected',
      verificationReport: {
        hasVerifiedMedia: false,
        checkedCount: 1,
        passedCount: 0,
        checksumMatched: false,
        durationValid: false,
      },
    });
    const rec3 = makeRecord({
      jobId: 'job_3',
      executionOutcome: 'pending',
      verificationOutcome: 'pending',
      businessOutcome: 'pending',
      actualCostUsd: 0,
      retryCostUsd: 0,
      verificationReport: {
        hasVerifiedMedia: false,
        checkedCount: 0,
        passedCount: 0,
        checksumMatched: false,
        durationValid: false,
      },
    });

    const summary = calculateUnitEconomics([rec1, rec2, rec3]);

    // Total spend = (3 + 1) + (1 + 0) + 0 = 5; retry = 1
    expect(summary.costPerVerifiedJob).toBe(5);
    expect(summary.costPerAcceptedArtifact).toBe(2.5);
    expect(summary.verificationYield).toBe(0.5); // 1 verified / 2 executed
    expect(summary.businessAcceptanceYield).toBe(1); // 1 accepted / 1 verified
    expect(summary.retryOverhead).toBe(0.2); // 1 / 5
    expect(summary.costStatus).toBeUndefined();
    expect(summary.unknownCostJobsCount).toBeUndefined();
  });

  it('propagates estimated costStatus when any record has estimated cost and none unknown', () => {
    const rec = makeRecord({
      costStatus: 'estimated',
      actualCostUsd: 2,
      retryCostUsd: 0,
      artifactManifest: [], // exercises Math.max(1, verifiedArtifacts)
    });

    const summary = calculateUnitEconomics([rec]);
    expect(summary.costStatus).toBe('estimated');
    expect(summary.costPerAcceptedArtifact).toBe(2);
  });

  it('excludes unknown cost records from spend and marks unknownCostJobsCount', () => {
    const unknownRec = makeRecord({
      jobId: 'job_unknown',
      costStatus: 'unknown',
      actualCostUsd: 99,
      retryCostUsd: 10,
    });
    const knownRec = makeRecord({
      jobId: 'job_known',
      costStatus: 'estimated',
      actualCostUsd: 4,
      retryCostUsd: 0,
      businessOutcome: 'rejected',
    });

    const summary = calculateUnitEconomics([unknownRec, knownRec]);
    expect(summary.unknownCostJobsCount).toBe(1);
    expect(summary.costStatus).toBe('unknown');
    expect(summary.costPerVerifiedJob).toBe(4);
    expect(summary.costPerAcceptedArtifact).toBe(0);
    expect(summary.businessAcceptanceYield).toBe(0.5);
  });
});
