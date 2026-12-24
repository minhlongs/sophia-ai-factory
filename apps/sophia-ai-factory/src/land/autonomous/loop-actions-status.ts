'use server';

/**
 * Autonomous Operations Cockpit Status Query Action
 * Land Layer - Real-time state, schedule, cycle runs, and DLQ queries
 *
 * @module land/autonomous/loop-actions-status
 */

import { logger } from '@/seed/utils/logger-utility';
import type {
  AutonomousScheduleTaskRow,
  AutonomousDeadLetterRow,
  AutonomousCycleRunRow,
  AutonomousActionResult,
  AutonomousCockpitStatus,
} from '@/seed/types/autonomous-engine';
import { resolveDb, ensureTenantLoopState } from './loop-actions-db';
import { authorizeAutonomousAction } from './loop-actions-auth';

/**
 * Action: Query entire Autonomous Operations Cockpit state.
 */
export async function getAutonomousLoopStatusAction(
  tenantId?: string,
  dbOverride?: unknown,
): Promise<AutonomousActionResult<AutonomousCockpitStatus>> {
  try {
    const auth = await authorizeAutonomousAction(tenantId);
    if (!auth.ok) {
      return { success: false, error: auth.error };
    }
    const verifiedTenantId = auth.tenantId;

    const db = resolveDb(dbOverride);
    const loopState = await ensureTenantLoopState(db, verifiedTenantId);

    const tasksResult = await db
      .prepare(
        `SELECT * FROM autonomous_schedule_tasks
         WHERE tenant_id = ?1
         ORDER BY priority ASC, next_run_at ASC`,
      )
      .bind(verifiedTenantId)
      .all<AutonomousScheduleTaskRow>();

    const runsResult = await db
      .prepare(
        `SELECT * FROM autonomous_cycle_runs
         WHERE tenant_id = ?1
         ORDER BY created_at DESC LIMIT 10`,
      )
      .bind(verifiedTenantId)
      .all<AutonomousCycleRunRow>();

    const dlqResult = await db
      .prepare(
        `SELECT * FROM autonomous_dead_letter_queue
         WHERE tenant_id = ?1 AND status = 'dead'
         ORDER BY created_at DESC LIMIT 10`,
      )
      .bind(verifiedTenantId)
      .all<AutonomousDeadLetterRow>();

    return {
      success: true,
      data: {
        loopState,
        tasks: tasksResult.results ?? [],
        recentRuns: runsResult.results ?? [],
        deadLetterTasks: dlqResult.results ?? [],
      },
    };
  } catch (err) {
    logger.error('[Autonomous Land Action] getAutonomousLoopStatusAction error', {
      tenantId,
      error: String(err),
    });
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
