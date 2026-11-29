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
  verifyWorkspaceAccess: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: mocks.resolveRequestWorkspace,
  verifyWorkspaceAccess: mocks.verifyWorkspaceAccess,
}));

import { GET } from '../route';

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

interface QueueJobResponse {
  id: string;
  videoId: string;
  videoTitle: string;
  provider: string;
  templateId: number;
  templateName: string;
  target: string;
  status: string;
  createdAt: number;
  sentAt?: number;
  errorMessage?: string;
}

interface QueueResponseBody {
  jobs: QueueJobResponse[];
  showApprovalBanner: boolean;
}

function makeRequest(query = ''): NextRequest {
  const url = query
    ? `http://localhost/api/publish/queue?${query}`
    : 'http://localhost/api/publish/queue';
  return new NextRequest(url, { method: 'GET' });
}

describe('GET /api/publish/queue', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE videos (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT,
        video_url TEXT
      );
      CREATE TABLE campaigns (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        video_url TEXT
      );
      CREATE TABLE affiliate_execution_runs (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        video_id TEXT
      );
      CREATE TABLE whatsapp_templates (
        id INTEGER PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider_id TEXT,
        whatsapp_approved INTEGER NOT NULL DEFAULT 0,
        is_default INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        video_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        status TEXT NOT NULL,
        caption TEXT,
        scheduled_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        error TEXT
      );
      CREATE TABLE publish_ledger (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        decision TEXT NOT NULL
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
    mocks.verifyWorkspaceAccess.mockResolvedValue(false);
  });

  afterEach(() => {
    sqlite.close();
  });

  it('returns 401 when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Authentication required' });
  });

  it('returns 503 when database is unavailable', async () => {
    mocks.getD1.mockResolvedValueOnce(null);
    const res = await GET(makeRequest());
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Database unavailable' });
  });

  it('returns workspace error when resolveRequestWorkspace fails', async () => {
    mocks.resolveRequestWorkspace.mockResolvedValueOnce({
      ok: false,
      code: 'WORKSPACE_FORBIDDEN',
      error: 'No access to workspace',
      status: 403,
    });
    const res = await GET(makeRequest());
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      code: 'WORKSPACE_FORBIDDEN',
      error: 'No access to workspace',
    });
  });

  it('returns formatted queue jobs scoped to active workspace with pending_approval override and terminal preservation', async () => {
    sqlite
      .prepare(`INSERT INTO videos (id, user_id, title, video_url) VALUES ('v1', 'user-1', 'Launch Video', 'https://cdn/v1.mp4')`)
      .run();
    sqlite
      .prepare(`INSERT INTO whatsapp_templates (id, user_id, provider_id, whatsapp_approved, is_default) VALUES (7, 'user-1', 'promo_tpl', 1, 1)`)
      .run();
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, scheduled_at, created_at, retry_count, error)
         VALUES
           ('j-pending', 'ws-1', 'v1', 'ch-yt', 'youtube', 'scheduled', 'YT caption', 1700001000, 1700000300, 0, NULL),
           ('j-live', 'ws-1', 'v1', 'ch-yt', 'youtube', 'live', 'Live caption', 1700002000, 1700000200, 0, NULL),
           ('j-failed', 'ws-1', 'v-missing', 'ch-tt', 'tiktok', 'failed', NULL, 1700003000, 1700000100, 2, NULL),
           ('j-wa', 'ws-1', 'v-missing', 'ch-wa', 'whatsapp', 'sent', '7', 1700004000, 1700000050, 0, NULL),
           ('j-other-ws', 'ws-2', 'v1', 'ch-yt', 'youtube', 'scheduled', 'Hidden', 1700005000, 1700000400, 0, NULL)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO publish_ledger (id, tenant_id, channel_id, platform, decision)
         VALUES ('pl-1', 'ws-1', 'ch-yt', 'youtube', 'pending')`,
      )
      .run();

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = (await res.json()) as QueueResponseBody;
    expect(body.showApprovalBanner).toBe(false);
    expect(body.jobs).toHaveLength(4);

    // Ordered by created_at DESC
    expect(body.jobs[0]).toMatchObject({
      id: 'j-pending',
      videoTitle: 'Launch Video',
      provider: 'youtube',
      status: 'pending_approval',
    });
    expect(body.jobs[0].sentAt).toBeUndefined();
    expect(body.jobs[0].errorMessage).toBeUndefined();
    expect(body.jobs[1]).toMatchObject({
      id: 'j-live',
      status: 'live',
      sentAt: 1700002000,
    });
    expect(body.jobs[2]).toMatchObject({
      id: 'j-failed',
      videoTitle: 'ch-tt',
      status: 'failed',
      errorMessage: 'Failed',
    });
    expect(body.jobs[3]).toMatchObject({
      id: 'j-wa',
      provider: 'whatsapp',
      templateId: 7,
      templateName: 'promo_tpl',
      status: 'sent',
      sentAt: 1700004000,
    });
  });

  it('filters by provider query param and sets showApprovalBanner=true when whatsapp not approved', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, scheduled_at, created_at)
         VALUES
           ('j-yt', 'ws-1', 'v1', 'ch-yt', 'youtube', 'scheduled', 'Cap', 1700001000, 1700000100),
           ('j-tt', 'ws-1', 'v1', 'ch-tt', 'tiktok', 'scheduled', 'Cap', 1700001000, 1700000200)`,
      )
      .run();

    const res = await GET(makeRequest('provider=TikTok'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as QueueResponseBody;
    expect(body.showApprovalBanner).toBe(true);
    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].id).toBe('j-tt');
  });

  it('returns 404 for unknown videoId filter and 403 for cross-workspace videoId', async () => {
    const res404 = await GET(makeRequest('videoId=no-such-video'));
    expect(res404.status).toBe(404);
    expect(await res404.json()).toEqual({ error: 'Video not found' });

    sqlite
      .prepare(`INSERT INTO videos (id, user_id, title) VALUES ('v-other', 'user-2', 'Other')`)
      .run();
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(false);

    const res403 = await GET(makeRequest('videoId=v-other'));
    expect(res403.status).toBe(403);
    expect(await res403.json()).toEqual({ error: 'Forbidden' });
  });

  it('allows videoId owned by workspace teammate when verifyWorkspaceAccess returns true', async () => {
    sqlite
      .prepare(`INSERT INTO videos (id, user_id, title) VALUES ('v-team', 'user-2', 'Team Video')`)
      .run();
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, scheduled_at, created_at)
         VALUES ('j-team', 'ws-1', 'v-team', 'ch-yt', 'youtube', 'scheduled', 'Cap', 1700001000, 1700000100)`,
      )
      .run();
    mocks.verifyWorkspaceAccess.mockResolvedValueOnce(true);

    const res = await GET(makeRequest('videoId=v-team'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as QueueResponseBody;
    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].id).toBe('j-team');
  });

  it('returns 404 for unknown campaignId and 403 for unauthorized campaignId', async () => {
    const res404 = await GET(makeRequest('campaignId=missing-camp'));
    expect(res404.status).toBe(404);
    expect(await res404.json()).toEqual({ error: 'Campaign not found' });

    sqlite
      .prepare(`INSERT INTO campaigns (id, user_id, video_url) VALUES ('camp-other', 'user-2', NULL)`)
      .run();
    mocks.verifyWorkspaceAccess.mockRejectedValueOnce(new Error('access check error'));

    const res403 = await GET(makeRequest('campaignId=camp-other'));
    expect(res403.status).toBe(403);
    expect(await res403.json()).toEqual({ error: 'Forbidden' });
  });

  it('filters by campaignId across affiliate_execution_runs and video_url, and intersects with videoId', async () => {
    sqlite
      .prepare(`INSERT INTO campaigns (id, user_id, video_url) VALUES ('camp-1', 'user-1', 'https://cdn/v2.mp4')`)
      .run();
    sqlite
      .prepare(
        `INSERT INTO videos (id, user_id, title, video_url) VALUES
          ('v1', 'user-1', 'V1', 'https://cdn/v1.mp4'),
          ('v2', 'user-1', 'V2', 'https://cdn/v2.mp4'),
          ('v3', 'user-1', 'V3', 'https://cdn/v3.mp4')`,
      )
      .run();
    sqlite
      .prepare(`INSERT INTO affiliate_execution_runs (id, campaign_id, video_id) VALUES ('run-1', 'camp-1', 'v1')`)
      .run();
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, scheduled_at, created_at)
         VALUES
           ('j-v1', 'ws-1', 'v1', 'ch-yt', 'youtube', 'scheduled', 'Cap1', 1700001000, 1700000300),
           ('j-v2', 'ws-1', 'v2', 'ch-yt', 'youtube', 'scheduled', 'Cap2', 1700001000, 1700000200),
           ('j-v3', 'ws-1', 'v3', 'ch-yt', 'youtube', 'scheduled', 'Cap3', 1700001000, 1700000100)`,
      )
      .run();

    const resCamp = await GET(makeRequest('campaignId=camp-1'));
    expect(resCamp.status).toBe(200);
    const campBody = (await resCamp.json()) as QueueResponseBody;
    expect(campBody.jobs.map((j) => j.id)).toEqual(['j-v1', 'j-v2']);

    // Intersection with v3 (not in camp-1) yields empty array
    const resEmpty = await GET(makeRequest('videoId=v3&campaignId=camp-1'));
    expect(resEmpty.status).toBe(200);
    const emptyBody = (await resEmpty.json()) as QueueResponseBody;
    expect(emptyBody.jobs).toEqual([]);
  });

  it('gracefully handles missing affiliate_execution_runs table when filtering by campaignId', async () => {
    sqlite.exec('DROP TABLE affiliate_execution_runs');
    sqlite
      .prepare(`INSERT INTO campaigns (id, user_id, video_url) VALUES ('camp-min', 'user-1', 'https://cdn/v1.mp4')`)
      .run();
    sqlite
      .prepare(`INSERT INTO videos (id, user_id, title, video_url) VALUES ('v1', 'user-1', 'V1', 'https://cdn/v1.mp4')`)
      .run();
    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, scheduled_at, created_at)
         VALUES ('j-v1', 'ws-1', 'v1', 'ch-yt', 'youtube', 'scheduled', 'Cap1', 1700001000, 1700000100)`,
      )
      .run();

    const res = await GET(makeRequest('campaignId=camp-min'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as QueueResponseBody;
    expect(body.jobs).toHaveLength(1);
    expect(body.jobs[0].id).toBe('j-v1');
  });

  it('returns 500 when DB throws an Error or non-Error', async () => {
    mocks.getD1.mockResolvedValueOnce({
      prepare: () => {
        throw new Error('D1 read error');
      },
    } as unknown as D1Database);
    const res1 = await GET(makeRequest());
    expect(res1.status).toBe(500);
    expect(await res1.json()).toEqual({ error: 'D1 read error' });

    mocks.getD1.mockResolvedValueOnce({
      prepare: () => {
        throw 'unexpected';
      },
    } as unknown as D1Database);
    const res2 = await GET(makeRequest());
    expect(res2.status).toBe(500);
    expect(await res2.json()).toEqual({ error: 'Failed to load queue' });
  });
});
