// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NextRequest } from 'next/server';
import type { D1Database } from '@/seed/db/client';

type SqlParam = string | number | bigint | null | Uint8Array;

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getD1: vi.fn(),
  resolveRequestWorkspace: vi.fn(),
  verifyWorkspaceRole: vi.fn(),
  claimPublishApprovalRequest: vi.fn(),
  resolveAndAnnouncePublishApproval: vi.fn(),
  getCanonicalVideoUrl: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: mocks.resolveRequestWorkspace,
  verifyWorkspaceRole: mocks.verifyWorkspaceRole,
}));
vi.mock('@/tree/publishing/approval', () => ({
  claimPublishApprovalRequest: mocks.claimPublishApprovalRequest,
  resolveAndAnnouncePublishApproval: mocks.resolveAndAnnouncePublishApproval,
}));
vi.mock('@/land/video/storage/get-canonical-video-url', () => ({
  getCanonicalVideoUrl: mocks.getCanonicalVideoUrl,
}));

import { POST } from '../route';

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

function makeRequest(body: unknown, headers?: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost/api/publish/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('POST /api/publish/approve security authorization', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        video_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        status TEXT NOT NULL
      );
      CREATE TABLE whatsapp_templates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        whatsapp_approved INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE publish_ledger (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        media_ref TEXT NOT NULL,
        decision TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE videos (
        id TEXT PRIMARY KEY,
        video_url TEXT
      );
    `);
    db = createSqliteD1(sqlite);
    mocks.getD1.mockResolvedValue(db);
    mocks.getCanonicalVideoUrl.mockResolvedValue('https://cdn.example.com/video-1.mp4');
    mocks.claimPublishApprovalRequest.mockResolvedValue({ ok: true });
    mocks.resolveAndAnnouncePublishApproval.mockResolvedValue({
      alreadyResolved: false,
      error: null,
    });
  });

  afterEach(() => {
    sqlite.close();
  });

  it('rejects unauthenticated requests with 401 and zero side effects', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    sqlite.exec(`
      INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
      VALUES ('job-wa-1', 'ws-team-1', 'vid-1', 'ch-1', 'whatsapp', 'pending');
      INSERT INTO whatsapp_templates (user_id, whatsapp_approved)
      VALUES ('user-1', 0);
    `);

    const res = await POST(makeRequest({ jobId: 'job-wa-1' }));

    expect(res.status).toBe(401);
    expect(mocks.resolveRequestWorkspace).not.toHaveBeenCalled();
    expect(mocks.verifyWorkspaceRole).not.toHaveBeenCalled();
    expect(mocks.claimPublishApprovalRequest).not.toHaveBeenCalled();
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
    expect(mocks.getCanonicalVideoUrl).not.toHaveBeenCalled();

    const row = sqlite
      .prepare('SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = ?')
      .get('user-1') as { whatsapp_approved: number };
    expect(row.whatsapp_approved).toBe(0);
  });

  it('rejects non-admin workspace member on whatsapp approval with 403 and zero DB mutations or external calls', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'member-1', email: 'member@example.com' });
    mocks.resolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-team-1',
      isSolo: false,
    });
    mocks.verifyWorkspaceRole.mockResolvedValue(false);

    sqlite.exec(`
      INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
      VALUES ('job-wa-2', 'ws-team-1', 'vid-1', 'ch-1', 'whatsapp', 'pending');
      INSERT INTO whatsapp_templates (user_id, whatsapp_approved)
      VALUES ('member-1', 0);
    `);

    const res = await POST(makeRequest({ jobId: 'job-wa-2' }));

    expect(res.status).toBe(403);
    expect(mocks.verifyWorkspaceRole).toHaveBeenCalledWith('ws-team-1', 'member-1', 'ADMIN', db);
    expect(mocks.claimPublishApprovalRequest).not.toHaveBeenCalled();
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
    expect(mocks.getCanonicalVideoUrl).not.toHaveBeenCalled();

    const row = sqlite
      .prepare('SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = ?')
      .get('member-1') as { whatsapp_approved: number };
    expect(row.whatsapp_approved).toBe(0);
  });

  it('rejects cross-tenant user attempting approval on another workspace with 403 and zero side effects', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'attacker-1', email: 'attacker@example.com' });
    mocks.resolveRequestWorkspace.mockResolvedValue({
      ok: false,
      status: 403,
      code: 'WORKSPACE_FORBIDDEN',
      error: 'Workspace access denied',
    });

    sqlite.exec(`
      INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
      VALUES ('job-victim-wa', 'ws-victim', 'vid-v', 'ch-v', 'whatsapp', 'pending'),
             ('job-victim-yt', 'ws-victim', 'vid-v', 'ch-v', 'youtube', 'pending');
      INSERT INTO whatsapp_templates (user_id, whatsapp_approved)
      VALUES ('attacker-1', 0), ('victim-owner', 0);
    `);

    const waRes = await POST(
      makeRequest({ jobId: 'job-victim-wa' }, { 'x-workspace-id': 'ws-victim' }),
    );
    const ytRes = await POST(
      makeRequest({ jobId: 'job-victim-yt' }, { 'x-workspace-id': 'ws-victim' }),
    );

    expect(waRes.status).toBe(403);
    expect(ytRes.status).toBe(403);
    expect(mocks.verifyWorkspaceRole).not.toHaveBeenCalled();
    expect(mocks.claimPublishApprovalRequest).not.toHaveBeenCalled();
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
    expect(mocks.getCanonicalVideoUrl).not.toHaveBeenCalled();

    const victimRow = sqlite
      .prepare('SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = ?')
      .get('victim-owner') as { whatsapp_approved: number };
    const attackerRow = sqlite
      .prepare('SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = ?')
      .get('attacker-1') as { whatsapp_approved: number };
    expect(victimRow.whatsapp_approved).toBe(0);
    expect(attackerRow.whatsapp_approved).toBe(0);
  });

  it('allows authorized solo owner on both whatsapp and standard publish ledger branches', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'solo-owner', email: 'solo@example.com' });
    mocks.resolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'solo-owner',
      isSolo: true,
    });

    sqlite.exec(`
      INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
      VALUES ('job-solo-wa', 'solo-owner', 'vid-1', 'ch-1', 'whatsapp', 'pending'),
             ('job-solo-yt', 'solo-owner', 'vid-1', 'ch-1', 'youtube', 'pending');
      INSERT INTO whatsapp_templates (user_id, whatsapp_approved)
      VALUES ('solo-owner', 0);
    `);

    const waRes = await POST(makeRequest({ jobId: 'job-solo-wa' }));
    expect(waRes.status).toBe(200);
    const waJson = (await waRes.json()) as { approved: boolean; provider: string };
    expect(waJson).toMatchObject({ approved: true, provider: 'whatsapp' });

    const waRow = sqlite
      .prepare('SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = ?')
      .get('solo-owner') as { whatsapp_approved: number };
    expect(waRow.whatsapp_approved).toBe(1);

    const ytRes = await POST(makeRequest({ jobId: 'job-solo-yt', comment: 'LGTM' }));
    expect(ytRes.status).toBe(200);
    const ytJson = (await ytRes.json()) as { approved: boolean; provider: string };
    expect(ytJson).toMatchObject({ approved: true, provider: 'youtube' });
    expect(mocks.claimPublishApprovalRequest).toHaveBeenCalledTimes(1);
    expect(mocks.resolveAndAnnouncePublishApproval).toHaveBeenCalledTimes(1);
    expect(mocks.verifyWorkspaceRole).not.toHaveBeenCalled();
  });

  it('allows authorized workspace ADMIN on both whatsapp and standard publish ledger branches', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' });
    mocks.resolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-team-2',
      isSolo: false,
    });
    mocks.verifyWorkspaceRole.mockResolvedValue(true);

    sqlite.exec(`
      INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
      VALUES ('job-admin-wa', 'ws-team-2', 'vid-2', 'ch-2', 'whatsapp', 'pending'),
             ('job-admin-yt', 'ws-team-2', 'vid-2', 'ch-2', 'youtube', 'pending');
      INSERT INTO whatsapp_templates (user_id, whatsapp_approved)
      VALUES ('ws-team-2', 0);
    `);

    const waRes = await POST(makeRequest({ jobId: 'job-admin-wa' }));
    expect(waRes.status).toBe(200);
    const waJson = (await waRes.json()) as { approved: boolean; provider: string };
    expect(waJson).toMatchObject({ approved: true, provider: 'whatsapp' });
    expect(mocks.verifyWorkspaceRole).toHaveBeenCalledWith('ws-team-2', 'admin-1', 'ADMIN', db);

    const ytRes = await POST(makeRequest({ jobId: 'job-admin-yt', comment: 'Approved' }));
    expect(ytRes.status).toBe(200);
    const ytJson = (await ytRes.json()) as { approved: boolean; provider: string };
    expect(ytJson).toMatchObject({ approved: true, provider: 'youtube' });
    expect(mocks.verifyWorkspaceRole).toHaveBeenCalledTimes(2);
    expect(mocks.claimPublishApprovalRequest).toHaveBeenCalledTimes(1);
    expect(mocks.resolveAndAnnouncePublishApproval).toHaveBeenCalledTimes(1);
  });
});
