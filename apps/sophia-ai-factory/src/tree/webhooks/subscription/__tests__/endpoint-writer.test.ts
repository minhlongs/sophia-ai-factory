import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';
import { createWebhookEndpoint } from '../endpoint-writer';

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

describe('createWebhookEndpoint (endpoint-writer)', () => {
  it('writes both org_id and tenant_id on production schema', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE webhook_endpoints (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        org_id TEXT,
        url TEXT NOT NULL,
        secret TEXT NOT NULL,
        description TEXT DEFAULT '',
        events TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

    const endpoint = await createWebhookEndpoint(makeD1(sqlite), 'org-123', {
      url: 'https://hooks.example.com/events',
      events: ['video.ready'],
      description: 'Primary webhook',
    });

    const row = sqlite
      .prepare('SELECT org_id, tenant_id, url FROM webhook_endpoints WHERE id = ?1')
      .get(endpoint.id) as { org_id: string; tenant_id: string; url: string };

    expect(row.org_id).toBe('org-123');
    expect(row.tenant_id).toBe('org-123');
    expect(row.url).toBe('https://hooks.example.com/events');
  });

  it('falls back gracefully when test schema has only org_id column', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE webhook_endpoints (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        url TEXT NOT NULL,
        secret TEXT NOT NULL,
        description TEXT DEFAULT '',
        events TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

    const endpoint = await createWebhookEndpoint(makeD1(sqlite), 'org-456', {
      url: 'https://hooks.example.com/fallback',
      events: ['video.ready'],
    });

    const row = sqlite
      .prepare('SELECT org_id, url FROM webhook_endpoints WHERE id = ?1')
      .get(endpoint.id) as { org_id: string; url: string };

    expect(row.org_id).toBe('org-456');
    expect(row.url).toBe('https://hooks.example.com/fallback');
  });

  it('rejects private/SSRF URLs and trailing-dot FQDNs with INVALID_WEBHOOK_URL', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const db = makeD1(sqlite);

    const blockedUrls = [
      'http://hooks.example.com/insecure',
      'https://169.254.169.254/latest/meta-data/',
      'https://127.0.0.1/hook',
      'https://[::1]/hook',
      'https://example.com./hook',
      'https://metadata.google.internal/v1',
    ];

    for (const url of blockedUrls) {
      await expect(
        createWebhookEndpoint(db, 'org-123', { url, events: ['video.ready'] }),
      ).rejects.toThrow(/INVALID_WEBHOOK_URL/);
    }
  });

  it('rejects empty orgId with CROSS_TENANT_VIOLATION', async () => {
    const sqlite = new DatabaseSync(':memory:');
    await expect(
      createWebhookEndpoint(makeD1(sqlite), '   ', {
        url: 'https://hooks.example.com/events',
        events: ['video.ready'],
      }),
    ).rejects.toThrow(/CROSS_TENANT_VIOLATION/);
  });
});
