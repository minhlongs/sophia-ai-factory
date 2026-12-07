/** @vitest-environment node */
/**
 * Integration & Security Test Suite: Autonomous Land Server Actions
 *
 * Exercises all 7 Server Actions against an authentic in-memory D1 test fixture
 * initialized with migration 0437_autonomous_loop_and_heartbeat_scheduler.sql,
 * plus auth, admin RBAC, wildcard rejection, and cross-tenant isolation guards.
 *
 * Layer: land/autonomous/__tests__
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite-d1';

const authMocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  resolveOrgId: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: authMocks.getCurrentUser,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: authMocks.isUserAdminWithRole,
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: authMocks.resolveOrgId,
}));

import {
  getAutonomousLoopStatusAction,
  startAutonomousLoopAction,
  pauseAutonomousLoopAction,
  resumeAutonomousLoopAction,
  emergencyHaltAutonomousLoopAction,
  resetAutonomousCircuitBreakerAction,
  resetCircuitBreakerAction,
  triggerAutonomousCycleAction,
  replayDeadLetterTaskAction,
} from '../index';

const TEST_TENANT = 'org_test_autonomous';

describe('Autonomous Land Server Actions (D1 Integration & Security)', () => {
  let db: NodeSqliteD1Database;

  beforeEach(async () => {
    vi.clearAllMocks();

    authMocks.getCurrentUser.mockResolvedValue({
      id: 'admin-user-1',
      email: 'admin@sophia.test',
      role: 'admin',
    });
    authMocks.isUserAdminWithRole.mockResolvedValue({
      isAdmin: true,
      dbRole: 'admin',
    });
    authMocks.resolveOrgId.mockResolvedValue(TEST_TENANT);

    // 1. Initialize authentic in-memory SQLite D1 database
    db = new NodeSqliteD1Database(':memory:');

    // 2. Load and execute authentic 0437 migration
    const migrationPath = path.resolve(
      __dirname,
      '../../../../migrations/0437_autonomous_loop_and_heartbeat_scheduler.sql',
    );
    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    db.exec(migrationSql);

    // Reassign seeded tasks from 'default' to TEST_TENANT for strict tenant-scoped tests
    await db
      .prepare(`UPDATE autonomous_schedule_tasks SET tenant_id = ?1 WHERE tenant_id = 'default'`)
      .bind(TEST_TENANT)
      .run();

    // 3. Bind to global CF/D1 contexts
    (globalThis as Record<string, unknown>).__env__ = { DB: db };
    (globalThis as Record<string, unknown>).__D1_DB = db;
  });

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).__env__;
    delete (globalThis as Record<string, unknown>).__D1_DB;
  });

  it('1. retrieves initial autonomous cockpit status scoped strictly to verified tenant', async () => {
    const res = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(res.success).toBe(true);
    expect(res.data).toBeDefined();

    const data = res.data!;
    expect(data.loopState.tenant_id).toBe(TEST_TENANT);
    expect(data.loopState.state).toBe('IDLE');
    expect(data.loopState.consciousness_score).toBe(100);
    expect(data.tasks.length).toBeGreaterThanOrEqual(3);

    const skills = data.tasks.map((t) => t.skill_name);
    expect(skills).toContain('affiliate-scout');
    expect(skills).toContain('content-producer');
    expect(skills).toContain('auto-publisher');
  });

  it('2. starts autonomous loop transitioning IDLE -> RUNNING', async () => {
    const res = await startAutonomousLoopAction(TEST_TENANT, db);
    expect(res.success).toBe(true);
    expect(res.data?.nextState).toBe('RUNNING');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.loopState.state).toBe('RUNNING');
    expect(statusRes.data?.loopState.version).toBe(2);
  });

  it('3. pauses autonomous loop from RUNNING to PAUSED', async () => {
    await startAutonomousLoopAction(TEST_TENANT, db);

    const pauseRes = await pauseAutonomousLoopAction('Routine maintenance', TEST_TENANT, db);
    expect(pauseRes.success).toBe(true);
    expect(pauseRes.data?.nextState).toBe('PAUSED');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.loopState.state).toBe('PAUSED');
  });

  it('4. resumes autonomous loop from PAUSED to IDLE', async () => {
    await pauseAutonomousLoopAction('Maintenance', TEST_TENANT, db);

    const resumeRes = await resumeAutonomousLoopAction(TEST_TENANT, db);
    expect(resumeRes.success).toBe(true);
    expect(resumeRes.data?.nextState).toBe('IDLE');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.loopState.state).toBe('IDLE');
  });

  it('5. triggers emergency halt from any state into PAUSED', async () => {
    const haltRes = await emergencyHaltAutonomousLoopAction(
      'Emergency budget threshold',
      TEST_TENANT,
      db,
    );
    expect(haltRes.success).toBe(true);
    expect(haltRes.data?.nextState).toBe('PAUSED');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.loopState.state).toBe('PAUSED');
    expect(statusRes.data?.loopState.last_error).toBe('Emergency budget threshold');
  });

  it('6. resets circuit breaker from CIRCUIT_BROKEN to IDLE via resetAutonomousCircuitBreakerAction', async () => {
    await getAutonomousLoopStatusAction(TEST_TENANT, db);
    await db
      .prepare(
        `UPDATE autonomous_loop_state
         SET state = 'CIRCUIT_BROKEN', consecutive_failures = 5, last_error = 'Too many failures'
         WHERE tenant_id = ?1`,
      )
      .bind(TEST_TENANT)
      .run();

    expect(resetCircuitBreakerAction).toBe(resetAutonomousCircuitBreakerAction);

    const resetRes = await resetAutonomousCircuitBreakerAction(TEST_TENANT, db);
    expect(resetRes.success).toBe(true);
    expect(resetRes.data?.nextState).toBe('IDLE');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.loopState.state).toBe('IDLE');
    expect(statusRes.data?.loopState.consecutive_failures).toBe(0);
    expect(statusRes.data?.loopState.last_error).toBeNull();
  });

  it('7. triggers autonomous cycle and executes due swarm capabilities', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    await db
      .prepare(
        `UPDATE autonomous_schedule_tasks
         SET next_run_at = ?1
         WHERE tenant_id = ?2`,
      )
      .bind(nowSec - 10, TEST_TENANT)
      .run();

    const cycleRes = await triggerAutonomousCycleAction({
      force: true,
      tenantId: TEST_TENANT,
      availableMcu: 1000,
      maxTokensPerCycle: 20000,
      dbOverride: db,
    });

    expect(cycleRes.success).toBe(true);
    const telemetry = cycleRes.data!;
    expect(telemetry.tasksAttempted).toBe(3);
    expect(telemetry.tasksSucceeded).toBe(3);
    expect(telemetry.tasksFailed).toBe(0);
    expect(telemetry.mcuConsumed).toBe(80);
    expect(telemetry.tokensConsumed).toBe(13000);
    expect(telemetry.stateAfter).toBe('IDLE');

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.recentRuns.length).toBe(1);
    expect(statusRes.data?.recentRuns[0].tasks_succeeded).toBe(3);
    expect(statusRes.data?.recentRuns[0].mcu_consumed).toBe(80);
  });

  it('8. handles task failure, creates DLQ entry, and replays dead-letter task', async () => {
    const nowSec = Math.floor(Date.now() / 1000);

    await db
      .prepare(
        `INSERT INTO autonomous_schedule_tasks (
          id, tenant_id, skill_name, schedule_type, interval_seconds,
          priority, enabled, next_run_at, created_at, updated_at
        ) VALUES ('task_invalid_cap', ?1, 'non-existent-cap', 'interval', 3600, 1, 1, ?2, ?3, ?4)`,
      )
      .bind(TEST_TENANT, nowSec - 10, nowSec, nowSec)
      .run();

    const cycleRes = await triggerAutonomousCycleAction({
      force: true,
      tenantId: TEST_TENANT,
      availableMcu: 1000,
      maxTokensPerCycle: 20000,
      dbOverride: db,
    });

    expect(cycleRes.success).toBe(true);
    expect(cycleRes.data?.tasksFailed).toBeGreaterThanOrEqual(1);

    const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
    expect(statusRes.data?.deadLetterTasks.length).toBeGreaterThanOrEqual(1);

    const dlqItem = statusRes.data!.deadLetterTasks[0];
    expect(dlqItem.status).toBe('dead');

    const replayRes = await replayDeadLetterTaskAction(dlqItem.id, TEST_TENANT, db);
    expect(replayRes.success).toBe(true);
    expect(replayRes.data?.replayed).toBe(true);

    const updatedDlq = await db
      .prepare(`SELECT * FROM autonomous_dead_letter_queue WHERE id = ?1`)
      .bind(dlqItem.id)
      .first<{ status: string }>();
    expect(updatedDlq?.status).toBe('resolved');
  });

  describe('Security & Tenant Isolation Guards', () => {
    it('rejects unauthenticated callers across all actions before DB access', async () => {
      authMocks.getCurrentUser.mockResolvedValue(null);
      const prepareSpy = vi.spyOn(db, 'prepare');

      const results = await Promise.all([
        getAutonomousLoopStatusAction(TEST_TENANT, db),
        startAutonomousLoopAction(TEST_TENANT, db),
        pauseAutonomousLoopAction('reason', TEST_TENANT, db),
        resumeAutonomousLoopAction(TEST_TENANT, db),
        emergencyHaltAutonomousLoopAction('reason', TEST_TENANT, db),
        resetAutonomousCircuitBreakerAction(TEST_TENANT, db),
        triggerAutonomousCycleAction({ tenantId: TEST_TENANT, dbOverride: db }),
        replayDeadLetterTaskAction('dlq_1', TEST_TENANT, db),
      ]);

      for (const res of results) {
        expect(res.success).toBe(false);
        expect(res.error).toContain('Unauthorized');
      }
      expect(prepareSpy).not.toHaveBeenCalled();
    });

    it('rejects non-admin callers across all actions before DB access', async () => {
      authMocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
      const prepareSpy = vi.spyOn(db, 'prepare');

      const results = await Promise.all([
        getAutonomousLoopStatusAction(TEST_TENANT, db),
        startAutonomousLoopAction(TEST_TENANT, db),
        triggerAutonomousCycleAction({ tenantId: TEST_TENANT, dbOverride: db }),
        replayDeadLetterTaskAction('dlq_1', TEST_TENANT, db),
      ]);

      for (const res of results) {
        expect(res.success).toBe(false);
        expect(res.error).toContain('Forbidden');
      }
      expect(prepareSpy).not.toHaveBeenCalled();
    });

    it('rejects cross-tenant and wildcard/fallback tenantId inputs before DB access', async () => {
      const prepareSpy = vi.spyOn(db, 'prepare');
      const invalidInputs = ['org_other_tenant', 'default', 'sophia-global', 'all', '*', '%', ''];

      for (const badTenant of invalidInputs) {
        const res = await getAutonomousLoopStatusAction(badTenant, db);
        expect(res.success).toBe(false);
        expect(res.error).toContain('Forbidden');
      }
      expect(prepareSpy).not.toHaveBeenCalled();
    });

    it('rejects callers whose resolved org is missing or invalid', async () => {
      authMocks.resolveOrgId.mockResolvedValue(null);
      const prepareSpy = vi.spyOn(db, 'prepare');

      const res = await startAutonomousLoopAction(undefined, db);
      expect(res.success).toBe(false);
      expect(res.error).toContain('Forbidden');
      expect(prepareSpy).not.toHaveBeenCalled();
    });

    it('does not leak default or other-tenant rows in status query', async () => {
      const nowSec = Math.floor(Date.now() / 1000);
      await db
        .prepare(
          `INSERT INTO autonomous_schedule_tasks (
            id, tenant_id, skill_name, schedule_type, interval_seconds,
            priority, enabled, next_run_at, created_at, updated_at
          ) VALUES ('task_default_leak', 'default', 'secret-default-skill', 'interval', 3600, 1, 1, ?1, ?2, ?3)`,
        )
        .bind(nowSec, nowSec, nowSec)
        .run();

      await db
        .prepare(
          `INSERT INTO autonomous_dead_letter_queue (
            id, tenant_id, task_id, skill_name, error_message, status, first_failed_at, last_failed_at, created_at
          ) VALUES ('dlq_other_tenant', 'org_other', 'task_other', 'other-skill', 'err', 'dead', ?1, ?1, ?1)`,
        )
        .bind(nowSec)
        .run();

      const statusRes = await getAutonomousLoopStatusAction(TEST_TENANT, db);
      expect(statusRes.success).toBe(true);
      expect(statusRes.data?.tasks.some((t) => t.tenant_id === 'default')).toBe(false);
      expect(statusRes.data?.deadLetterTasks.some((d) => d.tenant_id === 'org_other')).toBe(false);

      // Cross-tenant DLQ replay fails closed
      const replayRes = await replayDeadLetterTaskAction('dlq_other_tenant', TEST_TENANT, db);
      expect(replayRes.success).toBe(false);
      expect(replayRes.error).toContain('DLQ task not found');
    });
  });
});
