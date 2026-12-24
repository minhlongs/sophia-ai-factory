import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import type { SophiaTaskSubmissionPayload } from '../contract-types';
import { executeD1MekongOperation, MEKONG_D1_BRIDGE_MODE } from '../contract-d1-store';

function makeSubmission(overrides: Partial<SophiaTaskSubmissionPayload> = {}): SophiaTaskSubmissionPayload {
  return {
    contract_version: 'mekong.sophia.execution_contract.v1',
    source_id: 'sophia_app',
    event_id: 'evt_100',
    workspace_id: 'ws_1',
    goal: 'Render Affiliate Video',
    ...overrides,
  };
}

function makeExistingRow(req: SophiaTaskSubmissionPayload) {
  return {
    ticket_id: `tkt_${req.event_id}`,
    workspace_id: req.workspace_id ?? 'default',
    source_id: req.source_id,
    event_id: req.event_id,
    goal_id: `goal_${req.event_id}`,
    thread_id: req.event_id,
    mandate_hash: 'b'.repeat(64),
    truth_status: 'VERIFIED_SUCCESS' as const,
    simulated: 0,
    execution_outcome: 'EXECUTED' as const,
    verification_outcome: 'VERIFIED_SUCCESS' as const,
    delivery_outcome: 'SENT' as const,
    business_outcome: 'NOT_EVALUATED' as const,
    verified_success_claim_permitted: 1,
    cost_budget: 10,
    actual_cost: 0.45,
    cost_status: 'MEASURED',
    retry_budget: 3,
    cancel_reason: null,
    approval_reason: null,
    request_payload_json: JSON.stringify(req),
    artifacts_json: JSON.stringify([{ path: 'video.mp4', sha256: 'a'.repeat(64), size_bytes: 2048 }]),
    verification_evidence_json: JSON.stringify({ passed: true, criteria: [], tasks: [] }),
  };
}

describe('executeD1MekongOperation', () => {
  it('submits a new task (non-simulated and simulated) and deduplicates existing task', async () => {
    const req = makeSubmission();
    const run = vi.fn().mockResolvedValue({ success: true });
    const first = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(makeExistingRow(req));
    const d1 = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first, run })),
      })),
    } as unknown as D1Database;

    const created = await executeD1MekongOperation<Record<string, unknown>>(d1, 'submit_task', { request: req });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.deduplicated).toBe(false);
      expect(created.value.bridge_mode).toBe(MEKONG_D1_BRIDGE_MODE);
    }

    const dedup = await executeD1MekongOperation<Record<string, unknown>>(d1, 'submit_task', { request: req });
    expect(dedup.ok).toBe(true);
    if (dedup.ok) {
      expect(dedup.value.deduplicated).toBe(true);
    }

    const simD1 = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first: vi.fn().mockResolvedValue(null), run })),
      })),
    } as unknown as D1Database;
    const simRes = await executeD1MekongOperation<{ status: { simulated: boolean; truth_status: string } }>(
      simD1,
      'submit_task',
      { request: makeSubmission({ event_id: 'evt_sim', workspace_id: undefined, simulated_run: true }) },
    );
    expect(simRes.ok).toBe(true);
    if (simRes.ok) {
      expect(simRes.value.status.simulated).toBe(true);
      expect(simRes.value.status.truth_status).toBe('SIMULATED');
    }
  });

  it('handles list_durable_reports and NOT_FOUND for unknown tickets', async () => {
    const d1 = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first: vi.fn().mockResolvedValue(null) })),
      })),
    } as unknown as D1Database;

    const reports = await executeD1MekongOperation<{ count: number }>(d1, 'list_durable_reports', {
      ticket_id: 'tkt_1',
    });
    expect(reports.ok).toBe(true);
    if (reports.ok) expect(reports.value.count).toBe(1);

    const missing = await executeD1MekongOperation(d1, 'get_status', { ticket_id: 'tkt_missing' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe('NOT_FOUND');
  });

  it('executes all existing-ticket operations against D1 row', async () => {
    const req = makeSubmission();
    const row = makeExistingRow(req);
    const run = vi.fn().mockResolvedValue({ success: true });
    const d1 = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first: vi.fn().mockResolvedValue(row), run })),
      })),
    } as unknown as D1Database;

    const ticket = await executeD1MekongOperation(d1, 'get_ticket', { ticket_id: row.ticket_id });
    expect(ticket.ok).toBe(true);

    const status = await executeD1MekongOperation(d1, 'get_status', { ticket_id: row.ticket_id });
    expect(status.ok).toBe(true);

    const evidence = await executeD1MekongOperation(d1, 'get_verification_evidence', { ticket_id: row.ticket_id });
    expect(evidence.ok).toBe(true);

    const artifacts = await executeD1MekongOperation(d1, 'get_artifacts', { ticket_id: row.ticket_id });
    expect(artifacts.ok).toBe(true);

    const cancel = await executeD1MekongOperation<{ cancelled: boolean }>(d1, 'request_cancel', {
      ticket_id: row.ticket_id,
      reason: 'user_cancelled',
    });
    expect(cancel.ok).toBe(true);
    if (cancel.ok) expect(cancel.value.cancelled).toBe(true);

    const approval = await executeD1MekongOperation<{ truth_status: string }>(d1, 'report_approval_required', {
      ticket_id: row.ticket_id,
    });
    expect(approval.ok).toBe(true);
    if (approval.ok) expect(approval.value.truth_status).toBe('WAITING_APPROVAL');

    const reconcile = await executeD1MekongOperation(d1, 'resume_reconcile', { ticket_id: row.ticket_id });
    expect(reconcile.ok).toBe(true);

    const cost = await executeD1MekongOperation<{ actual_cost: number }>(d1, 'get_cost_usage', {
      ticket_id: row.ticket_id,
    });
    expect(cost.ok).toBe(true);
    if (cost.ok) expect(cost.value.actual_cost).toBe(0.45);
  });
});
