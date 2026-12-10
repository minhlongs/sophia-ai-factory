import { createRequire } from 'node:module';
import { describe, it, expect, beforeEach } from 'vitest';
import { createWebhookEndpoint } from '@/tree/webhooks/subscription/endpoint-writer';
import {
  listByTenant,
  getById,
  update,
  remove,
  create,
  getActiveEndpointsForEvent,
} from '../registry-endpoints';
import { recordAttempt, listAttempts } from '../registry-attempts';

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      get(...params: unknown[]): unknown;
      all(...params: unknown[]): unknown[];
      run(...params: unknown[]): { lastInsertRowid: bigint; changes: number };
    };
  };
};

function makeD1(sqlite: InstanceType<typeof DatabaseSync>): D1Database {
  return {
    prepare(sql: string) {
      const stmt = sqlite.prepare(sql);
      return {
        bind: (...params: unknown[]) => {
          const sanitized = params.map((p) => (p === undefined ? null : p));
          return {
            first: async <T = Record<string, unknown>>() =>
              (stmt.get(...sanitized) as T | undefined) ?? null,
            run: async () => {
              const r = stmt.run(...sanitized);
              return { success: true, meta: { changes: Number(r.changes ?? 0), duration: 0 } };
            },
            all: async <T = Record<string, unknown>>() => ({
              results: stmt.all(...sanitized) as T[],
              meta: { changes: 0, duration: 0 },
            }),
          };
        },
      };
    },
  } as unknown as D1Database;
}

const PRODUCTION_SCHEMA_SQL = `
CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE webhook_endpoints (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  org_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active',
  description TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_success_at TEXT,
  last_failure_at TEXT,
  failure_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE webhook_attempts (
  id TEXT PRIMARY KEY,
  endpoint_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  event TEXT NOT NULL,
  payload TEXT NOT NULL,
  attempt_num INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  http_status INTEGER,
  response_body TEXT,
  error_message TEXT,
  next_retry_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT
);
`;

