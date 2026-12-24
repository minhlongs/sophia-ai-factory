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
  hasMinimumRole: vi.fn(),
  inngestSend: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: mocks.resolveRequestWorkspace,
  hasMinimumRole: mocks.hasMinimumRole,
}));
vi.mock('@/seed/inngest/client', () => ({
  inngest: { send: mocks.inngestSend },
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
  return new NextRequest('http://localhost/api/publish/retry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: rawBody ?? JSON.stringify(body),
  });
}

describe('POST /api/publish/retry', () => {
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
        status TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        scheduled_at INTEGER,
        error TEXT,
        claim_token TEXT,
        claimed_at INTEGER,
        started_at INTEGER,
        finished_at INTEGER,
        external_post_id TEXT,
        reconciliation_state TEXT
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
    mocks.hasMinimumRole.mockReturnValue(true);
    mocks.inngestSend.mockResolvedValue({ ids: ['evt-1'] });
  });

  afterEach(() => {
    sqlite.close();
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ jobId: 'j1' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Authentication required' });
  });

  it('returns 503 when database is unavailable', async () => {
    mocks.getD1.mockResolvedValueOnce(null);
    const res = await POST(makeRequest({ jobId: 'j1' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Database unavailable' });
  });

  it('returns workspace/CSRF error when resolveRequestWorkspace fails', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: false,
      code: 'CSRF_ORIGIN_MISMATCH',
      error: 'Invalid origin',
      status: 403,
    });
    const res = await POST(makeRequest({ jobId: 'j1' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      code: 'CSRF_ORIGIN_MISMATCH',
      error: 'Invalid origin',
    });
  });

  it('returns 403 INSUFFICIENT_WORKSPACE_ROLE for non-solo viewer', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: true,
      workspaceId: 'ws-team',
      role: 'VIEWER',
      isSolo: false,
    });
    mocks.hasMinimumRole.mockReturnValueOnce(false);

    const res = await POST(makeRequest({ jobId: 'j1' }));
    expect(res.status).toBe(403);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('INSUFFICIENT_WORKSPACE_ROLE');
  });

  it('returns 400 for invalid JSON body', async () => {
    const res = await POST(makeRequest(null, 'not-json'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid JSON body' });
  });

  it('returns 400 when validation fails', async () => {
    const res = await POST(makeRequest({ jobId: '' }));
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: string; details: string[] };
    expect(data.error).toBe('Validation failed');
    expect(data.details).toContain('jobId is required');
  });

  it('returns 404 when job does not exist or belongs to another workspace', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES ('j-other', 'ws-other', 'v1', 'ch-1', 'youtube', 'failed', 0)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-other' }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Job not found' });
    expect(mocks.inngestSend).not.toHaveBeenCalled();
  });

  it('returns 409 JOB_NOT_FAILED when job status is not failed', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES ('j-live', 'ws-1', 'v1', 'ch-1', 'youtube', 'live', 0)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-live' }));
    expect(res.status).toBe(409);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('JOB_NOT_FAILED');
    expect(mocks.inngestSend).not.toHaveBeenCalled();
  });

  it('returns 422 MAX_RETRIES_EXCEEDED when retry_count >= 4', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES ('j-max', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 4)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-max' }));
    expect(res.status).toBe(422);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('MAX_RETRIES_EXCEEDED');
    expect(mocks.inngestSend).not.toHaveBeenCalled();
  });

  it('returns 409 ACTIVE_JOB_ALREADY_EXISTS when an active duplicate exists', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES
           ('j-fail', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 1),
           ('j-active', 'ws-1', 'v1', 'ch-1', 'youtube', 'uploading', 0)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-fail' }));
    expect(res.status).toBe(409);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('ACTIVE_JOB_ALREADY_EXISTS');
    expect(mocks.inngestSend).not.toHaveBeenCalled();
  });

  it('retries a failed non-whatsapp job, updates D1 state, and emits Inngest event', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, error)
         VALUES ('j-yt', 'ws-1', 'v1', 'ch-yt', 'youtube', 'failed', 1, 'Upload timeout')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-yt' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      jobId: 'j-yt',
      retryCount: 2,
    });

    const updated = sqlite
      .prepare(`SELECT status, retry_count, error FROM publishing_jobs WHERE id = 'j-yt'`)
      .get() as { status: string; retry_count: number; error: string | null };
    expect(updated).toEqual({
      status: 'scheduled',
      retry_count: 2,
      error: null,
    });

    expect(mocks.inngestSend).toHaveBeenCalledWith({
      id: 'publish-manual-retry-j-yt-r2',
      name: 'publish.scheduled',
      data: {
        jobId: 'j-yt',
        tenantId: 'ws-1',
        userId: 'user-1',
      },
    });
  });

  it('retries a failed whatsapp job without emitting an Inngest event', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, error)
         VALUES ('j-wa', 'ws-1', 'v1', 'ch-wa', 'whatsapp', 'failed', 0, 'Template error')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-wa' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      jobId: 'j-wa',
      retryCount: 1,
    });
    expect(mocks.inngestSend).not.toHaveBeenCalled();
  });

  it('returns 500 when DB or inngest throws an Error or non-Error', async () => {
    mocks.getD1.mockResolvedValueOnce({
      prepare: () => {
        throw new Error('DB connection lost');
      },
    } as unknown as D1Database);
    const res1 = await POST(makeRequest({ jobId: 'j1' }));
    expect(res1.status).toBe(500);
    expect(await res1.json()).toEqual({ error: 'DB connection lost' });

    mocks.getD1.mockResolvedValueOnce({
      prepare: () => {
        throw 'non-error-value';
      },
    } as unknown as D1Database);
    const res2 = await POST(makeRequest({ jobId: 'j1' }));
    expect(res2.status).toBe(500);
    expect(await res2.json()).toEqual({ error: 'Retry failed' });
  });

  it('allows only one winner when two concurrent retry requests race on the same failed job', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, error, claim_token, claimed_at)
         VALUES ('j-race', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 1, 'Transient failure', 'old-token-1', 1700000000)`,
      )
      .run();

    const [resA, resB] = await Promise.all([
      POST(makeRequest({ jobId: 'j-race' })),
      POST(makeRequest({ jobId: 'j-race' })),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const loserRes = resA.status === 409 ? resA : resB;
    const loserBody = (await loserRes.json()) as { code: string };
    expect(loserBody.code).toBe('JOB_NOT_FAILED');

    expect(mocks.inngestSend).toHaveBeenCalledTimes(1);
    expect(mocks.inngestSend).toHaveBeenCalledWith({
      id: 'publish-manual-retry-j-race-r2',
      name: 'publish.scheduled',
      data: {
        jobId: 'j-race',
        tenantId: 'ws-1',
        userId: 'user-1',
      },
    });

    const row = sqlite
      .prepare(
        `SELECT status, retry_count, error, claim_token, claimed_at FROM publishing_jobs WHERE id = 'j-race'`,
      )
      .get() as {
      status: string;
      retry_count: number;
      error: string | null;
      claim_token: string | null;
      claimed_at: number | null;
    };
    expect(row).toEqual({
      status: 'scheduled',
      retry_count: 2,
      error: null,
      claim_token: null,
      claimed_at: null,
    });
  });

  it('blocks retry for a reconciliation_required job without mutating DB or dispatching', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, reconciliation_state)
         VALUES ('j-recon', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 1, 'reconciliation_required')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-recon' }));
    expect(res.status).toBe(409);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('RECONCILIATION_REQUIRED');
    expect(mocks.inngestSend).not.toHaveBeenCalled();

    const row = sqlite
      .prepare(`SELECT status, retry_count, reconciliation_state FROM publishing_jobs WHERE id = 'j-recon'`)
      .get() as { status: string; retry_count: number; reconciliation_state: string };
    expect(row).toEqual({
      status: 'failed',
      retry_count: 1,
      reconciliation_state: 'reconciliation_required',
    });
  });

  it('blocks retry for a completed job', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES ('j-completed', 'ws-1', 'v1', 'ch-1', 'youtube', 'completed', 0)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-completed' }));
    expect(res.status).toBe(409);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('JOB_NOT_FAILED');
    expect(mocks.inngestSend).not.toHaveBeenCalled();

    const row = sqlite
      .prepare(`SELECT status, retry_count FROM publishing_jobs WHERE id = 'j-completed'`)
      .get() as { status: string; retry_count: number };
    expect(row).toEqual({ status: 'completed', retry_count: 0 });
  });

  it('blocks retry for an uploading job without resetting status or claim_token', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, claim_token, claimed_at)
         VALUES ('j-uploading', 'ws-1', 'v1', 'ch-1', 'youtube', 'uploading', 0, 'active-token', 1700000123)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-uploading' }));
    expect(res.status).toBe(409);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('JOB_NOT_FAILED');
    expect(mocks.inngestSend).not.toHaveBeenCalled();

    const row = sqlite
      .prepare(`SELECT status, retry_count, claim_token, claimed_at FROM publishing_jobs WHERE id = 'j-uploading'`)
      .get() as { status: string; retry_count: number; claim_token: string; claimed_at: number };
    expect(row).toEqual({
      status: 'uploading',
      retry_count: 0,
      claim_token: 'active-token',
      claimed_at: 1700000123,
    });
  });

  it('clears previous claim_token on retry so old execution ownership cannot finalize the new attempt', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, claim_token, claimed_at)
         VALUES ('j-owned', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 0, 'stale-claim-token', 1700000000)`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-owned' }));
    expect(res.status).toBe(200);

    // Simulate a stale worker attempting to finalize using its old claim_token
    const staleFinalize = sqlite
      .prepare(
        `UPDATE publishing_jobs SET status = 'live' WHERE id = 'j-owned' AND claim_token = 'stale-claim-token'`,
      )
      .run();
    expect(Number(staleFinalize.changes)).toBe(0);

    const row = sqlite
      .prepare(`SELECT status, claim_token, claimed_at FROM publishing_jobs WHERE id = 'j-owned'`)
      .get() as { status: string; claim_token: string | null; claimed_at: number | null };
    expect(row).toEqual({
      status: 'scheduled',
      claim_token: null,
      claimed_at: null,
    });
  });

  it('reverts job back to failed when Inngest dispatch fails after atomic DB transition', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, error)
         VALUES ('j-dispatch-err', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 1, 'Previous error')`,
      )
      .run();

    mocks.inngestSend.mockRejectedValueOnce(new Error('Inngest broker unavailable'));

    const res = await POST(makeRequest({ jobId: 'j-dispatch-err' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Inngest broker unavailable' });

    const row = sqlite
      .prepare(`SELECT status, retry_count, error FROM publishing_jobs WHERE id = 'j-dispatch-err'`)
      .get() as { status: string; retry_count: number; error: string | null };
    expect(row).toEqual({
      status: 'failed',
      retry_count: 1,
      error: 'Inngest broker unavailable',
    });
  });

  it('clears started_at, finished_at, external_post_id, and reconciled_failed on retry', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count, started_at, finished_at, external_post_id, reconciliation_state)
         VALUES ('j-clear', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 1, 1700000001, 1700000009, 'old-ext-id', 'reconciled_failed')`,
      )
      .run();

    const res = await POST(makeRequest({ jobId: 'j-clear' }));
    expect(res.status).toBe(200);

    const row = sqlite
      .prepare(
        `SELECT status, started_at, finished_at, external_post_id, reconciliation_state FROM publishing_jobs WHERE id = 'j-clear'`,
      )
      .get() as {
      status: string;
      started_at: number | null;
      finished_at: number | null;
      external_post_id: string | null;
      reconciliation_state: string | null;
    };
    expect(row).toEqual({
      status: 'scheduled',
      started_at: null,
      finished_at: null,
      external_post_id: null,
      reconciliation_state: null,
    });
  });

  it('returns 200 if inngest.send throws after a worker already claimed the job', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, retry_count)
         VALUES ('j-claimed-midflight', 'ws-1', 'v1', 'ch-1', 'youtube', 'failed', 0)`,
      )
      .run();

    mocks.inngestSend.mockImplementationOnce(async () => {
      sqlite
        .prepare(
          `UPDATE publishing_jobs SET status = 'uploading', claim_token = 'tok-1' WHERE id = 'j-claimed-midflight'`,
        )
        .run();
      throw new Error('Inngest ack timeout');
    });

    const res = await POST(makeRequest({ jobId: 'j-claimed-midflight' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      jobId: 'j-claimed-midflight',
      retryCount: 1,
    });
  });
});
