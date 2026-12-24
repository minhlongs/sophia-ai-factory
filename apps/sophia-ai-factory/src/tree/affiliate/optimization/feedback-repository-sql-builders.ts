/**
 * D1 SQL statement builders and schema capability probes for atomic
 * exactly-once optimizer feedback batches.
 *
 * Layer: tree/affiliate/optimization (imports sibling types & guards only)
 * @module tree/affiliate/optimization/feedback-repository-sql-builders
 */

import type {
  ExistingFeedbackEventRow,
  FeedbackEvent,
  SqlGuardFragment,
} from './feedback-repository-types';
import { computeEffectiveEventDeltas } from './feedback-repository-guards';

export function buildCohortGuard(tenantId: string, event: FeedbackEvent): SqlGuardFragment {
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

export function buildAdjustmentOwnershipGuard(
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

export async function detectPayloadHashColumn(db: D1Database): Promise<boolean> {
  try {
    await db.prepare('SELECT payload_hash FROM opc_feedback_events LIMIT 0').run();
    return true;
  } catch {
    return false;
  }
}

export function buildFeedbackEventStatement(params: {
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

export function buildCohortUpdateStatement(params: {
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

export function buildFeedbackBatchStatements(params: {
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
