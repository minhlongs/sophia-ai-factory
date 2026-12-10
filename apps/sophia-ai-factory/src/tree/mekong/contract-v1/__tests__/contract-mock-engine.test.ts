import { describe, it, expect } from 'vitest';
import type { SophiaTaskSubmissionPayload } from '../contract-types';
import {
  getMekongContractCapabilityMatrix,
  buildDeterministicMockTicket,
  executeDeterministicMockOperation,
  MEKONG_REAL_EXECUTION_STATUS,
  MEKONG_D1_EXECUTION_STATUS,
  type MockTicketRecord,
} from '../contract-mock-engine';

function makeSubmission(overrides: Partial<SophiaTaskSubmissionPayload> = {}): SophiaTaskSubmissionPayload {
  return {
    contract_version: 'mekong.sophia.execution_contract.v1',
    source_id: 'sophia_app',
    event_id: 'evt_mock_1',
    workspace_id: 'ws_1',
    goal: 'Test Goal',
    ...overrides,
  };
}

describe('getMekongContractCapabilityMatrix', () => {
  it('returns NOT_VERIFIED by default and VERIFIED_D1_EDGE when d1Enabled is true', () => {
    const defaultMatrix = getMekongContractCapabilityMatrix();
    expect(defaultMatrix.length).toBeGreaterThan(0);
    expect(defaultMatrix.every((r) => r.realRuntimeStatus === MEKONG_REAL_EXECUTION_STATUS)).toBe(true);
    expect(defaultMatrix.every((r) => !r.implementedThroughRealAuthorizedRuntime)).toBe(true);

    const d1Matrix = getMekongContractCapabilityMatrix({ d1Enabled: true });
    expect(d1Matrix.every((r) => r.realRuntimeStatus === MEKONG_D1_EXECUTION_STATUS)).toBe(true);
    expect(d1Matrix.every((r) => r.implementedThroughRealAuthorizedRuntime)).toBe(true);
  });
});

describe('buildDeterministicMockTicket', () => {
  it('populates default and custom fields deterministically', () => {
    const req = makeSubmission({
      thread_id: 'th_1',
      cost_budget: 25,
      retry_budget: 5,
    });
    const ticket = buildDeterministicMockTicket('tkt_evt_mock_1', req, false);
    expect(ticket.ticket_id).toBe('tkt_evt_mock_1');
    expect(ticket.thread_id).toBe('th_1');
    expect(ticket.cost_budget).toBe(25);
    expect(ticket.retry_budget).toBe(5);
    expect(ticket.deduplicated).toBe(false);
  });
});

describe('executeDeterministicMockOperation', () => {
  it('handles submit_task (simulated and live modes), deduplication, and all ticket ops', () => {
    const store = new Map<string, MockTicketRecord>();
    const req = makeSubmission();

    const submitted = executeDeterministicMockOperation<{ deduplicated: boolean; status: { simulated: boolean } }>(
      store,
      'SHADOW',
      'submit_task',
      { request: req },
    );
    expect(submitted.ok).toBe(true);
    if (submitted.ok) {
      expect(submitted.value.deduplicated).toBe(false);
      expect(submitted.value.status.simulated).toBe(true);
    }

    const dedup = executeDeterministicMockOperation<{ deduplicated: boolean }>(
      store,
      'SHADOW',
      'submit_task',
      { request: req },
    );
    expect(dedup.ok).toBe(true);
    if (dedup.ok) expect(dedup.value.deduplicated).toBe(true);

    const liveSubmitted = executeDeterministicMockOperation<{ status: { simulated: boolean } }>(
      store,
      'ENABLED',
      'submit_task',
      { request: makeSubmission({ event_id: 'evt_live' }) },
    );
    expect(liveSubmitted.ok).toBe(true);
    if (liveSubmitted.ok) expect(liveSubmitted.value.status.simulated).toBe(false);

    const ticketId = 'tkt_evt_mock_1';
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'list_durable_reports', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'get_ticket', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'get_status', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'get_verification_evidence', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'get_artifacts', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'request_cancel', { ticket_id: ticketId, reason: 'stop' }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'report_approval_required', { ticket_id: ticketId, reason: 'check' }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'resume_reconcile', { ticket_id: ticketId }).ok).toBe(true);
    expect(executeDeterministicMockOperation(store, 'SHADOW', 'get_cost_usage', { ticket_id: ticketId }).ok).toBe(true);

    const missing = executeDeterministicMockOperation(store, 'SHADOW', 'get_status', { ticket_id: 'unknown' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe('NOT_FOUND');
  });
});
