/**
 * Persisted optimizer feedback (D1 boundary).
 *
 * Each provider/job event is applied EXACTLY ONCE per workspace. The posterior
 * is stored (alpha/beta/pulls/conversions/reward/cost), so a restart or a
 * duplicate webhook cannot add the same reward twice. Selection uses a seeded
 * RNG so a decision can be reproduced from (tenantId, eventId, seed).
 *
 * Layer: tree/affiliate/optimization
 * @module tree/affiliate/optimization/feedback-repository
 */

import { success, failure, type Result } from '@/seed/types/result';
import crypto from 'node:crypto';
import { seededRandom } from './beta-distribution-sampler';
import {
  selectHookWithThompsonSampling,
  selectOptimalPersonaGenderArm,
  type ThompsonHookArm,
  type ThompsonSelectionResult,
  type OptimalPersonaArmResult,
} from './thompson-sampling-optimizer';
import { decodePersonaArmKey } from './persona-arm-codec';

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

interface ArmRow {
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

function toPersisted(row: ArmRow): PersistedArm {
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

export async function getPersistedArm(
  db: D1Database,
  tenantId: string,
  armId: string,
): Promise<PersistedArm | null> {
  const row = await db
    .prepare(
      `SELECT tenant_id, arm_id, alpha, beta, pulls, conversions, reward_cents,
              cost_cents, last_event_id, updated_at
       FROM opc_bandit_arms WHERE tenant_id = ? AND arm_id = ?`,
    )
    .bind(tenantId, armId)
    .first<ArmRow>();
  return row ? toPersisted(row) : null;
}

export interface FeedbackEventResult {
  applied: boolean;
  status?: 'applied' | 'deferred' | 'duplicate';
  arm: PersistedArm | null;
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

interface ExistingFeedbackEventRow {
  arm_id: string;
  payload_hash?: string | null;
  status?: string;
  conversions?: number;
  reward_cents?: number;
  cost_cents?: number;
}

interface CohortRecordRow {
  initial_impressions: number;
  initial_cost_cents: number;
  pending_conversions: number;
  settled_conversions: number;
  reversed_conversions: number;
  settled_reward_cents: number;
  reversed_reward_cents: number;
}

interface EffectiveEventDeltas {
  effectiveConversions: number;
  effectiveRewardCents: number;
  effectiveFailures: number;
  effectivePulls: number;
  effectiveCostCents: number;
}

interface SqlGuardFragment {
  condition: string;
  binds: (string | number)[];
}

function validateFeedbackEventInput(tenantId: string, event: FeedbackEvent): string | null {
  if (!tenantId || !event.eventId || !event.armId) return 'TENANT_EVENT_AND_ARM_REQUIRED';
  if (!Number.isInteger(event.impressions) || event.impressions < 0) return 'IMPRESSIONS_REQUIRED';
  if (!Number.isInteger(event.conversions) || event.conversions < 0) return 'CONVERSIONS_MUST_BE_NON_NEGATIVE_INTEGER';
  if (!Number.isFinite(event.rewardCents) || !Number.isFinite(event.costCents)) return 'MONEY_MUST_BE_FINITE';
  if (event.lifecycleStage !== 'reversal' && event.lifecycleStage !== 'settlement' && event.conversions > event.impressions) {
    return 'CONVERSIONS_EXCEED_IMPRESSIONS';
  }
  return null;
}

async function fetchExistingFeedbackEvent(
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

function checkExistingEventConflict(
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

async function validateCohortLifecycleBoundaries(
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

function computeEffectiveEventDeltas(event: FeedbackEvent): EffectiveEventDeltas {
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

function buildCohortGuard(tenantId: string, event: FeedbackEvent): SqlGuardFragment {
  if (event.cohortId && event.lifecycleStage === 'settlement') {
    return {
      condition: ` AND EXISTS (
        SELECT 1 FROM opc_cohort_records
        WHERE tenant_id = ? AND cohort_id = ? AND (pending_conversions - settled_conversions) >= ?
      )`,
      binds: [tenantId, event.cohortId, event.conversions],
    };
  }
  if (event.cohortId && event.lifecycleStage === 'reversal') {
    return {
      condition: ` AND EXISTS (
        SELECT 1 FROM opc_cohort_records
        WHERE tenant_id = ? AND cohort_id = ?
          AND (settled_conversions - reversed_conversions) >= ?
          AND (settled_reward_cents - reversed_reward_cents) >= ?
      )`,
      binds: [tenantId, event.cohortId, event.conversions, event.rewardCents],
    };
  }
  return { condition: '', binds: [] };
}

function buildAdjustmentOwnershipGuard(
  tenantId: string,
  adjustmentId: string | undefined,
  claimToken: string,
): SqlGuardFragment {
  if (!adjustmentId) return { condition: '', binds: [] };
  return {
    condition: ` AND EXISTS (
      SELECT 1 FROM opc_logical_adjustments
      WHERE tenant_id = ? AND adjustment_id = ? AND claim_token = ?
    )`,
    binds: [tenantId, adjustmentId, claimToken],
  };
}

async function detectPayloadHashColumn(db: D1Database): Promise<boolean> {
  try {
    await db.prepare('SELECT payload_hash FROM opc_feedback_events LIMIT 0').run();
    return true;
  } catch {
    return false;
  }
}

function buildFeedbackEventStatement(params: {
  db: D1Database;
  tenantId: string;
  event: FeedbackEvent;
  existingEvent: ExistingFeedbackEventRow | null;
  hasPayloadHash: boolean;
  currentPayloadHash: string;
  now: number;
  cohortGuard: SqlGuardFragment;
  adjGuard: SqlGuardFragment;
}): D1PreparedStatement {
  const { db, tenantId, event, existingEvent, hasPayloadHash, currentPayloadHash, now, cohortGuard, adjGuard } = params;
  if (existingEvent?.status === 'deferred') {
    return db
      .prepare(
        `UPDATE opc_feedback_events
         SET status = 'applied', applied_at = ?
         WHERE tenant_id = ? AND event_id = ? AND status = 'deferred' AND arm_id = ?
           AND (payload_hash = ? OR payload_hash IS NULL)${cohortGuard.condition}${adjGuard.condition}`,
      )
      .bind(now, tenantId, event.eventId, event.armId, currentPayloadHash, ...cohortGuard.binds, ...adjGuard.binds);
  }
  if (hasPayloadHash) {
    return db
      .prepare(
        `INSERT INTO opc_feedback_events
          (tenant_id, event_id, arm_id, conversions, reward_cents, cost_cents, observed_at, applied_at, payload_hash, status)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'applied'
         WHERE 1 = 1${cohortGuard.condition}${adjGuard.condition}
         ON CONFLICT(tenant_id, event_id) DO NOTHING`,
      )
      .bind(
        tenantId,
        event.eventId,
        event.armId,
        event.conversions,
        event.rewardCents,
        event.costCents,
        event.observedAtMs,
        now,
        currentPayloadHash,
        ...cohortGuard.binds,
        ...adjGuard.binds,
      );
  }
  return db
    .prepare(
      `INSERT INTO opc_feedback_events
        (tenant_id, event_id, arm_id, conversions, reward_cents, cost_cents, observed_at, applied_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?
       WHERE 1 = 1${cohortGuard.condition}${adjGuard.condition}
       ON CONFLICT(tenant_id, event_id) DO NOTHING`,
    )
    .bind(
      tenantId,
      event.eventId,
      event.armId,
      event.conversions,
      event.rewardCents,
      event.costCents,
      event.observedAtMs,
      now,
      ...cohortGuard.binds,
      ...adjGuard.binds,
    );
}

function buildCohortUpdateStatement(params: {
  db: D1Database;
  tenantId: string;
  event: FeedbackEvent;
  claimToken: string;
  now: number;
  adjGuard: SqlGuardFragment;
}): D1PreparedStatement | null {
  const { db, tenantId, event, claimToken, now, adjGuard } = params;
  if (!event.cohortId) return null;

  if (event.isMatured === false) {
    return db
      .prepare(
        `INSERT INTO opc_cohort_records
          (tenant_id, cohort_id, arm_id, provider, initial_impressions, initial_cost_cents, pending_conversions, settled_conversions, reversed_conversions, settled_reward_cents, reversed_reward_cents, created_at, updated_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?
         WHERE EXISTS (
           SELECT 1 FROM opc_arm_applied_events
           WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
         )
         ON CONFLICT(tenant_id, cohort_id) DO UPDATE SET
           pending_conversions = opc_cohort_records.pending_conversions + excluded.pending_conversions,
           updated_at = excluded.updated_at
         WHERE EXISTS (
           SELECT 1 FROM opc_arm_applied_events
           WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
         )`,
      )
      .bind(
        tenantId,
        event.cohortId,
        event.armId,
        event.provider ?? 'unknown',
        event.impressions,
        event.costCents,
        event.conversions,
        now,
        now,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
      );
  }
  if (event.lifecycleStage === 'settlement') {
    return db
      .prepare(
        `UPDATE opc_cohort_records SET
           settled_conversions = settled_conversions + ?,
           settled_reward_cents = settled_reward_cents + ?,
           updated_at = ?
         WHERE tenant_id = ? AND cohort_id = ?
           AND (pending_conversions - settled_conversions) >= ?
           AND EXISTS (
             SELECT 1 FROM opc_arm_applied_events
             WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
           )${adjGuard.condition}`,
      )
      .bind(
        event.conversions,
        event.rewardCents,
        now,
        tenantId,
        event.cohortId,
        event.conversions,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
        ...adjGuard.binds,
      );
  }
  if (event.lifecycleStage === 'reversal') {
    return db
      .prepare(
        `UPDATE opc_cohort_records SET
           reversed_conversions = reversed_conversions + ?,
           reversed_reward_cents = reversed_reward_cents + ?,
           updated_at = ?
         WHERE tenant_id = ? AND cohort_id = ?
           AND (settled_conversions - reversed_conversions) >= ?
           AND (settled_reward_cents - reversed_reward_cents) >= ?
           AND EXISTS (
             SELECT 1 FROM opc_arm_applied_events
             WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
           )${adjGuard.condition}`,
      )
      .bind(
        event.conversions,
        event.rewardCents,
        now,
        tenantId,
        event.cohortId,
        event.conversions,
        event.rewardCents,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
        ...adjGuard.binds,
      );
  }
  return null;
}

function buildFeedbackBatchStatements(params: {
  db: D1Database;
  tenantId: string;
  event: FeedbackEvent;
  existingEvent: ExistingFeedbackEventRow | null;
  hasPayloadHash: boolean;
  currentPayloadHash: string;
  claimToken: string;
  now: number;
}): {
  stmts: D1PreparedStatement[];
  adjStmtIndex: number;
  applyLockStmtIndex: number;
  armStmtIndex: number;
  cohortStmtIndex: number;
} {
  const { db, tenantId, event, existingEvent, hasPayloadHash, currentPayloadHash, claimToken, now } = params;
  const deltas = computeEffectiveEventDeltas(event);
  const cohortGuard = buildCohortGuard(tenantId, event);
  const adjGuard = buildAdjustmentOwnershipGuard(tenantId, event.adjustmentId, claimToken);
  const stmts: D1PreparedStatement[] = [];

  let adjStmtIndex = -1;
  if (event.adjustmentId) {
    adjStmtIndex = stmts.length;
    stmts.push(
      db
        .prepare(
          `INSERT INTO opc_logical_adjustments
            (tenant_id, adjustment_id, cohort_id, arm_id, adjustment_type, delta_conversions, delta_reward_cents, claim_token, applied_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE 1 = 1${cohortGuard.condition}
           ON CONFLICT(tenant_id, adjustment_id) DO NOTHING`,
        )
        .bind(
          tenantId,
          event.adjustmentId,
          event.cohortId ?? 'unspecified',
          event.armId,
          event.lifecycleStage === 'reversal' ? 'reversal' : 'settlement',
          event.conversions,
          event.rewardCents,
          claimToken,
          now,
          ...cohortGuard.binds,
        ),
    );
  }

  stmts.push(
    buildFeedbackEventStatement({
      db,
      tenantId,
      event,
      existingEvent,
      hasPayloadHash,
      currentPayloadHash,
      now,
      cohortGuard,
      adjGuard,
    }),
  );

  const applyLockStmtIndex = stmts.length;
  const identitySql = hasPayloadHash
    ? ` AND EXISTS (
        SELECT 1 FROM opc_feedback_events
        WHERE tenant_id = ? AND event_id = ? AND arm_id = ?
          AND (payload_hash = ? OR payload_hash IS NULL)
      )`
    : ` AND EXISTS (
        SELECT 1 FROM opc_feedback_events
        WHERE tenant_id = ? AND event_id = ? AND arm_id = ?
      )`;
  const identityBinds = hasPayloadHash
    ? [tenantId, event.eventId, event.armId, currentPayloadHash]
    : [tenantId, event.eventId, event.armId];

  stmts.push(
    db
      .prepare(
        `INSERT INTO opc_arm_applied_events (tenant_id, arm_id, event_id, claim_token, applied_at)
         SELECT ?, ?, ?, ?, ?
         WHERE 1 = 1${cohortGuard.condition}${adjGuard.condition}${identitySql}
         ON CONFLICT(tenant_id, arm_id, event_id) DO NOTHING`,
      )
      .bind(tenantId, event.armId, event.eventId, claimToken, now, ...cohortGuard.binds, ...adjGuard.binds, ...identityBinds),
  );

  const armCondition = `${adjGuard.condition}${cohortGuard.condition}`;
  const armBinds = [...adjGuard.binds, ...cohortGuard.binds];
  const armStmtIndex = stmts.length;
  stmts.push(
    db
      .prepare(
        `INSERT INTO opc_bandit_arms
          (tenant_id, arm_id, alpha, beta, pulls, conversions, reward_cents, cost_cents, last_event_id, updated_at)
         SELECT ?, ?, 1 + ?, 1 + ?, ?, ?, ?, ?, ?, ?
         WHERE EXISTS (
           SELECT 1 FROM opc_arm_applied_events
           WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
         )${armCondition}
         ON CONFLICT(tenant_id, arm_id) DO UPDATE SET
           alpha = opc_bandit_arms.alpha + excluded.alpha - 1,
           beta = opc_bandit_arms.beta + excluded.beta - 1,
           pulls = opc_bandit_arms.pulls + excluded.pulls,
           conversions = opc_bandit_arms.conversions + excluded.conversions,
           reward_cents = opc_bandit_arms.reward_cents + excluded.reward_cents,
           cost_cents = opc_bandit_arms.cost_cents + excluded.cost_cents,
           last_event_id = excluded.last_event_id,
           updated_at = excluded.updated_at
         WHERE EXISTS (
           SELECT 1 FROM opc_arm_applied_events
           WHERE tenant_id = ? AND arm_id = ? AND event_id = ? AND claim_token = ?
         )${armCondition}`,
      )
      .bind(
        tenantId,
        event.armId,
        deltas.effectiveConversions,
        deltas.effectiveFailures,
        deltas.effectivePulls,
        deltas.effectiveConversions,
        deltas.effectiveRewardCents,
        deltas.effectiveCostCents,
        event.eventId,
        now,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
        ...armBinds,
        tenantId,
        event.armId,
        event.eventId,
        claimToken,
        ...armBinds,
      ),
  );

  let cohortStmtIndex = -1;
  const cohortStmt = buildCohortUpdateStatement({ db, tenantId, event, claimToken, now, adjGuard });
  if (cohortStmt) {
    cohortStmtIndex = stmts.length;
    stmts.push(cohortStmt);
  }

  return { stmts, adjStmtIndex, applyLockStmtIndex, armStmtIndex, cohortStmtIndex };
}

async function persistDeferredFeedbackEvent(
  db: D1Database,
  tenantId: string,
  event: FeedbackEvent,
  currentPayloadHash: string,
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO opc_feedback_events
          (tenant_id, event_id, arm_id, conversions, reward_cents, cost_cents, observed_at, applied_at, payload_hash, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'deferred')
         ON CONFLICT(tenant_id, event_id) DO NOTHING`,
      )
      .bind(
        tenantId,
        event.eventId,
        event.armId,
        event.conversions,
        event.rewardCents,
        event.costCents,
        event.observedAtMs,
        currentPayloadHash,
      )
      .run();
  } catch {
    // Fallback for pre-0491 schemas without payload_hash column
    await db
      .prepare(
        `INSERT INTO opc_feedback_events
          (tenant_id, event_id, arm_id, conversions, reward_cents, cost_cents, observed_at, applied_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT(tenant_id, event_id) DO NOTHING`,
      )
      .bind(
        tenantId,
        event.eventId,
        event.armId,
        event.conversions,
        event.rewardCents,
        event.costCents,
        event.observedAtMs,
      )
      .run();
  }
}

async function classifyUnappliedOutcome(params: {
  db: D1Database;
  tenantId: string;
  event: FeedbackEvent;
  currentPayloadHash: string;
  claimToken: string;
  adjChanges: number;
}): Promise<Result<FeedbackEventResult, string>> {
  const { db, tenantId, event, currentPayloadHash, claimToken, adjChanges } = params;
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
      return success({ applied: false, status: 'duplicate', arm: await getPersistedArm(db, tenantId, event.armId) });
    }
  }

  if (event.adjustmentId && adjChanges === 0) {
    const existingAdj = await db
      .prepare('SELECT adjustment_id, claim_token FROM opc_logical_adjustments WHERE tenant_id = ? AND adjustment_id = ?')
      .bind(tenantId, event.adjustmentId)
      .first<{ adjustment_id: string; claim_token: string }>();
    if (existingAdj && existingAdj.claim_token !== claimToken) {
      return success({ applied: false, status: 'duplicate', arm: await getPersistedArm(db, tenantId, event.armId) });
    }
  }

  if (!postCheckEvent) {
    await persistDeferredFeedbackEvent(db, tenantId, event, currentPayloadHash);
  }

  return success({ applied: false, status: 'deferred', arm: await getPersistedArm(db, tenantId, event.armId) });
}

async function runPreWriteGuards(
  db: D1Database,
  tenantId: string,
  event: FeedbackEvent,
  currentPayloadHash: string,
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
        result: success({ applied: false, status: 'duplicate', arm: await getPersistedArm(db, tenantId, event.armId) }),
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
        result: success({ applied: false, status: 'duplicate', arm: await getPersistedArm(db, tenantId, event.armId) }),
      };
    }
  }

  const existingArm = await getPersistedArm(db, tenantId, event.armId);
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

/**
 * Atomic exactly-once application using Cloudflare D1 batch transaction:
 * The event insert acts as the lock; if the event already exists, the arm
 * update is not applied. Both statements execute in a single atomic batch
 * so no intermediate failure can persist the event lock without the arm update.
 */
export async function recordFeedbackOnce(
  db: D1Database,
  tenantId: string,
  event: FeedbackEvent,
): Promise<Result<FeedbackEventResult, string>> {
  const validationError = validateFeedbackEventInput(tenantId, event);
  if (validationError) return failure(validationError);

  const now = Date.now();
  const currentPayloadHash = computeAccountingPayloadHash(event);

  try {
    const preCheck = await runPreWriteGuards(db, tenantId, event, currentPayloadHash);
    if (preCheck.kind === 'done') return preCheck.result;

    const claimToken = crypto.randomUUID();
    const hasPayloadHash = await detectPayloadHashColumn(db);
    const batch = buildFeedbackBatchStatements({
      db,
      tenantId,
      event,
      existingEvent: preCheck.existingEvent,
      hasPayloadHash,
      currentPayloadHash,
      claimToken,
      now,
    });

    const results = await db.batch(batch.stmts);
    const adjChanges = batch.adjStmtIndex >= 0 ? (results[batch.adjStmtIndex]?.meta?.changes ?? 0) : 1;
    const lockChanges = results[batch.applyLockStmtIndex]?.meta?.changes ?? 0;
    const armChanges = results[batch.armStmtIndex]?.meta?.changes ?? 0;
    const isCohortTransition = event.lifecycleStage === 'settlement' || event.lifecycleStage === 'reversal';
    const cohortMatched =
      batch.cohortStmtIndex === -1 || !isCohortTransition || (results[batch.cohortStmtIndex]?.meta?.changes ?? 0) > 0;

    if (adjChanges > 0 && lockChanges > 0 && armChanges > 0 && cohortMatched) {
      return success({ applied: true, status: 'applied', arm: await getPersistedArm(db, tenantId, event.armId) });
    }

    return await classifyUnappliedOutcome({ db, tenantId, event, currentPayloadHash, claimToken, adjChanges });
  } catch (err) {
    return failure(err instanceof Error ? err.message : String(err));
  }
}

/** Deterministic next decision from persisted posteriors only. */
export async function chooseNextArm(
  db: D1Database,
  tenantId: string,
  armIds: string[],
  seed: number,
): Promise<(ThompsonSelectionResult & Partial<OptimalPersonaArmResult>) | null> {
  if (armIds.length === 0) return null;
  const arms: ThompsonHookArm[] = [];
  let isComposite = false;

  for (const armId of armIds) {
    const row = await getPersistedArm(db, tenantId, armId);
    if (decodePersonaArmKey(armId)) {
      isComposite = true;
    }
    // Missing posterior = fresh prior, never fabricated observed impressions.
    arms.push({
      id: armId,
      name: armId,
      niche: 'saas_global',
      impressions: row?.pulls ?? 0,
      conversions: row?.conversions ?? 0,
      totalRewardCents: row?.rewardCents ?? 0,
      totalCostCents: row?.costCents ?? 0,
      priorAlpha: row?.alpha ?? 1,
      priorBeta: row?.beta ?? 1,
    });
  }

  const rng = seededRandom(seed);
  if (isComposite) {
    return selectOptimalPersonaGenderArm(arms, rng);
  }
  return selectHookWithThompsonSampling(arms, rng);
}
