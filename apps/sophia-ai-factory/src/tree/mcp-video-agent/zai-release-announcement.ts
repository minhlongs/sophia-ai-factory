/**
 * Wave 125: MASTER ZAi Workstation Release Notification & Bundle Fingerprint Engine
 *
 * Pure `tree`-layer module (imports ONLY from `@/seed/*` and `@/tree/*`).
 * Zero new D1 migrations: reuses `cron_run_log`, `welcome_email_outbox`,
 * `lifecycle_email_log`, `user`, `subscriptions`, `org_members`, and `raas_user_api_keys`.
 *
 * @module tree/mcp-video-agent/zai-release-announcement
 */

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { D1Database } from '@/seed/db/client';
import { normalizePlanToTier } from '@/seed/db/user-tier-cache';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { logger } from '@/seed/utils/logger-utility';
import { enqueueWelcomeEmail, flushOutbox } from '@/tree/email/outbox';
import { buildZeroIpMasterZaiCliScript, ZAI_MASTER_CLI_VERSION } from './zai-master-installer';
import { buildZaiSovereignSkillsManifest, ZAI_HARNESS_PROTOCOL_VERSION } from './zai-skills-manifest';

export const ZAI_RELEASE_CANDIDATE_CRON_NAME = 'zai-release-candidate';
export const ZAI_RELEASE_ANNOUNCED_CRON_NAME = 'zai-release-announced';
export const ZAI_RELEASE_UNSUB_TEMPLATE = 'zai-cli-update:unsubscribed';
export const DEFAULT_ZAI_RELEASE_SETTLE_SEC = 900; // 15 minutes quiet settle
export const DEFAULT_ZAI_RELEASE_COOLDOWN_SEC = 21600; // 6 hours auto-cooldown

const UNSUBSCRIBE_DOMAIN_PREFIX = 'zai-release-alert-unsub:v1:';
const MAX_ORIGIN_CACHE_SIZE = 8;
const MAX_HIGHLIGHTS = 5;
const MAX_HIGHLIGHT_LEN = 180;

const INTERNAL_PATH_RE = /(?:apps\/[A-Za-z0-9_./-]+|src\/[A-Za-z0-9_./-]+|migrations\/[A-Za-z0-9_./-]+|\/Users\/[^\s]+|\/home\/[^\s]+)/gi;
const STACK_TRACE_RE = /\bat\s+[A-Za-z0-9_.$<>]+\s*\([^)]+\)/gi;
const SECRET_TOKEN_RE = /\b(?:sk-[A-Za-z0-9_-]{12,}|whsec_[A-Za-z0-9_-]{12,}|raas_[A-Za-z0-9_-]{12,}|fal_[A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._~+/=-]{12,}|[0-9a-f]{40,})\b/gi;

export const DEFAULT_RELEASE_HIGHLIGHTS_VI: readonly string[] = [
  'Nâng cấp động cơ dựng video 4K và đồng bộ âm thanh sắc nét hơn trên máy trạm ZAi.',
  'Tự động kiểm tra phiên bản mới ngay trong Radar War-Room và lệnh zai doctor.',
  'Bảo toàn 100% kho BYOK keys, hồ sơ KOL và tiến trình chiến dịch khi cập nhật.',
];

export const DEFAULT_RELEASE_HIGHLIGHTS_EN: readonly string[] = [
  'Upgraded 4K video rendering pipeline and cleaner audio sync on your ZAi Workstation.',
  'Live terminal update detection inside the War-Room Radar HUD and zai doctor.',
  'Preserves 100% of your BYOK keys, KOL profiles, and active campaign runs on update.',
];

export interface ZaiWorkstationBundleRelease {
  readonly bundleSha256: string;
  readonly bundleId16: string;
  readonly bundleShortHash: string;
  readonly canonicalCliSha256: string;
  readonly skillsManifestSha256: string;
  readonly cliVersion: string;
  readonly harnessProtocolVersion: string;
}

export interface EligibleMasterRecipient {
  readonly userId: string;
  readonly email: string;
  readonly name: string | null;
  readonly tier: 'MASTER' | 'ENTERPRISE';
}

