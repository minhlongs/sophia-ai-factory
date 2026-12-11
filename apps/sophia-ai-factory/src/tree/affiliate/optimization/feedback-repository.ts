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
import {
  computeAccountingPayloadHash,
  toPersisted,
  type ArmRow,
  type FeedbackEvent,
  type FeedbackEventResult,
  type PersistedArm,
} from './feedback-repository-types';
import {
  classifyUnappliedOutcome,
  runPreWriteGuards,
  validateFeedbackEventInput,
} from './feedback-repository-guards';
import {
  buildFeedbackBatchStatements,
  detectPayloadHashColumn,
} from './feedback-repository-sql-builders';

export {
  computeAccountingPayloadHash,
  type FeedbackEvent,
  type FeedbackEventResult,
  type PersistedArm,
} from './feedback-repository-types';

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
    const preCheck = await runPreWriteGuards(db, tenantId, event, currentPayloadHash, getPersistedArm);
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

    return await classifyUnappliedOutcome({
      db,
      tenantId,
      event,
      currentPayloadHash,
      claimToken,
      adjChanges,
      getArm: getPersistedArm,
      persistDeferred: persistDeferredFeedbackEvent,
    });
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
