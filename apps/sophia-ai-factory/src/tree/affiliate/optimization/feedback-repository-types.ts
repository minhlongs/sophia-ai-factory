/**
 * Types, row mappers, and canonical payload hashing for persisted optimizer
 * feedback (`opc_bandit_arms`, `opc_feedback_events`, `opc_cohort_records`).
 *
 * Layer: tree/affiliate/optimization (imports seed/node primitives only)
 * @module tree/affiliate/optimization/feedback-repository-types
 */

import crypto from 'node:crypto';

export interface FeedbackEvent {
  eventId: string;
  armId: string;
  /** Observed impressions in this cohort/window — never a hardcoded constant. */
  impressions: number;
  conversions: number;
  rewardCents: number;
  costCents: number;
  observedAtMs: number;
  /**
   * 2027 Maturity guard: if commission is pending validation / hold period,
   * conversions and rewards are held until settlement.
   */
  isMatured?: boolean;
  /**
   * Lifecycle stage of the feedback event:
   * - 'initial': Initial observation of impressions, clicks, costs, and tentative/settled conversions.
   * - 'settlement': Subsequent maturation of previously pending conversions; pulls & costs already counted.
   * - 'reversal': Subsequent cancellation / chargeback of previously credited conversions.
   */
  lifecycleStage?: 'initial' | 'settlement' | 'reversal';
  /**
   * Cohort Identity & Reconciliation (Audit Lineage):
   * Ties settlement and reversal events directly to the parent cohort/job/invoice origin.
   */
  cohortId?: string;
  /**
   * Provider/Network source identity (e.g. 'paddle', 'clickbank', 'youtube').
   */
  provider?: string;
  /**
   * Logical adjustment identity (e.g. chargeback refund ID, settlement batch ID)
   * used to prevent double-reversals under distinct eventIds.
   */
  adjustmentId?: string;
}

export interface PersistedArm {
  tenantId: string;
  armId: string;
  alpha: number;
  beta: number;
  pulls: number;
  conversions: number;
  rewardCents: number;
  costCents: number;
  lastEventId: string | null;
  updatedAtMs: number;
}

export interface ArmRow {
  tenant_id: string;
  arm_id: string;
  alpha: number;
  beta: number;
  pulls: number;
  conversions: number;
  reward_cents: number;
  cost_cents: number;
  last_event_id: string | null;
  updated_at: number;
}

export interface FeedbackEventResult {
  applied: boolean;
  status?: 'applied' | 'deferred' | 'duplicate';
  arm: PersistedArm | null;
}

export interface ExistingFeedbackEventRow {
  arm_id: string;
  payload_hash?: string | null;
  status?: string;
  conversions?: number;
  reward_cents?: number;
  cost_cents?: number;
}

export interface CohortRecordRow {
  initial_impressions: number;
  initial_cost_cents: number;
  pending_conversions: number;
  settled_conversions: number;
  reversed_conversions: number;
  settled_reward_cents: number;
  reversed_reward_cents: number;
}

export interface EffectiveEventDeltas {
  effectiveConversions: number;
  effectiveRewardCents: number;
  effectiveFailures: number;
  effectivePulls: number;
  effectiveCostCents: number;
}

export interface SqlGuardFragment {
  condition: string;
  binds: (string | number)[];
}

export function toPersisted(row: ArmRow): PersistedArm {
  return {
    tenantId: row.tenant_id,
    armId: row.arm_id,
    alpha: row.alpha,
    beta: row.beta,
    pulls: row.pulls,
    conversions: row.conversions,
    rewardCents: row.reward_cents,
    costCents: row.cost_cents,
    lastEventId: row.last_event_id,
    updatedAtMs: row.updated_at,
  };
}

/**
 * Deterministic canonical SHA-256 hash for accounting payload identity.
 * Covers 10 immutable economic fields in strict sorted key order.
 * Excludes transport metadata `observedAtMs`.
 */
export function computeAccountingPayloadHash(event: FeedbackEvent): string {
  const canonicalObj = {
    adjustmentId: event.adjustmentId ?? null,
    armId: event.armId,
    cohortId: event.cohortId ?? null,
    conversions: event.conversions,
    costCents: event.costCents,
    impressions: event.impressions,
    isMatured: event.isMatured ?? true,
    lifecycleStage: event.lifecycleStage ?? 'initial',
    provider: event.provider ?? null,
    rewardCents: event.rewardCents,
  };
  const jsonStr = JSON.stringify(canonicalObj, Object.keys(canonicalObj).sort());
  return crypto.createHash('sha256').update(jsonStr).digest('hex');
}