export interface ZaiReleaseNotifyOptions {
  readonly mode: 'auto_cron' | 'admin_immediate';
  readonly dryRun?: boolean;
  readonly settleSec?: number;
  readonly cooldownSec?: number;
  readonly nowSec?: number;
  readonly originUrl?: string;
  readonly includeUnprovisionedSeats?: boolean;
  readonly includeEnterprise?: boolean;
  readonly highlightsVi?: readonly string[];
  readonly highlightsEn?: readonly string[];
  readonly releaseOverride?: ZaiWorkstationBundleRelease;
  readonly unsubscribeSecret?: string;
}

export interface ZaiReleaseNotifyResult {
  readonly ok: true;
  readonly dryRun: boolean;
  readonly action:
    | 'dry_run'
    | 'baseline_seeded'
    | 'unchanged'
    | 'settling'
    | 'cooldown'
    | 'broadcast_sent'
    | 'already_notified';
  readonly bundleSha256: string;
  readonly bundleId16: string;
  readonly bundleShortHash: string;
  readonly cliVersion: string;
  readonly harnessProtocolVersion: string;
  readonly enqueued: number;
  readonly eligibleCount?: number;
  readonly remainingSettleSec?: number;
  readonly remainingCooldownSec?: number;
  readonly recipientsPreview?: ReadonlyArray<{
    readonly userId: string;
    readonly maskedEmail: string;
    readonly tier: 'MASTER' | 'ENTERPRISE';
  }>;
  readonly flushSummary?: { readonly sent: number; readonly failed: number; readonly skipped: number };
}

const cliShaByOriginCache = new Map<string, string>();
const bundleReleaseByCommitOriginCache = new Map<string, ZaiWorkstationBundleRelease>();
let skillsManifestShaCache: string | null = null;

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function normalizeReleaseOriginUrl(originUrl?: string): string {
  const fallback = getDefaultPublicOrigin();
  if (!originUrl || !originUrl.trim()) return fallback;
  try {
    const parsed = new URL(originUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical public origin
  }
  return fallback;
}

export function getMemoizedZaiCliSha256ForOrigin(originUrl = 'https://aff.mekongmind.com'): string {
  const normalizedOrigin = normalizeReleaseOriginUrl(originUrl);
  const cached = cliShaByOriginCache.get(normalizedOrigin);
  if (cached) return cached;

  const cliScript = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: `${normalizedOrigin}/api/mcp`,
  });
  const hash = sha256Hex(cliScript);

  if (cliShaByOriginCache.size >= MAX_ORIGIN_CACHE_SIZE) {
    const oldestKey = cliShaByOriginCache.keys().next().value;
    if (oldestKey !== undefined) {
      cliShaByOriginCache.delete(oldestKey);
    }
  }
  cliShaByOriginCache.set(normalizedOrigin, hash);
  return hash;
}

export function getMemoizedZaiSkillsManifestSha256(): string {
  if (skillsManifestShaCache) return skillsManifestShaCache;
  skillsManifestShaCache = buildZaiSovereignSkillsManifest().manifestSha256;
  return skillsManifestShaCache;
}

export function resetZaiReleaseMemoCachesForTest(): void {
  cliShaByOriginCache.clear();
  bundleReleaseByCommitOriginCache.clear();
  skillsManifestShaCache = null;
}

export function computeZaiWorkstationBundleRelease(
  originUrl = 'https://aff.mekongmind.com',
): ZaiWorkstationBundleRelease {
  const normalizedOrigin = normalizeReleaseOriginUrl(originUrl);
  const commitSha = readRuntimeSecretVar('COMMIT_SHA');
  const cacheKey =
    commitSha && commitSha !== 'dev' ? `${commitSha}:${normalizedOrigin}` : null;

  if (cacheKey) {
    const cached = bundleReleaseByCommitOriginCache.get(cacheKey);
    if (cached) return cached;
  }

  const canonicalCliSha256 = getMemoizedZaiCliSha256ForOrigin(normalizedOrigin);
  const skillsManifestSha256 = getMemoizedZaiSkillsManifestSha256();
  const bundleSha256 = sha256Hex(`${canonicalCliSha256}:${skillsManifestSha256}`);

  const release: ZaiWorkstationBundleRelease = {
    bundleSha256,
    bundleId16: bundleSha256.slice(0, 16),
    bundleShortHash: bundleSha256.slice(0, 12),
    canonicalCliSha256,
    skillsManifestSha256,
    cliVersion: ZAI_MASTER_CLI_VERSION,
    harnessProtocolVersion: ZAI_HARNESS_PROTOCOL_VERSION,
  };

  if (cacheKey) {
    if (bundleReleaseByCommitOriginCache.size >= MAX_ORIGIN_CACHE_SIZE) {
      const oldestKey = bundleReleaseByCommitOriginCache.keys().next().value;
      if (oldestKey !== undefined) {
        bundleReleaseByCommitOriginCache.delete(oldestKey);
      }
    }
    bundleReleaseByCommitOriginCache.set(cacheKey, release);
  }

  return release;
}

