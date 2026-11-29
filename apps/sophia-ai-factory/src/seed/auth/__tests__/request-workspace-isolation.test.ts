// @vitest-environment node
/**
 * Real SQLite Regression Tests for Canonical Request Workspace Isolation
 *
 * Covers explicit header selection (x-org-id), active_org_id cookie,
 * single-org membership, multi-org mutation ambiguity (409),
 * cross-workspace denial (403), and solo user fallback (isSolo: true).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database } from '@/seed/db/client';
import { resolveRequestWorkspace } from '@/seed/auth/workspace/request-workspace';

type SqlParam = string | number | bigint | null | Uint8Array;

function createSqliteD1(sqlite: DatabaseSync): D1Database {
  return {
    prepare(query: string) {
      let boundParams: SqlParam[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          boundParams = values as SqlParam[];
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          const row = sqlite.prepare(query).get(...boundParams) as T | undefined;
          return row ?? null;
        },
        async all<T = Record<string, unknown>>(): Promise<{
          results: T[];
          success: boolean;
          meta: Record<string, unknown>;
        }> {
          const results = sqlite.prepare(query).all(...boundParams) as T[];
          return { results, success: true, meta: {} };
        },
        async run() {
          const res = sqlite.prepare(query).run(...boundParams);
          return {
            success: true,
            meta: { changes: Number(res.changes) },
          };
        },
        async raw() {
          return [];
        },
      };
      return stmt;
    },
    dump: async () => new ArrayBuffer(0),
    batch: async () => [],
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
  } as unknown as D1Database;
}

function makeCookies(values: Record<string, string>) {
  return {
    get(name: string) {
      return name in values ? { value: values[name] } : undefined;
    },
  };
}

describe('resolveRequestWorkspace (real SQLite)', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
    db = createSqliteD1(sqlite);
  });

  afterEach(() => {
    sqlite.close();
  });

  it('resolves explicit x-org-id header when user is a member', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-alpha', 'user-1', 'admin', 1000);
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-beta', 'user-1', 'member', 2000);

    const headers = new Headers({ 'x-org-id': 'org-beta' });
    const result = await resolveRequestWorkspace({
      userId: 'user-1',
      headers,
      db,
    });

    expect(result).toEqual({
      ok: true,
      workspaceId: 'org-beta',
      role: 'member',
      isSolo: false,
    });
  });

  it('denies cross-workspace access with 403 WORKSPACE_FORBIDDEN when user is not a member of requested x-org-id', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-alpha', 'user-1', 'owner', 1000);

    const headers = new Headers({ 'x-org-id': 'org-secret' });
    const result = await resolveRequestWorkspace({
      userId: 'user-1',
      headers,
      db,
    });

    expect(result).toEqual({
      ok: false,
      status: 403,
      code: 'WORKSPACE_FORBIDDEN',
      error: 'Access denied to requested workspace',
    });
  });

  it('resolves active_org_id cookie when user is a member', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-alpha', 'user-1', 'owner', 1000);
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-beta', 'user-1', 'editor', 2000);

    const result = await resolveRequestWorkspace({
      userId: 'user-1',
      cookies: makeCookies({ active_org_id: 'org-beta' }),
      db,
    });

    expect(result).toEqual({
      ok: true,
      workspaceId: 'org-beta',
      role: 'editor',
      isSolo: false,
    });
  });

  it('resolves single org membership without header or cookie', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-only', 'user-1', 'owner', 1000);

    const result = await resolveRequestWorkspace({
      userId: 'user-1',
      isMutation: true,
      db,
    });

    expect(result).toEqual({
      ok: true,
      workspaceId: 'org-only',
      role: 'owner',
      isSolo: false,
    });
  });

  it('rejects multi-org mutation with 409 WORKSPACE_CONTEXT_AMBIGUOUS when no explicit selector is provided', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-first', 'user-1', 'owner', 1000);
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('org-second', 'user-1', 'admin', 2000);

    const result = await resolveRequestWorkspace({
      userId: 'user-1',
      isMutation: true,
      db,
    });

    expect(result).toEqual({
      ok: false,
      status: 409,
      code: 'WORKSPACE_CONTEXT_AMBIGUOUS',
      error: 'Multiple workspaces found; specify active workspace',
    });
  });

  it('falls back to solo user workspace (isSolo: true) when user has zero org memberships', async () => {
    const result = await resolveRequestWorkspace({
      userId: 'solo-user-42',
      isMutation: true,
      db,
    });

    expect(result).toEqual({
      ok: true,
      workspaceId: 'solo-user-42',
      role: 'owner',
      isSolo: true,
    });
  });
});
