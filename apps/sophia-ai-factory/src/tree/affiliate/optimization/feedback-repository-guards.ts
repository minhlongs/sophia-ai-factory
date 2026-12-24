/**
 * Input validation, idempotency conflict checks, cohort lifecycle guards,
 * effective delta computation, and post-batch outcome classification for
 * persisted optimizer feedback.
 *
 * Layer: tree/affiliate/optimization (imports seed + sibling types only)
 * @module tree/affiliate/optimization/feedback-repository-guards
 */

import { success, failure, type Result } from '@/seed/types/result';
import type {
  CohortRecordRow,
  EffectiveEventDeltas,
  ExistingFeedbackEventRow,
  FeedbackEvent,
  FeedbackEventResult,
  PersistedArm,
} from './feedback-repository-types';

export function validateFeedbackEventInput(tenantId: string, event: FeedbackEvent): string | null {
  if (!tenantId || !event.eventId || !event.armId) return 'TENANT_EVENT_AND_ARM_REQUIRED';
  if (!Number.isInteger(event.impressions) || event.impressions < 0) return 'IMPRESSIONS_REQUIRED';
  if (!Number.isInteger(event.conversions) || event.conversions < 0) return 'CONVERSIONS_MUST_BE_NON_NEGATIVE_INTEGER';
  if (!Number.isFinite(event.rewardCents) || !Number.isFinite(event.costCents)) return 'MONEY_MUST_BE_FINITE';
  if (event.lifecycleStage !== 'reversal' && event.lifecycleStage !== 'settlement' && event.conversions > event.impressions) {
    return 'CONVERSIONS_EXCEED_IMPRESSIONS';
  }
  return null;
}

export async function fetchExistingFeedbackEvent(
  db: D1Database,
  tenantId: string,
  eventId: string,
): Promise<ExistingFeedbackEventRow | null> {
  try {
    return await db
      .prepare(
        'SELECT arm_id, payload_hash, status, conversions, reward_cents, cost_cents FROM opc_feedback_events WHERE tenant_id = ? AND event_id = ?',
      )
      .bind(tenantId, eventId)
      .first<ExistingFeedbackEventRow>();
  } catch {
    // Fallback for pre-0491 schemas without payload_hash column
    return await db
      .prepare('SELECT arm_id, conversions, reward_cents, cost_cents FROM opc_feedback_events WHERE tenant_id = ? AND event_id = ?')
      .bind(tenantId, eventId)
      .first<ExistingFeedbackEventRow>();
  }
}

export function checkExistingEventConflict(
  existing: ExistingFeedbackEventRow,
  event: FeedbackEvent,
  currentPayloadHash: string,
): string | null {
  if (existing.arm_id !== event.armId) {
    return 'EVENT_ID_ALREADY_BOUND_TO_DIFFERENT_ARM';
  }
  if (existing.payload_hash !== undefined && existing.payload_hash !== null) {
    return existing.payload_hash !== currentPayloadHash ? 'ACCOUNTING_PAYLOAD_MISMATCH_ON_EVENT_ID' : null;
  }
  const quantitiesDiffer =
    (existing.conversions !== undefined && existing.conversions !== event.conversions) ||
    (existing.reward_cents !== undefined && existing.reward_cents !== event.rewardCents) ||
    (existing.cost_cents !== undefined && existing.cost_cents !== event.costCents);
  return quantitiesDiffer ? 'ACCOUNTING_PAYLOAD_MISMATCH_ON_EVENT_ID' : null;
}

export async function validateCohortLifecycleBoundaries(
  db: D1Database,
  tenantId: string,
  event: FeedbackEvent,
): Promise<string | null> {
  if (!event.cohortId) return null;
  const cohortRecord = await db
    .prepare(
      'SELECT initial_impressions, initial_cost_cents, pending_conversions, settled_conversions, reversed_conversions, settled_reward_cents, reversed_reward_cents FROM opc_cohort_records WHERE tenant_id = ? AND cohort_id = ?',
    )
    .bind(tenantId, event.cohortId)
    .first<CohortRecordRow>();

  if (event.lifecycleStage === 'settlement') {
    if (!cohortRecord) return 'SETTLEMENT_REQUIRES_EXISTING_PENDING_COHORT';
    const remainingPending = cohortRecord.pending_conversions - cohortRecord.settled_conversions;
    return event.conversions > remainingPending ? 'SETTLEMENT_EXCEEDS_PENDING_COHORT_CONVERSIONS' : null;
  }
  if (event.lifecycleStage === 'reversal') {
    if (!cohortRecord) return 'REVERSAL_REQUIRES_EXISTING_COHORT';
    const netCreditedConversions = cohortRecord.settled_conversions - cohortRecord.reversed_conversions;
    const netCreditedReward = cohortRecord.settled_reward_cents - cohortRecord.reversed_reward_cents;
    if (event.conversions > netCreditedConversions || event.rewardCents > netCreditedReward) {
      return 'REVERSAL_EXCEEDS_COHORT_CREDITED_AMOUNT';
    }
  }
  return null;
}