export function sanitizeReleaseHighlights(
  lines: readonly string[] | undefined,
  fallbackLines: readonly string[],
): string[] {
  const cleaned: string[] = [];
  if (Array.isArray(lines)) {
    for (const raw of lines) {
      if (typeof raw !== 'string') continue;
      const sanitized = raw
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(STACK_TRACE_RE, '')
        .replace(INTERNAL_PATH_RE, '')
        .replace(SECRET_TOKEN_RE, '[redacted]')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .slice(0, MAX_HIGHLIGHT_LEN);
      if (sanitized.length >= 4) {
        cleaned.push(sanitized);
      }
      if (cleaned.length >= MAX_HIGHLIGHTS) break;
    }
  }
  return cleaned.length > 0 ? cleaned : [...fallbackLines].slice(0, MAX_HIGHLIGHTS);
}

function readRuntimeSecretVar(name: string): string | undefined {
  try {
    const directEnv = (globalThis as unknown as Record<string, Record<string, unknown> | undefined>).__env;
    const directVal = directEnv?.[name];
    if (typeof directVal === 'string' && directVal.trim().length > 0) return directVal.trim();

    const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    const cfVal = ctx?.env?.[name];
    if (typeof cfVal === 'string' && cfVal.trim().length > 0) return cfVal.trim();

    if (typeof process !== 'undefined' && typeof process.env?.[name] === 'string') {
      const procVal = process.env[name].trim();
      if (procVal.length > 0) return procVal;
    }
  } catch {
    // Ignore runtime lookup errors
  }
  return undefined;
}

export function resolveZaiReleaseUnsubscribeSecret(explicitSecret?: string): string | null {
  if (explicitSecret && explicitSecret.trim().length > 0) {
    return explicitSecret.trim();
  }
  return readRuntimeSecretVar('CRON_SECRET') ?? readRuntimeSecretVar('BETTER_AUTH_SECRET') ?? null;
}

export function signZaiReleaseUnsubscribeToken(userId: string, secret?: string): string | null {
  const trimmedUserId = userId.trim();
  const resolvedSecret = resolveZaiReleaseUnsubscribeSecret(secret);
  if (!trimmedUserId || !resolvedSecret) return null;
  return createHmac('sha256', resolvedSecret)
    .update(`${UNSUBSCRIBE_DOMAIN_PREFIX}${trimmedUserId}`, 'utf8')
    .digest('hex');
}

