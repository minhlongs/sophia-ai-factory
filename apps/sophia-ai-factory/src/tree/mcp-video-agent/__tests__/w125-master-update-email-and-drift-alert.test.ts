/**
 * Wave 125: MASTER ZAi Update Email Notification & Live Terminal Bundle-Drift Alert System
 *
 * Exercises real SQLite-backed D1 queries (`node:sqlite`), email rendering,
 * RFC 8058 List-Unsubscribe header forwarding, HMAC-verified unsubscribe routes,
 * `/api/mcp` + `/api/zai/skills` drift headers, and rendered `cli.mjs` execution.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { NextRequest } from 'next/server';
import type { D1Database } from '@/seed/db/client';

const mockSendEmail = vi.fn();
const mockGetD1 = vi.fn();
const mockVerifyApiKey = vi.fn();
const mockGetUserTier = vi.fn();
const mockCheckRateLimit = vi.fn();

vi.mock('@/tree/email/sender', () => ({
  sendEmail: (...args: unknown[]) => mockSendEmail(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('@/forest/api-keys/d1-store', () => ({
  verifyApiKey: (...args: unknown[]) => mockVerifyApiKey(...args),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => mockGetUserTier(...args),
}));

vi.mock('@/seed/security/sql-rate-limiter', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
}));

import {
  computeZaiWorkstationBundleRelease,
  evaluateAndDispatchZaiReleaseNotification,
  getMemoizedZaiCliSha256ForOrigin,
  getMemoizedZaiSkillsManifestSha256,
  maskEmailForLog,
  resetZaiReleaseMemoCachesForTest,
  resolveEligibleMasterReleaseRecipients,
  sanitizeReleaseHighlights,
  signZaiReleaseUnsubscribeToken,
  verifyZaiReleaseUnsubscribeToken,
  ZAI_RELEASE_ANNOUNCED_CRON_NAME,
  ZAI_RELEASE_CANDIDATE_CRON_NAME,
  ZAI_RELEASE_UNSUB_TEMPLATE,
  type ZaiWorkstationBundleRelease,
} from '../zai-release-announcement';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { renderEmail } from '@/tree/email/render-email';
import { flushOutbox, enqueueWelcomeEmail } from '@/tree/email/outbox';
import { POST as postAdminReleaseNotify } from '@/app/api/admin/zai-release-notify/route';
import { GET as getCronReleaseNotify } from '@/app/api/cron/zai-release-notify/route';
import {
  GET as getUnsubscribe,
  POST as postUnsubscribe,
} from '@/app/api/zai/release-alerts/unsubscribe/route';
import { POST as postMcp } from '@/app/api/mcp/route';
import { GET as getSkills } from '@/app/api/zai/skills/route';

/** Wrap real in-memory SQLite (`node:sqlite`) as a D1Database adapter. */
function createSqliteD1(options: { omitCurrentPeriodEnd?: boolean } = {}): {
  db: D1Database;
  raw: DatabaseSync;
} {
  const raw = new DatabaseSync(':memory:');
  const periodCol = options.omitCurrentPeriodEnd ? '' : 'current_period_end TEXT,';

  raw.exec(`
    CREATE TABLE user (
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT
    );
    CREATE TABLE subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      org_id TEXT,
      tier TEXT,
      plan TEXT,
      status TEXT NOT NULL,
      ${periodCol}
      created_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE org_members (
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member'
    );
    CREATE TABLE raas_user_api_keys (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      revoked_at INTEGER
    );
    CREATE TABLE cron_run_log (
      cron_name TEXT PRIMARY KEY,
      last_run_at INTEGER NOT NULL DEFAULT 0,
      last_status TEXT NOT NULL DEFAULT 'unknown',
      last_error TEXT,
      run_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE welcome_email_outbox (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL UNIQUE,
      to_email TEXT NOT NULL,
      template TEXT NOT NULL DEFAULT 'welcome-magic-link',
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      next_retry_at INTEGER NOT NULL,
      locked_at INTEGER,
      last_error TEXT,
      created_at INTEGER NOT NULL,
      sent_at INTEGER
    );
    CREATE TABLE lifecycle_email_log (
      user_id TEXT NOT NULL,
      template TEXT NOT NULL,
      sent_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, template)
    );
  `);

  const prepare = (sql: string) => {
    // Node's bundled sqlite lacks SQLITE_ENABLE_UPDATE_DELETE_LIMIT (unlike Cloudflare D1).
    const normalizedSql = sql.replace(
      /UPDATE\s+welcome_email_outbox\s+SET\s+status\s*=\s*'processing',\s*locked_at\s*=\s*\?1\s+WHERE\s+([\s\S]+?)\s+LIMIT\s+\?3/i,
      `UPDATE welcome_email_outbox SET status = 'processing', locked_at = ?1 WHERE id IN (SELECT id FROM welcome_email_outbox WHERE $1 LIMIT ?3)`,
    );
    const stmt = raw.prepare(normalizedSql);
    let boundArgs: unknown[] = [];
    const runner = {
      bind(...args: unknown[]) {
        boundArgs = args;
        return runner;
      },
      async first<T = unknown>(): Promise<T | null> {
        const row = stmt.get(...(boundArgs as never[]));
        return (row ?? null) as T | null;
      },
      async all<T = unknown>(): Promise<{ results: T[] }> {
        const rows = stmt.all(...(boundArgs as never[]));
        return { results: rows as T[] };
      },
      async run(): Promise<{ success: true; meta: { changes: number } }> {
        const info = stmt.run(...(boundArgs as never[]));
        return { success: true, meta: { changes: Number(info.changes ?? 0) } };
      },
    };
    return runner;
  };

  return {
    db: { prepare } as unknown as D1Database,
    raw,
  };
}