describe('webhook registry org_id/tenant_id unification & listAttempts tenant isolation', () => {
  let sqlite: InstanceType<typeof DatabaseSync>;
  let db: D1Database;

  beforeEach(() => {
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec('PRAGMA foreign_keys = ON;');
    sqlite.exec(PRODUCTION_SCHEMA_SQL);
    sqlite.exec(`INSERT INTO organizations (id, name) VALUES ('org-a', 'Org A'), ('org-b', 'Org B');`);
    db = makeD1(sqlite);
  });

  it('unifies endpoints created via endpoint-writer (org_id) with registry-endpoints (tenant_id)', async () => {
    const created = await createWebhookEndpoint(db, 'org-a', {
      url: 'https://hooks.example.com/org-a',
      events: ['video.ready'],
      description: 'Org A hook',
    });

    // Both org_id and tenant_id must be populated in D1
    const rawRow = sqlite
      .prepare('SELECT org_id, tenant_id FROM webhook_endpoints WHERE id = ?1')
      .get(created.id) as { org_id: string; tenant_id: string };
    expect(rawRow.org_id).toBe('org-a');
    expect(rawRow.tenant_id).toBe('org-a');

    // Addressable by Tenant A through registry-endpoints
    const listedA = await listByTenant(db, 'org-a');
    expect(listedA).toHaveLength(1);
    expect(listedA[0].id).toBe(created.id);

    const fetchedA = await getById(db, created.id, 'org-a');
    expect(fetchedA?.id).toBe(created.id);

    const activeForEventA = await getActiveEndpointsForEvent(db, 'org-a', 'video.ready');
    expect(activeForEventA).toHaveLength(1);
    expect(activeForEventA[0].id).toBe(created.id);

    // Invisible & unmodifiable by Tenant B
    expect(await listByTenant(db, 'org-b')).toHaveLength(0);
    expect(await getById(db, created.id, 'org-b')).toBeNull();
    expect(await update(db, created.id, 'org-b', { active: false })).toBeNull();
    expect(await remove(db, created.id, 'org-b')).toBe(false);

    // Updatable & removable by Tenant A
    const updatedA = await update(db, created.id, 'org-a', { active: false, description: 'Paused' });
    expect(updatedA?.active).toBe(false);
    expect(updatedA?.description).toBe('Paused');
    expect(await remove(db, created.id, 'org-a')).toBe(true);
    expect(await getById(db, created.id, 'org-a')).toBeNull();
  });

  it('rejects private/SSRF URLs in registry create()', async () => {
    await expect(
      create(db, {
        tenantId: 'org-a',
        url: 'https://169.254.169.254/latest/meta-data/',
        events: ['video.ready'],
      }),
    ).rejects.toThrow(/HTTPS and target a public host/i);
  });

  it('strictly isolates listAttempts by tenant_id in SQL (Tenant A vs Tenant B)', async () => {
    await recordAttempt(db, {
      id: 'att-a-1',
      endpointId: 'ep-shared',
      tenantId: 'tenant-a',
      event: 'video.ready',
      payload: '{"ok":true}',
      attemptNum: 1,
      status: 'success',
      httpStatus: 200,
    });
    await recordAttempt(db, {
      id: 'att-b-1',
      endpointId: 'ep-shared',
      tenantId: 'tenant-b',
      event: 'video.ready',
      payload: '{"secret":"tenant-b"}',
      attemptNum: 1,
      status: 'success',
      httpStatus: 200,
    });

    const tenantAAttempts = await listAttempts(db, 'ep-shared', 'tenant-a', 10);
    expect(tenantAAttempts).toHaveLength(1);
    expect(tenantAAttempts[0].id).toBe('att-a-1');
    expect(tenantAAttempts[0].tenantId).toBe('tenant-a');

    const tenantBAttempts = await listAttempts(db, 'ep-shared', 'tenant-b', 10);
    expect(tenantBAttempts).toHaveLength(1);
    expect(tenantBAttempts[0].id).toBe('att-b-1');
    expect(tenantBAttempts[0].tenantId).toBe('tenant-b');

    // Tenant C gets zero results
    const tenantCAttempts = await listAttempts(db, 'ep-shared', 'tenant-c', 10);
    expect(tenantCAttempts).toHaveLength(0);

    // Empty tenantId fails closed
    expect(await listAttempts(db, 'ep-shared', '   ', 10)).toHaveLength(0);
  });

  it('binds exact parameter order (endpointId, tenantId, limit) in listAttempts SQL', async () => {
    let capturedSql = '';
    let capturedBinds: unknown[] = [];
    const spyDb = {
      prepare(sql: string) {
        capturedSql = sql;
        return {
          bind(...args: unknown[]) {
            capturedBinds = args;
            return {
              all: async () => ({ results: [] }),
            };
          },
        };
      },
    } as unknown as D1Database;

    await listAttempts(spyDb, 'ep-123', 'tenant-xyz', 25);

    expect(capturedSql).toMatch(/WHERE\s+endpoint_id\s*=\s*\?1\s+AND\s+tenant_id\s*=\s*\?2/i);
    expect(capturedSql).toMatch(/LIMIT\s+\?3/i);
    expect(capturedBinds).toEqual(['ep-123', 'tenant-xyz', 25]);

    // Clamps out-of-range limits (e.g. -1 -> 1, 999 -> 200)
    await listAttempts(spyDb, 'ep-123', 'tenant-xyz', -1);
    expect(capturedBinds).toEqual(['ep-123', 'tenant-xyz', 1]);
    await listAttempts(spyDb, 'ep-123', 'tenant-xyz', 999);
    expect(capturedBinds).toEqual(['ep-123', 'tenant-xyz', 200]);
  });

  it('respects status=disabled and syncs active/status columns across mutations', async () => {
    const created = await createWebhookEndpoint(db, 'org-a', {
      url: 'https://hooks.example.com/status-sync',
      events: ['video.ready'],
    });

    // Simulate enterprise endpoint-mutator setting status='disabled' while active stays 1
    sqlite.prepare(`UPDATE webhook_endpoints SET status = 'disabled' WHERE id = ?1`).run(created.id);

    const fetched = await getById(db, created.id, 'org-a');
    expect(fetched?.active).toBe(false);
    expect(await getActiveEndpointsForEvent(db, 'org-a', 'video.ready')).toHaveLength(0);

    // Re-enabling via registry update syncs both active=1 and status='active'
    const reenabled = await update(db, created.id, 'org-a', { active: true });
    expect(reenabled?.active).toBe(true);
    const rawRow = sqlite
      .prepare('SELECT active, status FROM webhook_endpoints WHERE id = ?1')
      .get(created.id) as { active: number; status: string };
    expect(rawRow).toEqual({ active: 1, status: 'active' });
  });

  it('fails closed on empty/whitespace tenantId across registry methods', async () => {
    expect(await listByTenant(db, '   ')).toEqual([]);
    expect(await getById(db, 'any-id', '   ')).toBeNull();
    expect(await update(db, 'any-id', '   ', { active: false })).toBeNull();
    expect(await remove(db, 'any-id', '   ')).toBe(false);
    expect(await getActiveEndpointsForEvent(db, '   ', 'video.ready')).toEqual([]);
    await expect(
      create(db, { tenantId: '   ', url: 'https://hooks.example.com/x', events: ['video.ready'] }),
    ).rejects.toThrow(/CROSS_TENANT_VIOLATION/);
  });
});