export function verifyZaiReleaseUnsubscribeToken(userId: string, sig: string, secret?: string): boolean {
  const trimmedUserId = userId.trim();
  const trimmedSig = sig.trim().toLowerCase();
  if (!trimmedUserId || !/^[0-9a-f]{64}$/.test(trimmedSig)) return false;

  const expected = signZaiReleaseUnsubscribeToken(trimmedUserId, secret);
  if (!expected) return false;

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(trimmedSig, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

export function buildZaiReleaseUnsubscribeUrl(
  userId: string,
  originUrl?: string,
  secret?: string,
): string | undefined {
  const sig = signZaiReleaseUnsubscribeToken(userId, secret);
  if (!sig) return undefined;
  const origin = normalizeReleaseOriginUrl(originUrl);
  return `${origin}/api/zai/release-alerts/unsubscribe?uid=${encodeURIComponent(userId)}&sig=${sig}`;
}

export function maskEmailForLog(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '***';
  const domain = trimmed.slice(atIdx + 1);
  return `${trimmed[0]}***@${domain}`;
}

interface CandidateRow {
  id: string;
  email: string;
  name: string | null;
  raw_tier: string | null;
}

export async function resolveEligibleMasterReleaseRecipients(
  db: D1Database,
  options: {
    readonly includeUnprovisionedSeats?: boolean;
    readonly includeEnterprise?: boolean;
    readonly nowIso?: string;
  } = {},
): Promise<EligibleMasterRecipient[]> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const requireKeyClause = options.includeUnprovisionedSeats
    ? ''
    : 'AND EXISTS (SELECT 1 FROM raas_user_api_keys k WHERE k.owner_id = u.id AND k.revoked_at IS NULL)';

  const sqlWithExpiry = `
    SELECT
      u.id,
      u.email,
      u.name,
      COALESCE(
        (SELECT COALESCE(s.tier, s.plan)
         FROM subscriptions s
         WHERE s.user_id = u.id AND s.status = 'active'
           AND (s.current_period_end IS NULL OR s.current_period_end > ?1)
         ORDER BY s.created_at DESC
         LIMIT 1),
        (SELECT COALESCE(s.tier, s.plan)
         FROM subscriptions s
         WHERE s.org_id IN (SELECT om.org_id FROM org_members om WHERE om.user_id = u.id)
           AND s.status = 'active' AND COALESCE(s.tier, s.plan) IS NOT NULL
           AND (s.current_period_end IS NULL OR s.current_period_end > ?1)
         ORDER BY s.created_at DESC
         LIMIT 1)
      ) AS raw_tier
    FROM user u
    WHERE u.email IS NOT NULL
      AND trim(u.email) != ''
      ${requireKeyClause}
      AND NOT EXISTS (
        SELECT 1 FROM lifecycle_email_log l
        WHERE l.user_id = u.id AND l.template = ?2
      )
  `;

  const sqlFallback = `
    SELECT
      u.id,
      u.email,
      u.name,
      COALESCE(
        (SELECT COALESCE(s.tier, s.plan)
         FROM subscriptions s
         WHERE s.user_id = u.id AND s.status = 'active'
         ORDER BY s.created_at DESC
         LIMIT 1),
        (SELECT COALESCE(s.tier, s.plan)
         FROM subscriptions s
         WHERE s.org_id IN (SELECT om.org_id FROM org_members om WHERE om.user_id = u.id)
           AND s.status = 'active' AND COALESCE(s.tier, s.plan) IS NOT NULL
         ORDER BY s.created_at DESC
         LIMIT 1)
      ) AS raw_tier
    FROM user u
    WHERE u.email IS NOT NULL
      AND trim(u.email) != ''
      ${requireKeyClause}
      AND NOT EXISTS (
        SELECT 1 FROM lifecycle_email_log l
        WHERE l.user_id = u.id AND l.template = ?1
      )
  `;

  let rows: CandidateRow[] = [];
  try {
    const res = await db
      .prepare(sqlWithExpiry)
      .bind(nowIso, ZAI_RELEASE_UNSUB_TEMPLATE)
      .all<CandidateRow>();
    rows = res.results ?? [];
  } catch (sqlErr) {
    if (!String(sqlErr).includes('current_period_end')) throw sqlErr;
    const res = await db
      .prepare(sqlFallback)
      .bind(ZAI_RELEASE_UNSUB_TEMPLATE)
      .all<CandidateRow>();
    rows = res.results ?? [];
  }

  const seenIds = new Set<string>();
  const eligible: EligibleMasterRecipient[] = [];

  for (const row of rows) {
    if (!row.id || !row.email || seenIds.has(row.id)) continue;
    const tier = normalizePlanToTier(row.raw_tier);
    const allowed = tier === 'MASTER' || (options.includeEnterprise === true && tier === 'ENTERPRISE');
    if (!allowed) continue;

    seenIds.add(row.id);
    eligible.push({
      userId: row.id,
      email: row.email.trim(),
      name: row.name,
      tier: tier as 'MASTER' | 'ENTERPRISE',
    });
  }

  return eligible;
}

interface CronStateRow {
  cron_name: string;
  last_run_at: number;
  last_status: string;
  last_error: string | null;
}

async function readCronStateRow(db: D1Database, cronName: string): Promise<CronStateRow | null> {
  return db
    .prepare('SELECT cron_name, last_run_at, last_status, last_error FROM cron_run_log WHERE cron_name = ?1')
    .bind(cronName)
    .first<CronStateRow>();
}

async function upsertCronStateRow(
  db: D1Database,
  cronName: string,
  status: string,
  bundleSha256: string,
  nowSec: number,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO cron_run_log (cron_name, last_run_at, last_status, last_error, run_count)
       VALUES (?1, ?2, ?3, ?4, 1)
       ON CONFLICT(cron_name) DO UPDATE SET
         last_run_at = excluded.last_run_at,
         last_status = excluded.last_status,
         last_error = excluded.last_error,
         run_count = cron_run_log.run_count + 1`,
    )
    .bind(cronName, nowSec, status, bundleSha256)
    .run();
}

type AutoCronGateOutcome =
  | { readonly proceed: true }
  | {
      readonly proceed: false;
      readonly action: 'baseline_seeded' | 'unchanged' | 'settling' | 'cooldown';
      readonly remainingSettleSec?: number;
      readonly remainingCooldownSec?: number;
    };

async function evaluateAutoCronGate(
  db: D1Database,
  release: ZaiWorkstationBundleRelease,
  nowSec: number,
  settleSec: number,
  cooldownSec: number,
): Promise<AutoCronGateOutcome> {
  const [announced, candidate] = await Promise.all([
    readCronStateRow(db, ZAI_RELEASE_ANNOUNCED_CRON_NAME),
    readCronStateRow(db, ZAI_RELEASE_CANDIDATE_CRON_NAME),
  ]);

  if (!announced) {
    await upsertCronStateRow(db, ZAI_RELEASE_CANDIDATE_CRON_NAME, 'seen', release.bundleSha256, nowSec);
    await upsertCronStateRow(db, ZAI_RELEASE_ANNOUNCED_CRON_NAME, 'announced', release.bundleSha256, nowSec);
    logger.info('[ZaiReleaseNotify] Cold-start baseline seeded', { bundleShortHash: release.bundleShortHash });
    return { proceed: false, action: 'baseline_seeded' };
  }

  if (announced.last_error === release.bundleSha256) {
    return { proceed: false, action: 'unchanged' };
  }

  if (!candidate || candidate.last_error !== release.bundleSha256) {
    await upsertCronStateRow(db, ZAI_RELEASE_CANDIDATE_CRON_NAME, 'seen', release.bundleSha256, nowSec);
    return { proceed: false, action: 'settling', remainingSettleSec: settleSec };
  }

  const elapsedSettle = Math.max(0, nowSec - candidate.last_run_at);
  if (elapsedSettle < settleSec) {
    return { proceed: false, action: 'settling', remainingSettleSec: settleSec - elapsedSettle };
  }

  const elapsedCooldown = Math.max(0, nowSec - announced.last_run_at);
  if (elapsedCooldown < cooldownSec) {
    return { proceed: false, action: 'cooldown', remainingCooldownSec: cooldownSec - elapsedCooldown };
  }

  return { proceed: true };
}

async function enqueueReleaseEmailsForRecipients(
  db: D1Database,
  recipients: readonly EligibleMasterRecipient[],
  release: ZaiWorkstationBundleRelease,
  nowSec: number,
  originUrl: string,
  highlightsVi: readonly string[],
  highlightsEn: readonly string[],
  unsubscribeSecret?: string,
): Promise<number> {
  const templateLogKey = `zai-cli-update:${release.bundleId16}`;
  let enqueued = 0;

  for (const recipient of recipients) {
    const logResult = await db
      .prepare(
        `INSERT OR IGNORE INTO lifecycle_email_log (user_id, template, sent_at)
         VALUES (?1, ?2, ?3)`,
      )
      .bind(recipient.userId, templateLogKey, nowSec)
      .run();

    const insertedChanges = (logResult as { meta?: { changes?: number } })?.meta?.changes;
    if (insertedChanges === 0) continue;

    const unsubscribeUrl = buildZaiReleaseUnsubscribeUrl(recipient.userId, originUrl, unsubscribeSecret);
    await enqueueWelcomeEmail(db, {
      paymentId: `zai_update_${recipient.userId}_${release.bundleId16}`,
      toEmail: recipient.email,
      template: 'zai-cli-update',
      payload: {
        ownerFullName: recipient.name?.trim() || 'MASTER Operator',
        cliVersion: release.cliVersion,
        bundleShortHash: release.bundleShortHash,
        highlightsVi,
        highlightsEn,
        ...(unsubscribeUrl ? { unsubscribeUrl } : {}),
        locale: 'vi',
      },
    });
    enqueued++;
  }

  return enqueued;
}

export async function evaluateAndDispatchZaiReleaseNotification(
  db: D1Database,
  options: ZaiReleaseNotifyOptions,
): Promise<ZaiReleaseNotifyResult> {
  const originUrl = normalizeReleaseOriginUrl(options.originUrl);
  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  const settleSec = options.settleSec ?? DEFAULT_ZAI_RELEASE_SETTLE_SEC;
  const cooldownSec = options.cooldownSec ?? DEFAULT_ZAI_RELEASE_COOLDOWN_SEC;
  const release = options.releaseOverride ?? computeZaiWorkstationBundleRelease(originUrl);

  const baseMeta = {
    ok: true as const,
    dryRun: Boolean(options.dryRun),
    bundleSha256: release.bundleSha256,
    bundleId16: release.bundleId16,
    bundleShortHash: release.bundleShortHash,
    cliVersion: release.cliVersion,
    harnessProtocolVersion: release.harnessProtocolVersion,
  };

  if (options.dryRun) {
    const recipients = await resolveEligibleMasterReleaseRecipients(db, {
      includeUnprovisionedSeats: options.includeUnprovisionedSeats,
      includeEnterprise: options.includeEnterprise,
      nowIso: new Date(nowSec * 1000).toISOString(),
    });
    return {
      ...baseMeta,
      action: 'dry_run',
      enqueued: 0,
      eligibleCount: recipients.length,
      recipientsPreview: recipients.map((r) => ({
        userId: r.userId,
        maskedEmail: maskEmailForLog(r.email),
        tier: r.tier,
      })),
    };
  }

  if (options.mode === 'auto_cron') {
    const gate = await evaluateAutoCronGate(db, release, nowSec, settleSec, cooldownSec);
    if (!gate.proceed) {
      return {
        ...baseMeta,
        action: gate.action,
        ...(gate.remainingSettleSec !== undefined ? { remainingSettleSec: gate.remainingSettleSec } : {}),
        ...(gate.remainingCooldownSec !== undefined ? { remainingCooldownSec: gate.remainingCooldownSec } : {}),
        enqueued: 0,
      };
    }
  }

  const recipients = await resolveEligibleMasterReleaseRecipients(db, {
    includeUnprovisionedSeats: options.includeUnprovisionedSeats,
    includeEnterprise: options.includeEnterprise,
    nowIso: new Date(nowSec * 1000).toISOString(),
  });

  const highlightsVi = sanitizeReleaseHighlights(options.highlightsVi, DEFAULT_RELEASE_HIGHLIGHTS_VI);
  const highlightsEn = sanitizeReleaseHighlights(options.highlightsEn, DEFAULT_RELEASE_HIGHLIGHTS_EN);
  const enqueued = await enqueueReleaseEmailsForRecipients(
    db,
    recipients,
    release,
    nowSec,
    originUrl,
    highlightsVi,
    highlightsEn,
    options.unsubscribeSecret,
  );

  await upsertCronStateRow(db, ZAI_RELEASE_CANDIDATE_CRON_NAME, 'seen', release.bundleSha256, nowSec);
  await upsertCronStateRow(db, ZAI_RELEASE_ANNOUNCED_CRON_NAME, 'announced', release.bundleSha256, nowSec);

  const flushSummary = enqueued > 0 ? await flushOutbox(db) : { sent: 0, failed: 0, skipped: 0 };

  logger.info('[ZaiReleaseNotify] Release dispatch completed', {
    mode: options.mode,
    bundleShortHash: release.bundleShortHash,
    eligibleCount: recipients.length,
    enqueued,
    sent: flushSummary.sent,
    failed: flushSummary.failed,
  });

  return {
    ...baseMeta,
    action: enqueued > 0 ? 'broadcast_sent' : 'already_notified',
    eligibleCount: recipients.length,
    enqueued,
    flushSummary,
  };
}
