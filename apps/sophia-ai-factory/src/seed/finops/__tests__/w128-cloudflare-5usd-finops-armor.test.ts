// @vitest-environment node
/**
 * Cloudflare $5/mo Hard-Ceiling FinOps Armor — End-to-End Contract & Unit Test Suite.
 *
 * Verifies all 6 FinOps protection pillars:
 * 1. wrangler.toml CPU (30,000 ms), observability sampling (5% logs / 1% traces),
 *    static assets ($0 uncounted), R2 caps (<= 7.0 GiB), and 9 active permitted crons.
 * 2. R2 ceiling guard (507 bilingual VN+EN BYOS R2 redirect), 14-day D1 backup pruning
 *    (>= 7 newest kept), ephemeral table exclusion, 14-day staging media TTL pruning,
 *    and GET /api/admin/finops/cloudflare-ceiling posture endpoint.
 * 3. Zero-idle-burn crons: flushOutbox, handover-status-sync, and COMMIT_SHA memoization
 *    in computeZaiWorkstationBundleRelease.
 * 4. Zero-trap KV writes: /api/affiliates/offers, /api/affiliates/stats,
 *    /api/v1/harness/jobs/poll (10m throttle), and feature-flags L1 isolate cache.
 * 5. L1 isolate RAM 429 shield in endpoint-rate-limiters and bot/crawler short-circuit
 *    in click-recorder.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearR2CeilingCacheForTests,
  DEFAULT_R2_PLATFORM_HARD_CAP_BYTES,
  DEFAULT_R2_PLATFORM_SOFT_CAP_BYTES,
  inspectPlatformR2Usage,
  pruneExpiredStagingMedia,
} from '@/seed/finops/r2-ceiling-guard';
import {
  IsolateTtlCache,
  MIN_DAEMON_POLL_KV_WRITE_INTERVAL_MS,
  resetDaemonPollThrottleForTests,
  shouldWriteDaemonPollHeartbeat,
} from '@/seed/finops/isolate-ttl-cache';
import { buildD1Dump, EPHEMERAL_SKIP_TABLES } from '@/forest/dr/d1-dump-builder';
import { pruneExpiredD1Backups } from '@/forest/dr/scheduled-d1-backup';
import { flushOutbox } from '@/tree/email/outbox';
import {
  computeZaiWorkstationBundleRelease,
  resetZaiReleaseMemoCachesForTest,
} from '@/tree/mcp-video-agent/zai-release-announcement';
import {
  clearFeatureFlagMemoryCacheForTests,
  flag,
  getAllFlags,
} from '@/forest/telemetry/feature-flags';
import {
  isBotOrLinkPreviewUserAgent,
  recordClick,
} from '@/land/affiliates/click-recorder';
import {
  CRON_ROUTES,
  filterPermittedRouteMap,
  PERMITTED_CRON_ROUTES,
} from '../../../../scripts/inject-scheduled-handler.mjs';

const APP_ROOT = path.resolve(process.cwd());

describe('Pillar 1 — wrangler.toml Hard CPU, Observability, R2 Caps & 9 Active Crons', () => {
  const wranglerRaw = fs.readFileSync(path.join(APP_ROOT, 'wrangler.toml'), 'utf8');

  it('enforces 30,000 ms CPU limit, 5% log sampling, 1% trace sampling, and $0 static assets', () => {
    const limitsBlock = wranglerRaw.match(/^\[limits\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] ?? '';
    expect(limitsBlock).toMatch(/^cpu_ms\s*=\s*30000\b/m);

    const obsBlock = wranglerRaw.match(/^\[observability\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] ?? '';
    expect(obsBlock).toMatch(/^enabled\s*=\s*true\b/m);
    expect(obsBlock).toMatch(/^head_sampling_rate\s*=\s*0\.05\b/m);

    const tracesBlock =
      wranglerRaw.match(/^\[observability\.traces\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] ?? '';
    expect(tracesBlock).toMatch(/^enabled\s*=\s*true\b/m);
    expect(tracesBlock).toMatch(/^head_sampling_rate\s*=\s*0\.01\b/m);

    const assetsBlock = wranglerRaw.match(/^\[assets\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] ?? '';
    expect(assetsBlock).not.toMatch(/run_worker_first\s*=\s*true/i);
  });

  it('configures R2 platform soft/hard ceilings <= 7.0 GiB and exact 9 active permitted crons', () => {
    const softMatch = wranglerRaw.match(/^R2_PLATFORM_SOFT_CAP_BYTES\s*=\s*"(\d+)"/m);
    const hardMatch = wranglerRaw.match(/^R2_PLATFORM_HARD_CAP_BYTES\s*=\s*"(\d+)"/m);
    expect(softMatch).not.toBeNull();
    expect(hardMatch).not.toBeNull();
    expect(Number(softMatch![1])).toBe(DEFAULT_R2_PLATFORM_SOFT_CAP_BYTES);
    expect(Number(hardMatch![1])).toBe(DEFAULT_R2_PLATFORM_HARD_CAP_BYTES);
    expect(Number(hardMatch![1])).toBeLessThanOrEqual(7 * 1024 * 1024 * 1024);

    const triggersBlock =
      wranglerRaw.match(/^\[triggers\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] ?? '';
    const cronArrayStr = triggersBlock.match(/^crons\s*=\s*(\[[\s\S]*?\])/m)?.[1];
    expect(cronArrayStr).toBeTruthy();
    const configuredCrons = (JSON.parse(cronArrayStr!) as string[]).sort();

    const expectedActive = Object.keys(
      filterPermittedRouteMap(CRON_ROUTES, PERMITTED_CRON_ROUTES),
    ).sort();
    expect(configuredCrons).toHaveLength(9);
    expect(configuredCrons).toEqual(expectedActive);
  });
});

describe('Pillar 2 — R2 Ceiling Armor, 14d Backup Pruning, Ephemeral Table Skip & Staging Media TTL', () => {
  beforeEach(() => {
    clearR2CeilingCacheForTests();
  });

  it('prunes D1 backups older than 14 days while always preserving at least the 7 newest valid dumps', async () => {
    const nowMs = Date.parse('2026-12-29T05:00:00Z');
    const objects = Array.from({ length: 20 }, (_, i) => {
      const date = new Date(nowMs - i * 86_400_000).toISOString().slice(0, 10);
      return { key: `d1-${date}.sql`, size: 10_000_000 };
    });
    const deletedKeys: string[] = [];
    const mockBucket = {
      list: vi.fn(async () => ({ objects, truncated: false })),
      delete: vi.fn(async (keys: string | string[]) => {
        if (Array.isArray(keys)) deletedKeys.push(...keys);
        else deletedKeys.push(keys);
      }),
    } as unknown as R2Bucket;

    const res = await pruneExpiredD1Backups(mockBucket as unknown as Parameters<typeof pruneExpiredD1Backups>[0], {
      nowMs,
      retentionDays: 14,
      minKeepCount: 7,
    });

    // Days 0..13 (14 daily backups) kept; days 14..19 (6 backups >14.0d old) pruned
    expect(res.prunedCount).toBe(6);
    expect(deletedKeys).toHaveLength(6);
    expect(res.totalBackupBytes).toBe(14 * 10_000_000);

    // Edge case: only 6 backups exist and all are >30 days old -> 0 deleted because minKeepCount=7
    const oldObjects = Array.from({ length: 6 }, (_, i) => {
      const date = new Date(nowMs - (30 + i) * 86_400_000).toISOString().slice(0, 10);
      return { key: `d1-${date}.sql`, size: 5_000_000 };
    });
    const oldDelete = vi.fn();
    const oldBucket = {
      list: vi.fn(async () => ({ objects: oldObjects, truncated: false })),
      delete: oldDelete,
    } as unknown as R2Bucket;
    const oldRes = await pruneExpiredD1Backups(oldBucket as unknown as Parameters<typeof pruneExpiredD1Backups>[0], {
      nowMs,
      retentionDays: 14,
      minKeepCount: 7,
    });
    expect(oldRes.prunedCount).toBe(0);
    expect(oldDelete).not.toHaveBeenCalled();
  });

  it('skips ephemeral rate-limit/cache tables in buildD1Dump while preserving durable business tables', async () => {
    const fixtures: Record<string, Record<string, unknown>[]> = {
      user: [{ id: 'u1', email: 'founder@mekongmind.com' }],
      user_api_keys: [{ id: 'k1', provider: 'openrouter' }],
      videos: [{ id: 'v1', status: 'completed' }],
      orders: [{ id: 'o1', amount: 4900 }],
      rate_limits: [{ key: 'ip:1.2.3.4', count: 99 }],
      d1_rate_limits: [{ key: 'auth:ip:1.2.3.4', count: 10 }],
      rate_limit_counters: [{ key: 'rl:1', count: 5 }],
      llm_cache: [{ hash: 'abc', body: 'cached' }],
      verification: [{ id: 'ver1', token: 'tok' }],
      cron_run_log: [{ cron_name: 'd1-backup', last_status: 'success' }],
    };

    const db = {
      prepare(sql: string) {
        return {
          async all<T>() {
            if (sql.toLowerCase().includes('from sqlite_master')) {
              return { results: Object.keys(fixtures).map((name) => ({ name })) as T[] };
            }
            const m = /from\s+"([^"]+)"/i.exec(sql);
            return { results: (m ? fixtures[m[1]] ?? [] : []) as T[] };
          },
        };
      },
    } as unknown as D1Database;

    const dump = await buildD1Dump(db);
    expect(dump).toContain('INSERT INTO "user"');
    expect(dump).toContain('INSERT INTO "user_api_keys"');
    expect(dump).toContain('INSERT INTO "videos"');
    expect(dump).toContain('INSERT INTO "orders"');
    for (const skipped of EPHEMERAL_SKIP_TABLES) {
      expect(dump).not.toContain(`"${skipped}"`);
    }
    expect(dump).toContain('-- Tables: 4');
  });

  it('prunes staging media objects older than 14 days and classifies R2 shield posture', async () => {
    const nowMs = Date.parse('2026-12-29T00:00:00Z');
    const deleted: string[] = [];
    const mediaBucket = {
      list: vi.fn(async () => ({
        objects: [
          { key: 'private/distribution/old.mp4', size: 10_000_000, uploaded: new Date(nowMs - 20 * 86_400_000) },
          { key: 'private/distribution/fresh.mp4', size: 8_000_000, uploaded: new Date(nowMs - 3 * 86_400_000) },
        ],
        truncated: false,
      })),
      delete: vi.fn(async (keys: string | string[]) => {
        if (Array.isArray(keys)) deleted.push(...keys);
        else deleted.push(keys);
      }),
    } as unknown as R2Bucket;

    const pruneRes = await pruneExpiredStagingMedia(mediaBucket, { maxAgeDays: 14, nowMs });
    expect(pruneRes.deletedCount).toBe(1);
    expect(pruneRes.freedBytes).toBe(10_000_000);
    expect(deleted).toEqual(['private/distribution/old.mp4']);

    const fullBucket = {
      list: vi.fn(async () => ({
        objects: [{ key: 'big.mp4', size: DEFAULT_R2_PLATFORM_HARD_CAP_BYTES }],
        truncated: false,
      })),
    } as unknown as R2Bucket;
    const usage = await inspectPlatformR2Usage({ mediaBucket: fullBucket });
    expect(usage.shieldStatus).toBe('HARD_CAP_SHIELD_ACTIVE');
    expect(usage.utilizationPct).toBe(100);
  });

  it('fails closed with HTTP 507 PLATFORM_R2_CEILING_REACHED bilingual VN+EN error when R2 cap is exceeded', async () => {
    const { saveApprovedMp4ForDistribution } = await import(
      '@/land/first-value/distribution-asset-bridge'
    );
    const mp4Bytes = new Uint8Array(256);
    mp4Bytes[4] = 0x66;
    mp4Bytes[5] = 0x74;
    mp4Bytes[6] = 0x79;
    mp4Bytes[7] = 0x70;

    const putSpy = vi.fn();
    const r2 = {
      head: vi.fn(async () => null),
      list: vi.fn(async () => ({
        objects: [{ key: 'existing.mp4', size: 1024 }],
        truncated: false,
      })),
      put: putSpy,
      delete: vi.fn(),
    } as unknown as R2Bucket;

    const d1 = {
      prepare(sql: string) {
        return {
          bind() {
            return {
              first: async () => {
                if (sql.includes('first_value_reviews')) {
                  return {
                    artifact_id: 'art-1',
                    org_id: 'org-1',
                    user_id: 'user-1',
                    mission_id: 'm-1',
                    idempotency_key: 'idem-1',
                    payload_hash: 'hash-1',
                    provenance: 'live_provider',
                    provenance_label: 'Live',
                    review_state: 'accepted',
                    version: 1,
                    topic: 'Test',
                    audience: 'VN',
                    duration_sec: 30,
                    script_json: '{"title":"Test","total_duration":30,"scenes":[]}',
                    private_artifact_ref: 'ref-1',
                    receipt_id: 'rec-1',
                    mcu_accounting_ref: null,
                    mcu_charged: 0,
                    accepted_at_iso: '2026-12-29T00:00:00Z',
                    accepted_by_user_id: 'user-1',
                    rejected_at_iso: null,
                    rejection_reason: null,
                    created_at_iso: '2026-12-29T00:00:00Z',
                    updated_at_iso: '2026-12-29T00:00:00Z',
                  };
                }
                return null;
              },
            };
          },
        };
      },
    } as unknown as D1Database;

    const result = await saveApprovedMp4ForDistribution(d1, r2, {
      orgId: 'org-1',
      userId: 'user-1',
      artifactId: 'art-1',
      durationSec: 30,
      mp4Bytes,
      r2CeilingOptions: {
        softCapBytes: 1000,
        hardCapBytes: 1100,
        bypassCache: true,
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(507);
      expect(result.code).toBe('PLATFORM_R2_CEILING_REACHED');
      expect(result.error).toContain('[VI]');
      expect(result.error).toContain('[EN]');
      expect(result.error).toContain('BYOS R2');
    }
    expect(putSpy).not.toHaveBeenCalled();
  });
});

describe('Pillar 3 — Zero-Idle-Burn Crons (Read-Before-Write & COMMIT_SHA Memoization)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetZaiReleaseMemoCachesForTest();
  });

  it('flushOutbox executes 0 UPDATE statements when read probe returns null', async () => {
    const executedSql: string[] = [];
    const runSpy = vi.fn(async () => ({ success: true }));
    const db = {
      prepare: vi.fn((sql: string) => {
        executedSql.push(sql);
        return {
          bind: vi.fn(() => ({
            first: vi.fn(async () => null),
            run: runSpy,
            all: vi.fn(async () => ({ results: [] })),
          })),
        };
      }),
    } as unknown as D1Database;

    const res = await flushOutbox(db);
    expect(res).toEqual({ sent: 0, failed: 0, skipped: 0 });
    expect(runSpy).not.toHaveBeenCalled();
    expect(executedSql).toHaveLength(1);
    expect(executedSql[0]).toContain('SELECT 1 AS has_work FROM welcome_email_outbox');
  });

  it('computeZaiWorkstationBundleRelease memoizes by COMMIT_SHA and returns identical cached object', () => {
    resetZaiReleaseMemoCachesForTest();
    vi.stubEnv('COMMIT_SHA', 'fa0488b64deadbeef');

    const first = computeZaiWorkstationBundleRelease('https://aff.mekongmind.com');
    const second = computeZaiWorkstationBundleRelease('https://aff.mekongmind.com');

    // Exact same object reference proves fast-path hit without rebuilding/re-hashing
    expect(second).toBe(first);
    expect(first.bundleSha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('Pillar 4 — Zero-Trap KV Writes (Isolate TTL Cache, 10m Daemon Throttle & Feature Flags L1)', () => {
  beforeEach(() => {
    resetDaemonPollThrottleForTests();
    clearFeatureFlagMemoryCacheForTests();
  });

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).EXPERIMENT_KV;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('IsolateTtlCache evicts oldest entry at maxEntries and expires stale entries', () => {
    const cache = new IsolateTtlCache<string>(2, 60_000);
    cache.set('k1', 'v1', 60_000, 1000);
    cache.set('k2', 'v2', 60_000, 1000);
    cache.set('k3', 'v3', 60_000, 1000);

    expect(cache.size).toBe(2);
    expect(cache.get('k1', 2000)).toBeUndefined();
    expect(cache.get('k2', 2000)).toBe('v2');
    expect(cache.get('k3', 65_000)).toBeUndefined();
  });

  it('throttles harness daemon poll KV heartbeat writes to at most once per 10 minutes', () => {
    const t0 = 1_700_000_000_000;
    expect(shouldWriteDaemonPollHeartbeat(t0)).toBe(true);
    expect(shouldWriteDaemonPollHeartbeat(t0 + 60_000)).toBe(false);
    expect(shouldWriteDaemonPollHeartbeat(t0 + MIN_DAEMON_POLL_KV_WRITE_INTERVAL_MS - 1)).toBe(false);
    expect(shouldWriteDaemonPollHeartbeat(t0 + MIN_DAEMON_POLL_KV_WRITE_INTERVAL_MS)).toBe(true);
  });

  it('serves repeated feature flag reads from L1 isolate RAM with 0 extra KV reads/writes', async () => {
    const kvGet = vi.fn().mockResolvedValue(JSON.stringify(true));
    const kvPut = vi.fn().mockResolvedValue(undefined);
    (globalThis as Record<string, unknown>).EXPERIMENT_KV = { get: kvGet, put: kvPut };

    const first = await flag('finops_armor', 'user-l1');
    const second = await flag('finops_armor', 'user-l1');
    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(kvGet).toHaveBeenCalledTimes(1);
    expect(kvPut).not.toHaveBeenCalled();

    const bulkGet = vi.fn().mockResolvedValue(JSON.stringify({ beta: 'on' }));
    (globalThis as Record<string, unknown>).EXPERIMENT_KV = { get: bulkGet, put: kvPut };
    const bulk1 = await getAllFlags('user-bulk-l1');
    const bulk2 = await getAllFlags('user-bulk-l1');
    expect(bulk1).toEqual({ beta: 'on' });
    expect(bulk2).toEqual({ beta: 'on' });
    expect(bulkGet).toHaveBeenCalledTimes(1);
  });
});

describe('Pillar 5 — L1 Isolate Anti-Bot D1 Write Shield & Bot Click Short-Circuit', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('identifies social link-preview fetchers and crawlers and short-circuits recordClick with 0 KV/D1 writes', async () => {
    const bots = [
      'TelegramBot (like TwitterBot)',
      'facebookexternalhit/1.1',
      'Twitterbot/1.0',
      'WhatsApp/2.23.20.0',
      'Discordbot/2.0',
      'Slackbot-LinkExpanding 1.0',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0)',
      'Mozilla/5.0 (compatible; AhrefsBot/7.0)',
      'Bytespider',
    ];
    for (const ua of bots) {
      expect(isBotOrLinkPreviewUserAgent(ua)).toBe(true);
    }
    expect(
      isBotOrLinkPreviewUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'),
    ).toBe(false);

    const kvPut = vi.fn();
    const d1Prepare = vi.fn();
    const g = globalThis as unknown as { __env?: Record<string, unknown> };
    const prevEnv = g.__env;
    g.__env = {
      ...(prevEnv ?? {}),
      AFFILIATE_KV: { put: kvPut },
      DB: { prepare: d1Prepare },
    };

    try {
      const clickId = await recordClick({
        clickId: 'clk-bot-1',
        tenantId: 'tenant-1',
        linkId: 'link-1',
        offerId: 'offer-1',
        ip: '198.51.100.5',
        userAgent: 'TelegramBot (like TwitterBot)',
        referrer: null,
        country: 'US',
      });
      expect(clickId).toBe('clk-bot-1');
      expect(kvPut).not.toHaveBeenCalled();
      expect(d1Prepare).not.toHaveBeenCalled();
    } finally {
      g.__env = prevEnv;
    }
  });

  it('returns 429 from L1 RAM cache on repeated blocked bot requests without hitting D1 again', async () => {
    const d1Spy = vi.fn().mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetAt: Math.floor(Date.now() / 1000) + 60,
    });
    vi.resetModules();
    vi.doMock('@/seed/security/d1-rate-limiter', () => ({
      checkD1RateLimit: d1Spy,
    }));

    const { checkAuthRateLimit, clearBlockedRateLimitCacheForTests } = await import(
      '@/forest/middleware/rate-limiter/endpoint-rate-limiters'
    );
    clearBlockedRateLimitCacheForTests();

    const makeBotReq = () =>
      new NextRequest('https://aff.mekongmind.com/api/auth/login', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '203.0.113.250' },
      });

    const first = await checkAuthRateLimit(makeBotReq());
    const second = await checkAuthRateLimit(makeBotReq());
    const third = await checkAuthRateLimit(makeBotReq());

    expect(first?.status).toBe(429);
    expect(second?.status).toBe(429);
    expect(third?.status).toBe(429);
    // D1 only consulted ONCE; subsequent flood requests served from isolate RAM
    expect(d1Spy).toHaveBeenCalledTimes(1);

    clearBlockedRateLimitCacheForTests();
    vi.doUnmock('@/seed/security/d1-rate-limiter');
  });
});

describe('Route-Level FinOps Contracts (Admin Ceiling, Handover Idle Skip, Affiliates Zero-KV)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('GET /api/admin/finops/cloudflare-ceiling returns shield status and R2 metrics for admin', async () => {
    vi.resetModules();
    vi.doMock('@/seed/auth/admin', () => ({
      requireAdmin: vi.fn(async () => ({ user: { id: 'admin-1', role: 'admin' } })),
    }));
    vi.doMock('@/seed/db/client', () => ({
      getD1: vi.fn(async () => ({
        prepare: () => ({
          all: async () => ({
            results: [{ cron_name: 'd1-backup', last_run_at: 1700000000, last_status: 'success', run_count: 10 }],
          }),
        }),
      })),
    }));

    const g = globalThis as unknown as { __env?: Record<string, unknown> };
    const prevEnv = g.__env;
    g.__env = {
      ...(prevEnv ?? {}),
      BACKUPS_BUCKET: {
        list: vi.fn(async () => ({ objects: [{ key: 'd1-2026-12-29.sql', size: 18_000_000 }], truncated: false })),
      },
      MEDIA_BUCKET: {
        list: vi.fn(async () => ({ objects: [], truncated: false })),
      },
      VIDEO_BUCKET: {
        list: vi.fn(async () => ({ objects: [], truncated: false })),
      },
    };

    try {
      const { GET } = await import('@/app/api/admin/finops/cloudflare-ceiling/route');
      const res = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/finops/cloudflare-ceiling'));
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        ok: boolean;
        shield: { name: string; status: string; planCeilingUsd: number };
        r2: { totalBytes: number; hardCapBytes: number };
        posture: { workerCpuMsLimit: number; activeCronPatterns: number };
      };
      expect(body.ok).toBe(true);
      expect(body.shield).toEqual({
        name: 'ZERO_OVERAGE_SHIELD',
        status: 'NORMAL',
        planCeilingUsd: 5,
      });
      expect(body.r2.totalBytes).toBe(18_000_000);
      expect(body.posture.workerCpuMsLimit).toBe(30_000);
      expect(body.posture.activeCronPatterns).toBe(9);
    } finally {
      g.__env = prevEnv;
      vi.doUnmock('@/seed/auth/admin');
      vi.doUnmock('@/seed/db/client');
    }
  });

  it('GET /api/cron/handover-status-sync skips all 3 UPDATE queries when no active handovers exist', async () => {
    vi.resetModules();
    vi.stubEnv('CRON_SECRET', 'test-cron-secret-w128');
    const runSpy = vi.fn(async () => ({ meta: { changes: 0 } }));
    const preparedSql: string[] = [];

    vi.doMock('@/seed/db/client', () => ({
      getD1: vi.fn(async () => ({
        prepare: vi.fn((sql: string) => {
          preparedSql.push(sql);
          return {
            first: vi.fn(async () => null),
            bind: vi.fn(() => ({ run: runSpy })),
            run: runSpy,
          };
        }),
      })),
    }));

    try {
      const { GET } = await import('@/app/api/cron/handover-status-sync/route');
      const res = await GET(
        new NextRequest('https://aff.mekongmind.com/api/cron/handover-status-sync', {
          headers: { authorization: 'Bearer test-cron-secret-w128' },
        }),
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { success: boolean; idleSkipped?: boolean };
      expect(body.success).toBe(true);
      expect(body.idleSkipped).toBe(true);
      expect(runSpy).not.toHaveBeenCalled();
      expect(preparedSql.some((s) => s.includes('UPDATE customer_handovers'))).toBe(false);
    } finally {
      vi.doUnmock('@/seed/db/client');
    }
  });

  it('GET /api/affiliates/offers serves cached responses from isolate RAM with 0 KV_KV.put calls', async () => {
    vi.resetModules();
    const kvPutSpy = vi.fn();
    const g = globalThis as Record<string, unknown>;
    const prevKv = g.KV_KV;
    g.KV_KV = { get: vi.fn(), put: kvPutSpy };

    const getOffersMock = vi.fn(async () => ({
      offers: [{ id: 'offer-1', name: 'Test SaaS' }],
      total: 1,
    }));
    vi.doMock('@/tree/affiliates/affiliate-ledger-service', () => ({
      getAffiliateOffers: getOffersMock,
    }));

    try {
      const { GET } = await import('@/app/api/affiliates/offers/route');
      const url = 'https://aff.mekongmind.com/api/affiliates/offers?category=saas';
      const r1 = await GET(new NextRequest(url));
      const r2 = await GET(new NextRequest(url));
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      const b2 = (await r2.json()) as { cached?: boolean; total: number };
      expect(b2.cached).toBe(true);
      expect(b2.total).toBe(1);
      expect(getOffersMock).toHaveBeenCalledTimes(1);
      expect(kvPutSpy).not.toHaveBeenCalled();
    } finally {
      if (prevKv === undefined) delete g.KV_KV;
      else g.KV_KV = prevKv;
      vi.doUnmock('@/tree/affiliates/affiliate-ledger-service');
    }
  });
});
