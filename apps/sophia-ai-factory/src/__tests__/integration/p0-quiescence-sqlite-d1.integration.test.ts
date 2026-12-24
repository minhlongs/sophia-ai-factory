import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      run: (...params: unknown[]) => { changes: number | bigint };
      get: (...params: unknown[]) => Record<string, unknown> | undefined;
      all: (...params: unknown[]) => Record<string, unknown>[];
    };
    close: () => void;
  };
};
type SqliteDb = InstanceType<typeof DatabaseSync>;

const mocks = vi.hoisted(() => ({
  getPlatformConfigStrict: vi.fn(),
  getAffiliateKillSwitchState: vi.fn(),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfigStrict: mocks.getPlatformConfigStrict,
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mocks.getAffiliateKillSwitchState,
}));

import { revalidateBeforeProviderDispatch } from '@/land/video/publishing/publish-pre-dispatch-guard';
import { claimPublishJobForUpload, releasePublishJobFromUpload } from '@/land/social/publish-job-store';
import { executePublish } from '@/tree/publishing/distribution-registry';
import { runDistributeStep } from '@/land/video/generation/orchestrator/callback-processor';
import { dispatchPlatformUpload } from '@/forest/publishing/distributor/adapter-dispatcher';

function createSqliteD1Adapter(sqlite: SqliteDb) {
  const prepare = (sql: string) => {
    const stmt = sqlite.prepare(sql);
    return {
      bind: (...params: unknown[]) => ({
        run: async () => {
          const info = stmt.run(...(params as never[]));
          return { success: true, meta: { changes: Number(info.changes) } };
        },
        first: async <T = Record<string, unknown>>() => {
          return (stmt.get(...(params as never[])) as T | undefined) ?? null;
        },
        all: async <T = Record<string, unknown>>() => {
          return { results: stmt.all(...(params as never[])) as T[] };
        },
      }),
    };
  };
  return { prepare };
}