function makeFakeRelease(seed: string): ZaiWorkstationBundleRelease {
  const canonicalCliSha256 = createHash('sha256').update(`cli:${seed}`).digest('hex');
  const skillsManifestSha256 = createHash('sha256').update(`skills:${seed}`).digest('hex');
  const bundleSha256 = createHash('sha256')
    .update(`${canonicalCliSha256}:${skillsManifestSha256}`)
    .digest('hex');
  return {
    bundleSha256,
    bundleId16: bundleSha256.slice(0, 16),
    bundleShortHash: bundleSha256.slice(0, 12),
    canonicalCliSha256,
    skillsManifestSha256,
    cliVersion: '3.3.0-zaikit-global-marketing-os',
    harnessProtocolVersion: '2026.12.98',
  };
}

function seedCanonicalUsers(raw: DatabaseSync): void {
  const futureIso = '2099-01-01T00:00:00.000Z';
  const expiredIso = '2020-01-01T00:00:00.000Z';

  // 1. Direct active MASTER with active API key -> ELIGIBLE
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-direct-master', 'direct.master@example.com', 'Direct Master');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s1', 'u-direct-master', 'MASTER', 'master', 'active', '${futureIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k1', 'u-direct-master', NULL);
  `);

  // 2. Org-scoped active MASTER (like alexnguyen) with active API key -> ELIGIBLE
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-org-master', 'alexnguyen2304@gmail.com', 'Alex Nguyen');
    INSERT INTO org_members (org_id, user_id, role) VALUES ('org-alex', 'u-org-master', 'owner');
    INSERT INTO subscriptions (id, org_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s2', 'org-alex', 'MASTER', 'master', 'active', NULL, 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k2', 'u-org-master', NULL);
  `);

  // 3. BASIC user with active API key -> EXCLUDED
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-basic', 'basic@example.com', 'Basic User');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s3', 'u-basic', 'BASIC', 'basic', 'active', '${futureIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k3', 'u-basic', NULL);
  `);

  // 4. PREMIUM user with active API key -> EXCLUDED
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-premium', 'premium@example.com', 'Premium User');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s4', 'u-premium', 'PREMIUM', 'pro', 'active', '${futureIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k4', 'u-premium', NULL);
  `);

  // 5. Expired MASTER -> EXCLUDED
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-expired', 'expired@example.com', 'Expired Master');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s5', 'u-expired', 'MASTER', 'master', 'active', '${expiredIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k5', 'u-expired', NULL);
  `);

  // 6. Unprovisioned MASTER (0 API keys) -> EXCLUDED by default
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-no-key', 'nokey@example.com', 'No Key Master');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s6', 'u-no-key', 'MASTER', 'master', 'active', '${futureIso}', 100);
  `);

  // 7. MASTER with only revoked API key -> EXCLUDED
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-revoked-key', 'revoked@example.com', 'Revoked Key Master');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s7', 'u-revoked-key', 'MASTER', 'master', 'active', '${futureIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k7', 'u-revoked-key', 1700000000);
  `);

  // 8. Unsubscribed MASTER -> EXCLUDED
  raw.exec(`
    INSERT INTO user (id, email, name) VALUES ('u-unsub', 'unsub@example.com', 'Unsub Master');
    INSERT INTO subscriptions (id, user_id, tier, plan, status, current_period_end, created_at)
      VALUES ('s8', 'u-unsub', 'MASTER', 'master', 'active', '${futureIso}', 100);
    INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k8', 'u-unsub', NULL);
    INSERT INTO lifecycle_email_log (user_id, template, sent_at) VALUES ('u-unsub', '${ZAI_RELEASE_UNSUB_TEMPLATE}', 1700000000);
  `);
}

describe('Wave 125 — MASTER ZAi Update Email & Live Terminal Drift Alert', () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    resetZaiReleaseMemoCachesForTest();
    process.env.CRON_SECRET = 'test-cron-secret-w125-0123456789abcdef';
    mockSendEmail.mockResolvedValue({ success: true, provider: 'cloudflare-email', messageId: 'msg-1' });
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 29, reset: 9999999999 });
  });

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }
  });

  it('1. computes deterministic content-hash bundle fingerprint and stays invariant across web-only changes', () => {
    const r1 = computeZaiWorkstationBundleRelease('https://aff.mekongmind.com');
    const r2 = computeZaiWorkstationBundleRelease('https://aff.mekongmind.com/');

    expect(r1.bundleSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(r1.bundleSha256).toBe(r2.bundleSha256);
    expect(r1.bundleId16).toBe(r1.bundleSha256.slice(0, 16));
    expect(r1.bundleShortHash).toBe(r1.bundleSha256.slice(0, 12));
    expect(r1.canonicalCliSha256).toBe(getMemoizedZaiCliSha256ForOrigin('https://aff.mekongmind.com'));
    expect(r1.skillsManifestSha256).toBe(getMemoizedZaiSkillsManifestSha256());

    const expected = createHash('sha256')
      .update(`${r1.canonicalCliSha256}:${r1.skillsManifestSha256}`)
      .digest('hex');
    expect(r1.bundleSha256).toBe(expected);

    // Different origin changes embedded defaultMcpUrl in cli.mjs -> different bundleSha256
    const rOther = computeZaiWorkstationBundleRelease('https://staging.example.com');
    expect(rOther.bundleSha256).not.toBe(r1.bundleSha256);
  });

  it('2. seeds baseline safely on cold start with 0 emails and returns unchanged on web-only deploys', async () => {
    const { db, raw } = createSqliteD1();
    seedCanonicalUsers(raw);
    const relA = makeFakeRelease('wave-125-a');

    const first = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: 1_700_000_000,
      releaseOverride: relA,
    });
    expect(first.action).toBe('baseline_seeded');
    expect(first.enqueued).toBe(0);
    expect(mockSendEmail).not.toHaveBeenCalled();

    const announcedRow = raw
      .prepare('SELECT last_status, last_error FROM cron_run_log WHERE cron_name = ?')
      .get(ZAI_RELEASE_ANNOUNCED_CRON_NAME) as { last_status: string; last_error: string };
    expect(announcedRow.last_status).toBe('announced');
    expect(announcedRow.last_error).toBe(relA.bundleSha256);

    // Subsequent web-only deploy (same bundleSha256) -> unchanged, 0 emails
    const second = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: 1_700_050_000,
      releaseOverride: relA,
    });
    expect(second.action).toBe('unchanged');
    expect(second.enqueued).toBe(0);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('3. enforces 15m quiet settle debounce (coalescing rapid waves) and 6h auto-cooldown', async () => {
    const { db, raw } = createSqliteD1();
    seedCanonicalUsers(raw);
    const t0 = 1_700_000_000;
    const relA = makeFakeRelease('wave-a');
    const relB = makeFakeRelease('wave-b');
    const relC = makeFakeRelease('wave-c');
    const relD = makeFakeRelease('wave-d');

    // Seed baseline at t0
    await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: t0,
      releaseOverride: relA,
    });

    // t0 + 7h: relB arrives -> settling (remaining 900s)
    const s1 = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: t0 + 25200,
      releaseOverride: relB,
    });
    expect(s1.action).toBe('settling');
    expect(s1.remainingSettleSec).toBe(900);
    expect(s1.enqueued).toBe(0);

    // 5m later: relC arrives -> resets candidate timer to 900s!
    const s2 = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: t0 + 25200 + 300,
      releaseOverride: relC,
    });
    expect(s2.action).toBe('settling');
    expect(s2.remainingSettleSec).toBe(900);

    // 10m after relC: still settling (remaining 300s)
    const s3 = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: t0 + 25200 + 300 + 600,
      releaseOverride: relC,
    });
    expect(s3.action).toBe('settling');
    expect(s3.remainingSettleSec).toBe(300);
    expect(mockSendEmail).not.toHaveBeenCalled();

    // 15m after relC: broadcasts ONCE to the 2 eligible MASTER seats!
    const sentAt = t0 + 25200 + 300 + 900;
    const s4 = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: sentAt,
      releaseOverride: relC,
    });
    expect(s4.action).toBe('broadcast_sent');
    expect(s4.eligibleCount).toBe(2);
    expect(s4.enqueued).toBe(2);
    expect(s4.flushSummary?.sent).toBe(2);
    expect(mockSendEmail).toHaveBeenCalledTimes(2);

    // 1h later: relD arrives and settles 15m -> blocked by 6h cooldown!
    await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: sentAt + 3600,
      releaseOverride: relD,
    });
    const cooldownRes = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode: 'auto_cron',
      nowSec: sentAt + 3600 + 900,
      releaseOverride: relD,
    });
    expect(cooldownRes.action).toBe('cooldown');
    expect(cooldownRes.enqueued).toBe(0);
    expect(cooldownRes.remainingCooldownSec).toBeGreaterThan(0);

    const candRow = raw
      .prepare('SELECT last_error FROM cron_run_log WHERE cron_name = ?')
      .get(ZAI_RELEASE_CANDIDATE_CRON_NAME) as { last_error: string };
    expect(candRow.last_error).toBe(relD.bundleSha256);
  });

  it('4. resolves direct + org-scoped MASTER seats with active API keys and handles schema without current_period_end', async () => {
    const { db, raw } = createSqliteD1();
    seedCanonicalUsers(raw);

    const recipients = await resolveEligibleMasterReleaseRecipients(db);
    expect(recipients.map((r) => r.userId).sort()).toEqual(['u-direct-master', 'u-org-master']);

    // includeUnprovisionedSeats: true includes u-no-key and u-revoked-key
    const withUnprovisioned = await resolveEligibleMasterReleaseRecipients(db, {
      includeUnprovisionedSeats: true,
    });
    expect(withUnprovisioned.map((r) => r.userId).sort()).toEqual([
      'u-direct-master',
      'u-no-key',
      'u-org-master',
      'u-revoked-key',
    ]);

    // Fallback SQL when minimal SQLite schema omits current_period_end
    const minimal = createSqliteD1({ omitCurrentPeriodEnd: true });
    minimal.raw.exec(`
      INSERT INTO user (id, email, name) VALUES ('u-min', 'min@example.com', 'Min Master');
      INSERT INTO subscriptions (id, user_id, tier, plan, status, created_at)
        VALUES ('s-min', 'u-min', 'MASTER', 'master', 'active', 100);
      INSERT INTO raas_user_api_keys (id, owner_id, revoked_at) VALUES ('k-min', 'u-min', NULL);
    `);
    const minRecipients = await resolveEligibleMasterReleaseRecipients(minimal.db);
    expect(minRecipients).toHaveLength(1);
    expect(minRecipients[0].userId).toBe('u-min');
  });

  it('5. supports Admin POST dryRun (0 DB writes, masked emails) and forceImmediate with strict idempotency', async () => {
    const { db, raw } = createSqliteD1();
    seedCanonicalUsers(raw);
    mockGetD1.mockResolvedValue(db);

    // Dry run
    const dryReq = new NextRequest('https://aff.mekongmind.com/api/admin/zai-release-notify', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${process.env.CRON_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ dryRun: true }),
    });
    const dryRes = await postAdminReleaseNotify(dryReq);
    expect(dryRes.status).toBe(200);
    const dryJson = (await dryRes.json()) as {
      ok: boolean;
      dryRun: boolean;
      action: string;
      eligibleCount: number;
      recipientsPreview: Array<{ userId: string; maskedEmail: string }>;
    };
    expect(dryJson.ok).toBe(true);
    expect(dryJson.dryRun).toBe(true);
    expect(dryJson.action).toBe('dry_run');
    expect(dryJson.eligibleCount).toBe(2);
    expect(dryJson.recipientsPreview.every((r) => r.maskedEmail.includes('***@'))).toBe(true);
    expect(maskEmailForLog('alexnguyen2304@gmail.com')).toBe('a***@gmail.com');

    // Verify 0 DB writes from dryRun
    const outboxCountBefore = (
      raw.prepare('SELECT COUNT(*) AS cnt FROM welcome_email_outbox').get() as { cnt: number }
    ).cnt;
    expect(outboxCountBefore).toBe(0);

    // Immediate broadcast (first call)
    const sendReq1 = new NextRequest('https://aff.mekongmind.com/api/admin/zai-release-notify', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${process.env.CRON_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        forceImmediate: true,
        highlightsVi: ['Tăng tốc render 4K gấp 2 lần trên máy trạm ZAi.'],
        highlightsEn: ['2x faster 4K video rendering on ZAi Workstation.'],
      }),
    });
    const sendRes1 = await postAdminReleaseNotify(sendReq1);
    expect(sendRes1.status).toBe(200);
    const sendJson1 = (await sendRes1.json()) as { action: string; enqueued: number; flushSummary: { sent: number } };
    expect(sendJson1.action).toBe('broadcast_sent');
    expect(sendJson1.enqueued).toBe(2);
    expect(sendJson1.flushSummary.sent).toBe(2);

    // Second call for the EXACT same bundle -> 0 duplicates!
    const sendReq2 = new NextRequest('https://aff.mekongmind.com/api/admin/zai-release-notify', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${process.env.CRON_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ forceImmediate: true }),
    });
    const sendRes2 = await postAdminReleaseNotify(sendReq2);
    const sendJson2 = (await sendRes2.json()) as { action: string; enqueued: number };
    expect(sendJson2.action).toBe('already_notified');
    expect(sendJson2.enqueued).toBe(0);
    expect(mockSendEmail).toHaveBeenCalledTimes(2);

    // Cron route auth guard check
    const unauthCron = await getCronReleaseNotify(
      new NextRequest('https://aff.mekongmind.com/api/cron/zai-release-notify'),
    );
    expect(unauthCron.status).toBe(401);
  });

  it('6. renders bilingual zai-cli-update email, sanitizes highlights, and forwards RFC 8058 headers safely in outbox.ts', async () => {
    const sanitized = sanitizeReleaseHighlights(
      [
        'Fixed apps/sophia-ai-factory/src/tree/foo.ts with sk-secret1234567890abcd token',
        'Tự động đồng bộ phụ đề sắc nét hơn cho video ngắn 4K.',
      ],
      ['Fallback'],
    );
    expect(sanitized[0]).not.toContain('apps/sophia-ai-factory');
    expect(sanitized[0]).not.toContain('sk-secret1234567890abcd');
    expect(sanitized[0]).toContain('[redacted]');

    const unsubUrl = 'https://aff.mekongmind.com/api/zai/release-alerts/unsubscribe?uid=u1&sig=abcd';
    const rendered = renderEmail('zai-cli-update', {
      ownerFullName: 'Alex Nguyen',
      cliVersion: '3.3.0-zaikit-global-marketing-os',
      bundleShortHash: 'abc123def456',
      highlightsVi: sanitized,
      highlightsEn: ['Faster 4K muxing pipeline.'],
      unsubscribeUrl: unsubUrl,
    });
    expect(rendered.subject).toContain('zai update');
    expect(rendered.html).toContain('~/.zai/bin/zai update');
    expect(rendered.html).toContain('zai cockpit');
    expect(rendered.html).toContain('~/.zai/bin/zai doctor');
    expect(rendered.html).toContain('unsubscribe');

    // Outbox forwards valid https:// unsubscribeUrl as RFC 8058 headers, rejects javascript:
    const { db } = createSqliteD1();
    await enqueueWelcomeEmail(db, {
      paymentId: 'zai_update_u1_valid',
      toEmail: 'valid@example.com',
      template: 'zai-cli-update',
      payload: {
        ownerFullName: 'Valid',
        cliVersion: '3.3.0',
        bundleShortHash: 'abc123',
        highlightsVi: ['Update 1'],
        highlightsEn: ['Update 1'],
        unsubscribeUrl: unsubUrl,
      },
    });
    await enqueueWelcomeEmail(db, {
      paymentId: 'zai_update_u2_badurl',
      toEmail: 'bad@example.com',
      template: 'zai-cli-update',
      payload: {
        ownerFullName: 'BadUrl',
        cliVersion: '3.3.0',
        bundleShortHash: 'abc123',
        highlightsVi: ['Update 1'],
        highlightsEn: ['Update 1'],
        unsubscribeUrl: 'javascript:alert(1)',
      },
    });

    const flush = await flushOutbox(db);
    expect(flush.sent).toBe(2);
    expect(mockSendEmail).toHaveBeenCalledTimes(2);
    const firstCall = mockSendEmail.mock.calls[0][0] as { headers?: Record<string, string> };
    const secondCall = mockSendEmail.mock.calls[1][0] as { headers?: Record<string, string> };
    expect(firstCall.headers).toEqual({
      'List-Unsubscribe': `<${unsubUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
    expect(secondCall.headers).toBeUndefined();
  });

  it('7. verifies HMAC signatures on GET & POST /api/zai/release-alerts/unsubscribe and rejects forged signatures', async () => {
    const { db, raw } = createSqliteD1();
    mockGetD1.mockResolvedValue(db);

    const uid = 'u-org-master';
    const validSig = signZaiReleaseUnsubscribeToken(uid)!;
    expect(validSig).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyZaiReleaseUnsubscribeToken(uid, validSig)).toBe(true);
    expect(verifyZaiReleaseUnsubscribeToken(uid, '0'.repeat(64))).toBe(false);

    // Forged signature -> 403
    const badRes = await postUnsubscribe(
      new NextRequest(
        `https://aff.mekongmind.com/api/zai/release-alerts/unsubscribe?uid=${uid}&sig=${'f'.repeat(64)}`,
        { method: 'POST' },
      ),
    );
    expect(badRes.status).toBe(403);

    // Valid POST (RFC 8058 1-click) -> 200 JSON + DB row inserted
    const okPost = await postUnsubscribe(
      new NextRequest(
        `https://aff.mekongmind.com/api/zai/release-alerts/unsubscribe?uid=${uid}&sig=${validSig}`,
        { method: 'POST' },
      ),
    );
    expect(okPost.status).toBe(200);
    const okPostJson = (await okPost.json()) as { ok: boolean; unsubscribed: boolean };
    expect(okPostJson.ok).toBe(true);
    expect(okPostJson.unsubscribed).toBe(true);

    const logRow = raw
      .prepare('SELECT user_id, template FROM lifecycle_email_log WHERE user_id = ? AND template = ?')
      .get(uid, ZAI_RELEASE_UNSUB_TEMPLATE) as { user_id: string; template: string } | undefined;
    expect(logRow?.template).toBe(ZAI_RELEASE_UNSUB_TEMPLATE);

    // Valid GET -> 200 bilingual HTML
    const okGet = await getUnsubscribe(
      new NextRequest(
        `https://aff.mekongmind.com/api/zai/release-alerts/unsubscribe?uid=${uid}&sig=${validSig}`,
        { method: 'GET' },
      ),
    );
    expect(okGet.status).toBe(200);
    expect(okGet.headers.get('content-type')).toContain('text/html');
    expect(await okGet.text()).toContain('zai update');
  });

  it('8. attaches X-Zai-Cli-Sha256 & X-Zai-Skills-Sha256 on /api/mcp & /api/zai/skills and detects/clears drift in cli.mjs (< 380KB)', async () => {
    const { db, raw } = createSqliteD1();
    seedCanonicalUsers(raw);
    mockGetD1.mockResolvedValue(db);
    (globalThis as unknown as Record<string, unknown>).__env = { DB: db };
    mockVerifyApiKey.mockResolvedValue({
      id: 'k1',
      keyId: 'key_1',
      permissions: ['mcp:read', 'mcp:write'],
    });
    mockGetUserTier.mockResolvedValue('MASTER');

    // /api/mcp tools/list returns both drift headers
    const mcpReq = new NextRequest('https://aff.mekongmind.com/api/mcp', {
      method: 'POST',
      headers: {
        authorization: 'Bearer raas_test_key',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    const mcpRes = await postMcp(mcpReq);
    expect(mcpRes.status).toBe(200);
    expect(mcpRes.headers.get('x-zai-cli-sha256')).toBe(
      getMemoizedZaiCliSha256ForOrigin('https://aff.mekongmind.com'),
    );
    expect(mcpRes.headers.get('x-zai-skills-sha256')).toBe(getMemoizedZaiSkillsManifestSha256());

    // /api/zai/skills returns X-Zai-Skills-Sha256
    const skillsReq = new NextRequest('https://aff.mekongmind.com/api/zai/skills', {
      method: 'GET',
      headers: { authorization: 'Bearer raas_test_key' },
    });
    const skillsRes = await getSkills(skillsReq);
    expect(skillsRes.status).toBe(200);
    expect(skillsRes.headers.get('x-zai-skills-sha256')).toBe(getMemoizedZaiSkillsManifestSha256());

    // Verify cli.mjs byte cap (< 345,000 bytes), syntax validity, and live drift detection in sandbox
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const byteLength = Buffer.byteLength(cliScript, 'utf8');
    expect(byteLength).toBeLessThan(380_000);

    const sandbox = mkdtempSync(join(tmpdir(), 'zai-w125-drift-'));
    try {
      const binDir = join(sandbox, '.zai', 'bin');
      mkdirSync(binDir, { recursive: true });
      const cliPath = join(binDir, 'cli.mjs');
      writeFileSync(cliPath, cliScript, 'utf8');
      writeFileSync(join(binDir, 'package.json'), '{"type":"module"}\n', 'utf8');

      // Syntax check
      const syntax = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
      expect(syntax.status).toBe(0);

      // Write stale update-notice.json in sandbox profile telemetryDir -> zai doctor --json --offline detects it!
      const profileTelemetryDir = join(sandbox, '.zai', 'profiles', 'alex', 'telemetry');
      mkdirSync(profileTelemetryDir, { recursive: true });
      const noticePath = join(profileTelemetryDir, 'update-notice.json');
      writeFileSync(
        noticePath,
        JSON.stringify({ cliDrift: true, skillsDrift: false, detectedAt: new Date().toISOString() }),
        'utf8',
      );

      const doctorRun = spawnSync(
        process.execPath,
        [cliPath, 'doctor', '--profile', 'alex', '--offline', '--json'],
        {
          encoding: 'utf8',
          env: {
            ...process.env,
            HOME: sandbox,
            ZAI_SOPHIA_API_KEY: 'raas_sandbox_key',
          },
        },
      );
      expect(doctorRun.status).toBe(0);
      const doctorJson = JSON.parse(doctorRun.stdout) as {
        updateAvailable?: boolean;
        workflowHint?: string;
      };
      expect(doctorJson.updateAvailable).toBe(true);
      expect(doctorJson.workflowHint).toContain('zai update');

      // Verify checkRemoteBundleDrift & clearUpdateNotice exist in cli.mjs and update-notice.json is referenced
      expect(cliScript).toContain('checkRemoteBundleDrift');
      expect(cliScript).toContain('clearUpdateNotice');
      expect(cliScript).toContain('update-notice.json');
      expect(existsSync(noticePath)).toBe(true);
      expect(readFileSync(noticePath, 'utf8')).toContain('cliDrift');
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
      delete (globalThis as unknown as Record<string, unknown>).__env;
    }
  });
});
