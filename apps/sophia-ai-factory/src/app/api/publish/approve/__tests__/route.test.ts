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

function makeRequest(body: unknown, rawBody?: string): NextRequest {
  return new NextRequest('http://localhost/api/publish/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: rawBody ?? JSON.stringify(body),
  });
}

describe('POST /api/publish/approve', () => {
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
        user_id TEXT,
        video_url TEXT
      );
    `);
    db = createSqliteD1(sqlite);

    mocks.getCurrentUser.mockResolvedValue({ id: 'user-1', email: 'u1@example.com' });
    mocks.getD1.mockResolvedValue(db);
    mocks.resolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'ws-1',
      role: 'OWNER',
      isSolo: true,
    });
    mocks.verifyWorkspaceRole.mockResolvedValue(true);
    mocks.claimPublishApprovalRequest.mockResolvedValue({ claimed: true });
    mocks.resolveAndAnnouncePublishApproval.mockResolvedValue({ alreadyResolved: false });
  });

  afterEach(() => {
    sqlite.close();
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ jobId: 'job-1' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Authentication required' });
  });

  it('returns 503 when database is unavailable', async () => {
    mocks.getD1.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ jobId: 'job-1' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Database unavailable' });
  });

  it('returns workspace error (e.g. 403 CSRF or forbidden) when resolveRequestWorkspace fails', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: false,
      code: 'CSRF_ORIGIN_MISMATCH',
      error: 'Cross-origin mutation blocked',
      status: 403,
    });
    const res = await POST(makeRequest({ jobId: 'job-1' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      code: 'CSRF_ORIGIN_MISMATCH',
      error: 'Cross-origin mutation blocked',
    });
  });

  it('returns 400 for invalid JSON body', async () => {
    const res = await POST(makeRequest(null, '{not-json'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid JSON body' });
  });

  it('returns 400 when schema validation fails', async () => {
    const res = await POST(makeRequest({ jobId: '' }));
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string; details: string[] };
    expect(data.error).toBe('Invalid request body');
    expect(data.details).toContain('jobId is required');
  });

  it('returns 404 when job does not exist or belongs to another workspace', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-other', 'ws-other', 'vid-1', 'ch-1', 'youtube', 'pending_approval')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'job-other' }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Job not found' });
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
  });

  it('returns 400 for whatsapp job when user has no whatsapp_templates configured', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-wa', 'ws-1', 'vid-1', 'ch-wa', 'whatsapp', 'pending_approval')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'job-wa' }));
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string };
    expect(data.error).toContain('No WhatsApp credentials found');
  });

  it('approves whatsapp job and persists whatsapp_approved = 1 in D1', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-wa', 'ws-1', 'vid-1', 'ch-wa', 'whatsapp', 'pending_approval')`,
      )
      .run();
    sqlite
      .prepare(`INSERT INTO whatsapp_templates (user_id, whatsapp_approved) VALUES ('ws-1', 0)`)
      .run();

    const res = await POST(makeRequest({ jobId: 'job-wa' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      approved: true,
      jobId: 'job-wa',
      provider: 'whatsapp',
    });

    const row = sqlite
      .prepare(`SELECT whatsapp_approved FROM whatsapp_templates WHERE user_id = 'ws-1'`)
      .get() as { whatsapp_approved: number };
    expect(row.whatsapp_approved).toBe(1);
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
  });

  it('returns 403 in non-solo workspace when user lacks ADMIN role', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: true,
      workspaceId: 'ws-team',
      role: 'OPERATOR',
      isSolo: false,
    });
    mocks.verifyWorkspaceRole.mockResolvedValueOnce(false);

    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-yt', 'ws-team', 'vid-1', 'ch-yt', 'youtube', 'pending_approval')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'job-yt' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: 'Only workspace owner or admin can resolve publish approvals',
    });
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
  });

  it('returns 400 TIKTOK_COMPLIANCE_REQUIRED when TikTok job lacks privacyLevel or musicUsageConfirmed', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-tt', 'ws-1', 'vid-1', 'ch-tt', 'tiktok', 'pending_approval')`,
      )
      .run();

    const res = await POST(
      makeRequest({
        jobId: 'job-tt',
        compliance: { privacyLevel: 'PUBLIC_TO_EVERYONE', musicUsageConfirmed: false },
      }),
    );
    expect(res.status).toBe(400);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('TIKTOK_COMPLIANCE_REQUIRED');
    expect(mocks.resolveAndAnnouncePublishApproval).not.toHaveBeenCalled();
  });

  it('approves TikTok job with valid compliance and uses existing pending publish_ledger media_ref', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-tt', 'ws-1', 'vid-1', 'ch-tt', 'tiktok', 'pending_approval')`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO videos (id, user_id, video_url)
         VALUES ('vid-1', 'ws-1', 'https://cdn.example.com/v1.mp4')`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO publish_ledger (id, tenant_id, channel_id, platform, media_ref, decision, created_at)
         VALUES ('led-1', 'ws-1', 'ch-tt', 'tiktok', 'https://cdn.example.com/v1.mp4', 'pending', 1000)`,
      )
      .run();

    const compliance = {
      privacyLevel: 'PUBLIC_TO_EVERYONE' as const,
      musicUsageConfirmed: true,
      containsSyntheticMedia: true,
    };
    const res = await POST(
      makeRequest({
        jobId: 'job-tt',
        comment: 'Looks good',
        compliance,
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      approved: true,
      jobId: 'job-tt',
      provider: 'tiktok',
      alreadyResolved: false,
    });
    expect(mocks.claimPublishApprovalRequest).not.toHaveBeenCalled();
    expect(mocks.resolveAndAnnouncePublishApproval).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'ws-1',
        channelId: 'ch-tt',
        platform: 'tiktok',
        mediaRef: 'https://cdn.example.com/v1.mp4',
        decision: 'approved',
        reviewerId: 'user-1',
        comment: 'Looks good',
        compliance,
      }),
    );
  });

  it('claims approval request using video_url when no pending ledger exists', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: true,
      workspaceId: 'ws-team',
      role: 'ADMIN',
      isSolo: false,
    });
    mocks.verifyWorkspaceRole.mockResolvedValueOnce(true);

    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-yt', 'ws-team', 'vid-1', 'ch-yt', 'youtube', 'pending_approval')`,
      )
      .run();
    sqlite
      .prepare(`INSERT INTO videos (id, user_id, video_url) VALUES ('vid-1', 'ws-team', 'https://cdn.example.com/yt.mp4')`)
      .run();

    const res = await POST(makeRequest({ jobId: 'job-yt' }));
    expect(res.status).toBe(200);
    expect(mocks.claimPublishApprovalRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'ws-team',
        channelId: 'ch-yt',
        platform: 'youtube',
        mediaRef: 'https://cdn.example.com/yt.mp4',
        requesterId: 'user-1',
      }),
      db,
    );
  });

  it('falls back to video_id as mediaRef when video_url is null', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-yt2', 'ws-1', 'vid-missing', 'ch-yt', 'youtube', 'pending_approval')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'job-yt2' }));
    expect(res.status).toBe(200);
    expect(mocks.claimPublishApprovalRequest).toHaveBeenCalledWith(
      expect.objectContaining({ mediaRef: 'vid-missing' }),
      db,
    );
  });

  it('returns 500 when resolveAndAnnouncePublishApproval returns an error', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status)
         VALUES ('job-yt', 'ws-1', 'vid-1', 'ch-yt', 'youtube', 'pending_approval')`,
      )
      .run();
    mocks.resolveAndAnnouncePublishApproval.mockResolvedValueOnce({
      error: 'Ledger write failed',
    });

    const res = await POST(makeRequest({ jobId: 'job-yt' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Ledger write failed' });
  });

  it('returns 500 when an unexpected DB error is thrown', async () => {
    const brokenDb = {
      prepare: () => {
        throw new Error('D1 query timeout');
      },
    } as unknown as D1Database;
    mocks.getD1.mockResolvedValueOnce(brokenDb);

    const res = await POST(makeRequest({ jobId: 'job-1' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'D1 query timeout' });
  });

  it('returns fallback 500 message when non-Error is thrown', async () => {
    const brokenDb = {
      prepare: () => {
        throw 'raw-string-error';
      },
    } as unknown as D1Database;
    mocks.getD1.mockResolvedValueOnce(brokenDb);

    const res = await POST(makeRequest({ jobId: 'job-1' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Approval failed' });
  });
});