describe('P0 Quiescence Real SQLite D1 Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAffiliateKillSwitchState.mockResolvedValue({ active: false, known: true });
  });

  it('applies migration 0526 and increments dispatch_generation without mutating scheduled_at', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        video_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        provider TEXT,
        status TEXT NOT NULL,
        caption TEXT,
        privacy_status TEXT,
        scheduled_at INTEGER NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        claim_token TEXT,
        claimed_at INTEGER,
        external_post_id TEXT,
        reconciliation_state TEXT,
        updated_at INTEGER
      );
    `);

    const migration0526 = readFileSync(
      join(process.cwd(), 'migrations', '0526_publishing_jobs_dispatch_generation.sql'),
      'utf8',
    );
    sqlite.exec(migration0526);

    sqlite
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, provider, status, caption, privacy_status, scheduled_at, retry_count, claim_token, claimed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('job-sql-1', 'tenant-1', 'vid-1', 'ch-1', 'youtube', 'uploading', 'Demo', 'private', 1700000000, 0, 'tok-real', 1700000005);

    const rawD1 = createSqliteD1Adapter(sqlite);
    const dbWrapper = {
      unwrap: () => rawD1,
      from: () => ({
        select: () => ({
          eq: (_col: string, val: string) => ({
            single: async () => ({
              data: sqlite.prepare('SELECT * FROM publishing_jobs WHERE id = ?').get(val) ?? null,
            }),
          }),
        }),
      }),
    };

    mocks.getPlatformConfigStrict.mockResolvedValue('true');

    const outcome = await revalidateBeforeProviderDispatch({
      db: dbWrapper as never,
      jobId: 'job-sql-1',
      tenantId: 'tenant-1',
      approvedVideoUrl: 'https://cdn.example.com/v1.mp4',
      executionToken: 'tok-real',
      nowSec: 1700000100,
    });

    expect(outcome).toEqual({ kind: 'deferred', reason: 'PUBLISHING_QUIESCENCE_ACTIVE' });

    const after = sqlite.prepare('SELECT status, claim_token, scheduled_at, dispatch_generation FROM publishing_jobs WHERE id = ?').get('job-sql-1') as {
      status: string;
      claim_token: string | null;
      scheduled_at: number;
      dispatch_generation: number;
    };
    expect(after.status).toBe('scheduled');
    expect(after.claim_token).toBeNull();
    expect(after.scheduled_at).toBe(1700000000);
    expect(after.dispatch_generation).toBe(1);
    sqlite.close();
  });

  it('releases claimed social_publish_jobs row from UPLOADING back to PENDING atomically', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE social_publish_jobs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        video_url TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        hashtags TEXT,
        status TEXT NOT NULL,
        scheduled_at INTEGER,
        platform_post_id TEXT,
        published_url TEXT,
        error_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        completed_at INTEGER
      );
    `);

    sqlite
      .prepare(
        `INSERT INTO social_publish_jobs (id, user_id, channel_id, platform, video_url, title, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('spj-1', 'u-1', 'ch-1', 'youtube', 'https://cdn.example.com/v.mp4', 'Title', 'PENDING', 1000, 1000);

    const rawD1 = createSqliteD1Adapter(sqlite) as unknown as D1Database;
    const claimed = await claimPublishJobForUpload('spj-1', rawD1);
    expect(claimed?.status).toBe('UPLOADING');

    const released = await releasePublishJobFromUpload('spj-1', rawD1);
    expect(released).toBe(true);

    const row = sqlite.prepare('SELECT status FROM social_publish_jobs WHERE id = ?').get('spj-1') as { status: string };
    expect(row.status).toBe('PENDING');
    sqlite.close();
  });

  it('blocks direct executePublish at distribution-registry when quiescence is active', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValue('true');
    const result = await executePublish('youtube', 'tok', {
      videoUrl: 'https://cdn.example.com/v.mp4',
      title: 'Test',
      description: 'Desc',
      privacy: 'public',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PUBLISHING_QUIESCENCE_ACTIVE');
    }
  });

  it('returns already_dispatched or CLAIM_OWNERSHIP_LOST when CAS release sees 0 changes', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValue('true');
    const makeGuardDb = (latestExternalPostId: string | null) => {
      let calls = 0;
      const rawD1 = {
        prepare: () => ({
          bind: () => ({
            run: async () => ({ success: true, meta: { changes: 0 } }),
          }),
        }),
      };
      return {
        unwrap: () => rawD1,
        from: () => ({
          select: () => ({
            eq: () => ({
              single: async () => {
                calls += 1;
                return {
                  data: {
                    id: 'job-race',
                    tenant_id: 'tenant-1',
                    video_id: 'vid-1',
                    channel_id: 'ch-1',
                    provider: 'youtube',
                    status: 'uploading',
                    caption: 'Demo',
                    privacy_status: 'private',
                    scheduled_at: 1000,
                    retry_count: 0,
                    dispatch_generation: 0,
                    claim_token: 'tok-A',
                    claimed_at: 1000,
                    external_post_id: calls === 1 ? null : latestExternalPostId,
                    reconciliation_state: null,
                  },
                };
              },
            }),
          }),
        }),
      };
    };

    const already = await revalidateBeforeProviderDispatch({
      db: makeGuardDb('yt_ext_1') as never,
      jobId: 'job-race',
      tenantId: 'tenant-1',
      approvedVideoUrl: 'https://cdn.example.com/v1.mp4',
      executionToken: 'tok-A',
      nowSec: 1000,
    });
    expect(already).toEqual({ kind: 'already_dispatched', externalPostId: 'yt_ext_1' });

    const lost = await revalidateBeforeProviderDispatch({
      db: makeGuardDb(null) as never,
      jobId: 'job-race',
      tenantId: 'tenant-1',
      approvedVideoUrl: 'https://cdn.example.com/v1.mp4',
      executionToken: 'tok-A',
      nowSec: 1000,
    });
    expect(lost).toEqual({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
  });

  it('defers runDistributeStep and blocks dispatchPlatformUpload when quiescence is active', async () => {
    mocks.getPlatformConfigStrict.mockResolvedValue('true');

    const dist = await runDistributeStep({
      campaignId: 'camp-1',
      videoUrl: 'https://cdn.example.com/v.mp4',
      title: 'Title',
      audience: 'creators',
      tier: 'pro' as never,
      affiliateOffer: null,
      tenantId: 'tenant-1',
    });
    expect(dist).toMatchObject({
      campaignId: 'camp-1',
      allSucceeded: false,
      deferredByQuiescence: true,
      quiescenceReason: 'PUBLISHING_QUIESCENCE_ACTIVE',
    });

    await expect(
      dispatchPlatformUpload(
        'tiktok',
        {
          videoId: 'vid-1',
          videoUrl: 'https://cdn.example.com/v.mp4',
          videoTitle: 'Title',
          niche: 'tech',
          byokKeys: { tiktokApiKey: 'tok-123' },
        } as never,
        'Caption',
      ),
    ).rejects.toThrow('PUBLISHING_QUIESCENCE_BLOCKED:PUBLISHING_QUIESCENCE_ACTIVE');
  });
});
