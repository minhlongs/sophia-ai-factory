import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import type { EnterpriseAuditRow } from '@/seed/types/enterprise-audit';
import { computeEnterpriseContentHash } from '../merkle-chain';
import { verifyEnterpriseAuditChain } from '../compliance-exporter';

function makeValidRow(overrides: Partial<EnterpriseAuditRow> & {
  id: string;
  prev_hash: string | null;
  payloadObj?: Record<string, unknown>;
}): EnterpriseAuditRow {
  const timestamp = overrides.timestamp ?? 1700000000;
  const action = overrides.action ?? 'user.login';
  const actorId = overrides.actor_id ?? 'actor_1';
  const payloadObj = overrides.payloadObj ?? { ip: '127.0.0.1' };
  const payload = overrides.payload ?? JSON.stringify(payloadObj);
  const contentHash =
    overrides.content_hash ??
    computeEnterpriseContentHash(overrides.prev_hash, timestamp, action, actorId, payloadObj);

  return {
    id: overrides.id,
    org_id: overrides.org_id ?? 'org_1',
    actor_id: actorId,
    actor_email: overrides.actor_email ?? 'ceo@example.com',
    action,
    resource_type: overrides.resource_type ?? 'session',
    resource_id: overrides.resource_id ?? 'res_1',
    payload,
    prev_hash: overrides.prev_hash,
    content_hash: contentHash,
    timestamp,
    ip_address: overrides.ip_address ?? '127.0.0.1',
    user_agent: overrides.user_agent ?? 'vitest',
    created_at: overrides.created_at ?? 1700000000,
  };
}

function createMockDb(rows: EnterpriseAuditRow[] | null) {
  const all = vi.fn().mockResolvedValue({ results: rows });
  const bind = vi.fn().mockReturnValue({ all });
  const prepare = vi.fn().mockReturnValue({ bind, all });
  return {
    db: { prepare } as unknown as D1Database,
    prepare,
    bind,
    all,
  };
}

describe('verifyEnterpriseAuditChain', () => {
  it('returns valid empty chain when no rows exist (global trail)', async () => {
    const { db, bind, all } = createMockDb([]);
    const result = await verifyEnterpriseAuditChain(db);

    expect(result.valid).toBe(true);
    expect(result.totalEvents).toBe(0);
    expect(result.genesisHash).toBeNull();
    expect(result.latestHash).toBeNull();
    expect(bind).not.toHaveBeenCalled();
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('handles null results gracefully when scoped by orgId', async () => {
    const { db, bind } = createMockDb(null);
    const result = await verifyEnterpriseAuditChain(db, 'org_42');

    expect(result.valid).toBe(true);
    expect(result.totalEvents).toBe(0);
    expect(bind).toHaveBeenCalledWith('org_42');
  });

  it('verifies a valid multi-event hash chain', async () => {
    const row0 = makeValidRow({ id: 'evt_0', prev_hash: null, timestamp: 1700000000 });
    const row1 = makeValidRow({
      id: 'evt_1',
      prev_hash: row0.content_hash,
      timestamp: 1700000060,
      action: 'billing.updated',
    });
    const { db } = createMockDb([row0, row1]);

    const result = await verifyEnterpriseAuditChain(db, 'org_1');

    expect(result.valid).toBe(true);
    expect(result.totalEvents).toBe(2);
    expect(result.genesisHash).toBe(row0.content_hash);
    expect(result.latestHash).toBe(row1.content_hash);
  });

  it('detects non-null prev_hash on genesis event', async () => {
    const row0 = makeValidRow({ id: 'evt_bad_genesis', prev_hash: 'unexpected_hash' });
    const { db } = createMockDb([row0]);

    const result = await verifyEnterpriseAuditChain(db);

    expect(result.valid).toBe(false);
    expect(result.tamperedIndex).toBe(0);
    expect(result.tamperedEventId).toBe('evt_bad_genesis');
    expect(result.reason).toContain('Genesis event at index 0');
  });

  it('detects broken prev_hash link on subsequent event', async () => {
    const row0 = makeValidRow({ id: 'evt_0', prev_hash: null });
    const row1 = makeValidRow({ id: 'evt_1', prev_hash: 'wrong_prev_hash' });
    const { db } = createMockDb([row0, row1]);

    const result = await verifyEnterpriseAuditChain(db);

    expect(result.valid).toBe(false);
    expect(result.tamperedIndex).toBe(1);
    expect(result.tamperedEventId).toBe('evt_1');
    expect(result.reason).toContain('Broken hash link at index 1');
  });

  it('detects corrupted non-JSON payload', async () => {
    const row0 = makeValidRow({ id: 'evt_bad_json', prev_hash: null, payload: '{invalid-json' });
    const { db } = createMockDb([row0]);

    const result = await verifyEnterpriseAuditChain(db);

    expect(result.valid).toBe(false);
    expect(result.tamperedIndex).toBe(0);
    expect(result.tamperedEventId).toBe('evt_bad_json');
    expect(result.reason).toContain('Corrupted payload at index 0');
  });

  it('detects tampered content_hash mismatch', async () => {
    const row0 = makeValidRow({ id: 'evt_tampered', prev_hash: null, content_hash: 'deadbeef' });
    const { db } = createMockDb([row0]);

    const result = await verifyEnterpriseAuditChain(db);

    expect(result.valid).toBe(false);
    expect(result.tamperedIndex).toBe(0);
    expect(result.tamperedEventId).toBe('evt_tampered');
    expect(result.reason).toContain('Tampered content at index 0');
  });
});
