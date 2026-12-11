// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  computeAccountingPayloadHash,
  toPersisted,
  type FeedbackEvent,
} from '../feedback-repository-types';
import {
  checkExistingEventConflict,
  computeEffectiveEventDeltas,
  validateFeedbackEventInput,
} from '../feedback-repository-guards';
import {
  buildAdjustmentOwnershipGuard,
  buildCohortGuard,
  detectPayloadHashColumn,
} from '../feedback-repository-sql-builders';

const BASE_EVENT: FeedbackEvent = {
  eventId: 'evt_1',
  armId: 'arm_a',
  impressions: 100,
  conversions: 10,
  rewardCents: 5000,
  costCents: 1200,
  observedAtMs: 1796083200000,
};

describe('feedback-repository extracted modules', () => {
  it('maps ArmRow via toPersisted and hashes canonical accounting fields ignoring observedAtMs', () => {
    const persisted = toPersisted({
      tenant_id: 't1',
      arm_id: 'arm_a',
      alpha: 11,
      beta: 91,
      pulls: 100,
      conversions: 10,
      reward_cents: 5000,
      cost_cents: 1200,
      last_event_id: 'evt_1',
      updated_at: 1796083200000,
    });
    expect(persisted).toEqual({
      tenantId: 't1',
      armId: 'arm_a',
      alpha: 11,
      beta: 91,
      pulls: 100,
      conversions: 10,
      rewardCents: 5000,
      costCents: 1200,
      lastEventId: 'evt_1',
      updatedAtMs: 1796083200000,
    });

    const h1 = computeAccountingPayloadHash(BASE_EVENT);
    const h2 = computeAccountingPayloadHash({ ...BASE_EVENT, observedAtMs: BASE_EVENT.observedAtMs + 9999 });
    const h3 = computeAccountingPayloadHash({ ...BASE_EVENT, rewardCents: 5001 });
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it('validates all feedback event input constraints', () => {
    expect(validateFeedbackEventInput('', BASE_EVENT)).toBe('TENANT_EVENT_AND_ARM_REQUIRED');
    expect(validateFeedbackEventInput('t1', { ...BASE_EVENT, impressions: -1 })).toBe('IMPRESSIONS_REQUIRED');
    expect(validateFeedbackEventInput('t1', { ...BASE_EVENT, conversions: 1.5 })).toBe(
      'CONVERSIONS_MUST_BE_NON_NEGATIVE_INTEGER',
    );
    expect(validateFeedbackEventInput('t1', { ...BASE_EVENT, rewardCents: Number.POSITIVE_INFINITY })).toBe(
      'MONEY_MUST_BE_FINITE',
    );
    expect(validateFeedbackEventInput('t1', { ...BASE_EVENT, impressions: 5, conversions: 10 })).toBe(
      'CONVERSIONS_EXCEED_IMPRESSIONS',
    );
    expect(
      validateFeedbackEventInput('t1', {
        ...BASE_EVENT,
        impressions: 0,
        conversions: 5,
        lifecycleStage: 'settlement',
      }),
    ).toBeNull();
    expect(validateFeedbackEventInput('t1', BASE_EVENT)).toBeNull();
  });

  it('checks existing event conflicts for arm mismatch, hash mismatch, and legacy quantities', () => {
    const hash = computeAccountingPayloadHash(BASE_EVENT);
    expect(checkExistingEventConflict({ arm_id: 'arm_other', payload_hash: hash }, BASE_EVENT, hash)).toBe(
      'EVENT_ID_ALREADY_BOUND_TO_DIFFERENT_ARM',
    );
    expect(checkExistingEventConflict({ arm_id: 'arm_a', payload_hash: 'different' }, BASE_EVENT, hash)).toBe(
      'ACCOUNTING_PAYLOAD_MISMATCH_ON_EVENT_ID',
    );
    expect(checkExistingEventConflict({ arm_id: 'arm_a', payload_hash: hash }, BASE_EVENT, hash)).toBeNull();
    expect(
      checkExistingEventConflict(
        { arm_id: 'arm_a', payload_hash: null, conversions: 99, reward_cents: 5000, cost_cents: 1200 },
        BASE_EVENT,
        hash,
      ),
    ).toBe('ACCOUNTING_PAYLOAD_MISMATCH_ON_EVENT_ID');
    expect(
      checkExistingEventConflict(
        { arm_id: 'arm_a', payload_hash: null, conversions: 10, reward_cents: 5000, cost_cents: 1200 },
        BASE_EVENT,
        hash,
      ),
    ).toBeNull();
  });

  it('computes effective deltas across initial, unmatured, settlement, and reversal stages', () => {
    expect(computeEffectiveEventDeltas({ ...BASE_EVENT, isMatured: false })).toEqual({
      effectivePulls: 100,
      effectiveCostCents: 1200,
      effectiveConversions: 0,
      effectiveRewardCents: 0,
      effectiveFailures: 0,
    });
    expect(computeEffectiveEventDeltas({ ...BASE_EVENT, lifecycleStage: 'settlement' })).toEqual({
      effectivePulls: 0,
      effectiveCostCents: 0,
      effectiveConversions: 10,
      effectiveRewardCents: 5000,
      effectiveFailures: 90,
    });
    expect(computeEffectiveEventDeltas({ ...BASE_EVENT, lifecycleStage: 'reversal' })).toEqual({
      effectivePulls: 0,
      effectiveCostCents: 0,
      effectiveConversions: -10,
      effectiveRewardCents: -5000,
      effectiveFailures: 0,
    });
    expect(computeEffectiveEventDeltas(BASE_EVENT)).toEqual({
      effectivePulls: 100,
      effectiveCostCents: 1200,
      effectiveConversions: 10,
      effectiveRewardCents: 5000,
      effectiveFailures: 90,
    });
  });

  it('builds SQL guard fragments and detects payload_hash column presence', async () => {
    expect(buildCohortGuard('t1', BASE_EVENT)).toEqual({ condition: '', binds: [] });

    const settlementGuard = buildCohortGuard('t1', {
      ...BASE_EVENT,
      cohortId: 'coh_1',
      lifecycleStage: 'settlement',
    });
    expect(settlementGuard.condition).toContain('pending_conversions - settled_conversions');
    expect(settlementGuard.binds).toEqual(['t1', 'coh_1', 10]);

    const reversalGuard = buildCohortGuard('t1', {
      ...BASE_EVENT,
      cohortId: 'coh_1',
      lifecycleStage: 'reversal',
    });
    expect(reversalGuard.condition).toContain('settled_reward_cents - reversed_reward_cents');
    expect(reversalGuard.binds).toEqual(['t1', 'coh_1', 10, 5000]);

    expect(buildAdjustmentOwnershipGuard('t1', undefined, 'tok_1')).toEqual({ condition: '', binds: [] });
    const adjGuard = buildAdjustmentOwnershipGuard('t1', 'adj_1', 'tok_1');
    expect(adjGuard.condition).toContain('opc_logical_adjustments');
    expect(adjGuard.binds).toEqual(['t1', 'adj_1', 'tok_1']);

    const dbWithCol = {
      prepare: vi.fn().mockReturnValue({ run: vi.fn().mockResolvedValue({ success: true }) }),
    } as unknown as D1Database;
    expect(await detectPayloadHashColumn(dbWithCol)).toBe(true);

    const dbWithoutCol = {
      prepare: vi.fn().mockReturnValue({ run: vi.fn().mockRejectedValue(new Error('no such column')) }),
    } as unknown as D1Database;
    expect(await detectPayloadHashColumn(dbWithoutCol)).toBe(false);
  });
});