export function computeEffectiveEventDeltas(event: FeedbackEvent): EffectiveEventDeltas {
  if (event.isMatured === false) {
    return {
      effectivePulls: event.impressions,
      effectiveCostCents: event.costCents,
      effectiveConversions: 0,
      effectiveRewardCents: 0,
      effectiveFailures: 0,
    };
  }
  if (event.lifecycleStage === 'settlement') {
    return {
      effectivePulls: 0,
      effectiveCostCents: 0,
      effectiveConversions: event.conversions,
      effectiveRewardCents: event.rewardCents,
      effectiveFailures: Math.max(0, event.impressions - event.conversions),
    };
  }
  if (event.lifecycleStage === 'reversal') {
    return {
      effectivePulls: 0,
      effectiveCostCents: 0,
      effectiveConversions: -event.conversions,
      effectiveRewardCents: -event.rewardCents,
      effectiveFailures: 0,
    };
  }
  return {
    effectivePulls: event.impressions,
    effectiveCostCents: event.costCents,
    effectiveConversions: event.conversions,
    effectiveRewardCents: event.rewardCents,
    effectiveFailures: Math.max(0, event.impressions - event.conversions),
  };
}

export async function runPreWriteGuards(
  db: D1Database,
  tenantId: string,
  event: FeedbackEvent,
  currentPayloadHash: string,
  getArm: (db: D1Database, tenantId: string, armId: string) => Promise<PersistedArm | null>,
): Promise<
  | { kind: 'proceed'; existingEvent: ExistingFeedbackEventRow | null }
  | { kind: 'done'; result: Result<FeedbackEventResult, string> }
> {
  const existingEvent = await fetchExistingFeedbackEvent(db, tenantId, event.eventId);
  if (existingEvent) {
    const conflictError = checkExistingEventConflict(existingEvent, event, currentPayloadHash);
    if (conflictError) return { kind: 'done', result: failure(conflictError) };
    if (existingEvent.status === 'applied' || !existingEvent.status) {
      return {
        kind: 'done',
        result: success({ applied: false, status: 'duplicate', arm: await getArm(db, tenantId, event.armId) }),
      };
    }
  }

  if (event.adjustmentId) {
    const existingAdj = await db
      .prepare('SELECT adjustment_id, arm_id FROM opc_logical_adjustments WHERE tenant_id = ? AND adjustment_id = ?')
      .bind(tenantId, event.adjustmentId)
      .first<{ adjustment_id: string; arm_id: string }>();
    if (existingAdj) {
      return {
        kind: 'done',
        result: success({ applied: false, status: 'duplicate', arm: await getArm(db, tenantId, event.armId) }),
      };
    }
  }

  const existingArm = await getArm(db, tenantId, event.armId);
  if (event.lifecycleStage === 'reversal') {
    if (!existingArm) return { kind: 'done', result: failure('CANNOT_REVERSE_NONEXISTENT_ARM') };
    if (existingArm.conversions < event.conversions || existingArm.rewardCents < event.rewardCents) {
      return { kind: 'done', result: failure('REVERSAL_EXCEEDS_CREDITED_CONVERSIONS_OR_REWARD') };
    }
  }

  const cohortError = await validateCohortLifecycleBoundaries(db, tenantId, event);
  if (cohortError) return { kind: 'done', result: failure(cohortError) };

  return { kind: 'proceed', existingEvent };
}

export async function classifyUnappliedOutcome(params: {
  db: D1Database;
  tenantId: string;
  event: FeedbackEvent;
  currentPayloadHash: string;
  claimToken: string;
  adjChanges: number;
  getArm: (db: D1Database, tenantId: string, armId: string) => Promise<PersistedArm | null>;
  persistDeferred: (db: D1Database, tenantId: string, event: FeedbackEvent, currentPayloadHash: string) => Promise<void>;
}): Promise<Result<FeedbackEventResult, string>> {
  const { db, tenantId, event, currentPayloadHash, claimToken, adjChanges, getArm, persistDeferred } = params;
  const postCheckEvent = await db
    .prepare(
      'SELECT arm_id, payload_hash, status, conversions, reward_cents, cost_cents FROM opc_feedback_events WHERE tenant_id = ? AND event_id = ?',
    )
    .bind(tenantId, event.eventId)
    .first<ExistingFeedbackEventRow>();

  if (postCheckEvent) {
    const conflictError = checkExistingEventConflict(postCheckEvent, event, currentPayloadHash);
    if (conflictError) return failure(conflictError);
    if (postCheckEvent.status === 'applied') {
      return success({ applied: false, status: 'duplicate', arm: await getArm(db, tenantId, event.armId) });
    }
  }

  if (event.adjustmentId && adjChanges === 0) {
    const existingAdj = await db
      .prepare('SELECT adjustment_id, claim_token FROM opc_logical_adjustments WHERE tenant_id = ? AND adjustment_id = ?')
      .bind(tenantId, event.adjustmentId)
      .first<{ adjustment_id: string; claim_token: string }>();
    if (existingAdj && existingAdj.claim_token !== claimToken) {
      return success({ applied: false, status: 'duplicate', arm: await getArm(db, tenantId, event.armId) });
    }
  }

  if (!postCheckEvent) {
    await persistDeferred(db, tenantId, event, currentPayloadHash);
  }

  return success({ applied: false, status: 'deferred', arm: await getArm(db, tenantId, event.armId) });
}
