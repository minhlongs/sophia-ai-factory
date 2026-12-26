/**
 * Server Actions for ZAi Sovereign Command Cockpit — Real D1 Readiness & Tier-Gated Deal Snapshot
 *
 * Layer: forest/actions
 * @module forest/actions/zai-sovereign-cockpit-actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1, type D1Database } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import type { Tier } from '@/seed/types';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { listApiKeys } from '@/forest/api-keys/d1-store';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent';
import { normalizeOperatorHandle } from '@/tree/mcp-video-agent/mcp-inspiration-gallery';
import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  ZAI_VERIFIED_DEALS,
  getHydratedMaster347Catalog,
  type ZaiMaster347CatalogItem,
  type ZaiMasterAuditBucket,
  type ZaiPolicyChangeHistoryEvent,
} from '@/tree/affiliate/zai-radar';

export type ZaiCockpitDealBucket =
  | 'PRIORITY'
  | 'TEST'
  | 'RESEARCH'
  | 'POLICY_DRIFT'
  | 'VERIFIED_CORE';

export interface ZaiCockpitSelectableDeal {
  readonly slug: string;
  readonly domain: string;
  readonly brandName: string;
  readonly network: string;
  readonly bucket: ZaiCockpitDealBucket;
  readonly commissionRatePct: number | null;
  readonly isRecurring: boolean;
  readonly cookieDays: number | null;
  readonly freeTrialDays: number | null;
  readonly baseEvUsd: number | null;
  readonly weightedScore: number | null;
  readonly hasPolicyDrift: boolean;
  readonly policyDriftSummaryVi: string | null;
  readonly policyDriftSummaryEn: string | null;
}

export interface ZaiConnectedSocialChannel {
  readonly provider: string;
  readonly displayName: string | null;
}

export interface ZaiCockpitDealVaultSummary {
  readonly totalAudited: 347;
  readonly masterUnlocked: boolean;
  readonly priorityCount: number;
  readonly policyDriftCount: number;
  readonly selectableCount: number;
}

export interface ZaiSovereignCockpitSnapshot {
  readonly userTier: Tier;
  readonly isSovereignTier: boolean;
  readonly isMasterTier: boolean;
  readonly operatorHandle: string;
  readonly mcpToolsOnlineCount: number;
  readonly activeApiKeyCount: number;
  readonly latestApiKeyPrefix: string | null;
  readonly validatedByokProviders: readonly string[];
  readonly hasFalByokReady: boolean;
  readonly connectedSocialChannels: readonly ZaiConnectedSocialChannel[];
  readonly dealVaultSummary: ZaiCockpitDealVaultSummary;
  readonly selectableDeals: readonly ZaiCockpitSelectableDeal[];
}

export interface ZaiSovereignCockpitActionResponse<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
  readonly code?: string;
}

const MAX_MASTER_SELECTABLE_DEALS = 120;
const LOCKED_VAULT_PRIORITY_COUNT = 10;
const LOCKED_VAULT_POLICY_DRIFT_COUNT = 43;

const BLOCKED_INTERMEDIARY_SET: ReadonlySet<string> = new Set(BLOCKED_INTERMEDIARY_NETWORKS);
const EXCLUDED_MASTER_BUCKETS: ReadonlySet<ZaiMasterAuditBucket> = new Set([
  'REJECT',
  'POLICY_BLOCKED',
  'MANUAL_SNAPSHOT',
  'UNREACHABLE',
]);

const BUCKET_SORT_ORDER: Readonly<Record<ZaiCockpitDealBucket, number>> = {
  PRIORITY: 0,
  TEST: 1,
  POLICY_DRIFT: 2,
  RESEARCH: 3,
  VERIFIED_CORE: 4,
};

function normalizeDomainKey(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  );
}

function isIntermediaryPlatform(platform: string): boolean {
  const normalized = platform.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return BLOCKED_INTERMEDIARY_SET.has(normalized);
}

async function loadActiveApiKeyTelemetry(
  db: D1Database | null,
  userId: string,
): Promise<{ activeApiKeyCount: number; latestApiKeyPrefix: string | null }> {
  if (!db) return { activeApiKeyCount: 0, latestApiKeyPrefix: null };
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const keys = await listApiKeys(db, userId);
    const activeKeys = keys.filter(
      (k) => k.revokedAt === null && (k.expiresAt === null || k.expiresAt > nowSec),
    );
    return {
      activeApiKeyCount: activeKeys.length,
      latestApiKeyPrefix: activeKeys[0]?.prefix ?? null,
    };
  } catch {
    return { activeApiKeyCount: 0, latestApiKeyPrefix: null };
  }
}

async function loadValidatedByokProviders(
  db: D1Database | null,
  userId: string,
): Promise<readonly string[]> {
  if (!db) return [];
  try {
    const result = await db
      .prepare('SELECT provider FROM user_api_keys WHERE user_id = ?1 ORDER BY provider ASC')
      .bind(userId)
      .all<{ provider?: string | null }>();
    const seen = new Set<string>();
    const providers: string[] = [];
    for (const row of result.results ?? []) {
      const normalized = typeof row.provider === 'string' ? row.provider.trim().toLowerCase() : '';
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        providers.push(normalized);
      }
    }
    return providers;
  } catch {
    return [];
  }
}

interface PublishingChannelRow {
  provider?: string | null;
  display_name?: string | null;
}

function normalizeConnectedSocialChannels(
  rows: readonly PublishingChannelRow[],
): readonly ZaiConnectedSocialChannel[] {
  const seen = new Set<string>();
  const channels: ZaiConnectedSocialChannel[] = [];
  for (const row of rows) {
    const provider = typeof row.provider === 'string' ? row.provider.trim().toLowerCase() : '';
    if (!provider) continue;
    const displayName = typeof row.display_name === 'string' ? row.display_name : null;
    const dedupeKey = `${provider}::${displayName ?? ''}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    channels.push({ provider, displayName });
  }
  return channels;
}

async function loadConnectedSocialChannels(
  db: D1Database | null,
  userId: string,
): Promise<readonly ZaiConnectedSocialChannel[]> {
  if (!db) return [];
  try {
    const result = await db
      .prepare(
        `SELECT provider, display_name
         FROM publishing_channels
         WHERE status = 'active'
           AND (user_id = ?1 OR tenant_id = ?1 OR tenant_id IN (SELECT org_id FROM org_members WHERE user_id = ?1))
         ORDER BY provider ASC, updated_at DESC`,
      )
      .bind(userId)
      .all<PublishingChannelRow>();
    return normalizeConnectedSocialChannels(result.results ?? []);
  } catch {
    try {
      const fallbackResult = await db
        .prepare(
          "SELECT provider, display_name FROM publishing_channels WHERE user_id = ?1 AND status = 'active' ORDER BY provider ASC",
        )
        .bind(userId)
        .all<PublishingChannelRow>();
      return normalizeConnectedSocialChannels(fallbackResult.results ?? []);
    } catch {
      return [];
    }
  }
}

function mapVerifiedCoreDeals(): readonly ZaiCockpitSelectableDeal[] {
  return ZAI_VERIFIED_DEALS.map((deal) => ({
    slug: deal.slug,
    domain: deal.domain,
    brandName: deal.brandName,
    network: deal.network,
    bucket: 'VERIFIED_CORE' as const,
    commissionRatePct: deal.commissionRatePct,
    isRecurring: deal.recurringMonths > 1,
    cookieDays: deal.cookieDays,
    freeTrialDays: deal.freeTrialDays,
    baseEvUsd: deal.evBaseUsd,
    weightedScore: deal.weightedScore,
    hasPolicyDrift: false,
    policyDriftSummaryVi: null,
    policyDriftSummaryEn: null,
  }));
}

function buildLatestDriftByDomain(
  policyHistory: readonly ZaiPolicyChangeHistoryEvent[],
): ReadonlyMap<string, ZaiPolicyChangeHistoryEvent> {
  const byDomain = new Map<string, ZaiPolicyChangeHistoryEvent>();
  for (const evt of policyHistory) {
    const key = normalizeDomainKey(evt.domain);
    if (key && !byDomain.has(key)) {
      byDomain.set(key, evt);
    }
  }
  return byDomain;
}

function toMasterSelectableDeal(
  item: ZaiMaster347CatalogItem,
  latestDrift: ZaiPolicyChangeHistoryEvent | undefined,
): ZaiCockpitSelectableDeal {
  const hasPolicyDrift = item.hasPolicyDrift || latestDrift !== undefined;
  const bucket: ZaiCockpitDealBucket =
    item.auditBucket === 'PRIORITY'
      ? 'PRIORITY'
      : hasPolicyDrift
        ? 'POLICY_DRIFT'
        : item.auditBucket === 'TEST'
          ? 'TEST'
          : 'RESEARCH';

  return {
    slug: item.slug,
    domain: item.domain,
    brandName: item.brandName,
    network: item.platform,
    bucket,
    commissionRatePct: item.commissionRatePct,
    isRecurring: /recurring/i.test(item.commissionSummary),
    cookieDays: item.cookieDays,
    freeTrialDays: null,
    baseEvUsd: item.evBaseUsd,
    weightedScore: item.weightedScore,
    hasPolicyDrift,
    policyDriftSummaryVi: latestDrift?.summaryVi ?? item.driftSummary ?? null,
    policyDriftSummaryEn: latestDrift?.summaryEn ?? item.driftSummary ?? null,
  };
}

function buildMasterSelectableDeals(
  items: readonly ZaiMaster347CatalogItem[],
  policyHistory: readonly ZaiPolicyChangeHistoryEvent[],
): readonly ZaiCockpitSelectableDeal[] {
  const driftByDomain = buildLatestDriftByDomain(policyHistory);
  return items
    .filter(
      (item) =>
        !EXCLUDED_MASTER_BUCKETS.has(item.auditBucket) && !isIntermediaryPlatform(item.platform),
    )
    .map((item) => toMasterSelectableDeal(item, driftByDomain.get(normalizeDomainKey(item.domain))))
    .sort((a, b) => {
      const bucketDiff = BUCKET_SORT_ORDER[a.bucket] - BUCKET_SORT_ORDER[b.bucket];
      if (bucketDiff !== 0) return bucketDiff;
      const scoreDiff = (b.weightedScore ?? 0) - (a.weightedScore ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      const evDiff = (b.baseEvUsd ?? 0) - (a.baseEvUsd ?? 0);
      if (evDiff !== 0) return evDiff;
      return a.slug.localeCompare(b.slug);
    })
    .slice(0, MAX_MASTER_SELECTABLE_DEALS);
}

/**
 * Load real D1 readiness telemetry and tier-gated ZAi deal options for the
 * Sovereign Command Cockpit. Non-MASTER callers never receive 347-vault items
 * or policy history strings over the wire.
 */
export async function getZaiSovereignCockpitSnapshotAction(): Promise<
  ZaiSovereignCockpitActionResponse<ZaiSovereignCockpitSnapshot>
> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: 'Unauthorized: authentication required',
        code: 'UNAUTHORIZED',
      };
    }

    const db = await getD1();
    const [userTier, apiKeyTelemetry, validatedByokProviders, rawConnectedSocialChannels] =
      await Promise.all([
        getUserTier(user.id),
        loadActiveApiKeyTelemetry(db, user.id),
        loadValidatedByokProviders(db, user.id),
        loadConnectedSocialChannels(db, user.id),
      ]);

    const connectedSocialChannels: readonly ZaiConnectedSocialChannel[] =
      validatedByokProviders.includes('social_relay') &&
      !rawConnectedSocialChannels.some((ch) => ch.provider === 'social_relay')
        ? [
            ...rawConnectedSocialChannels,
            { provider: 'social_relay', displayName: '1-Key Social Relay' },
          ]
        : rawConnectedSocialChannels;

    const isMasterTier = userTier === 'MASTER';
    const isSovereignTier = userTier === 'MASTER' || userTier === 'ENTERPRISE';
    const hasFalByokReady =
      validatedByokProviders.includes('fal-ai') || validatedByokProviders.includes('fal');

    let selectableDeals: readonly ZaiCockpitSelectableDeal[];
    let dealVaultSummary: ZaiCockpitDealVaultSummary;

    if (isMasterTier) {
      const hydrated = await getHydratedMaster347Catalog(db);
      selectableDeals = buildMasterSelectableDeals(hydrated.items, hydrated.policyHistory);
      const driftedItemsCount = hydrated.items.filter((item) => item.hasPolicyDrift).length;
      dealVaultSummary = {
        totalAudited: 347,
        masterUnlocked: true,
        priorityCount: hydrated.bucketCounts.PRIORITY ?? 0,
        policyDriftCount: Math.max(driftedItemsCount, hydrated.policyHistory.length),
        selectableCount: selectableDeals.length,
      };
    } else {
      selectableDeals = mapVerifiedCoreDeals();
      dealVaultSummary = {
        totalAudited: 347,
        masterUnlocked: false,
        priorityCount: LOCKED_VAULT_PRIORITY_COUNT,
        policyDriftCount: LOCKED_VAULT_POLICY_DRIFT_COUNT,
        selectableCount: selectableDeals.length,
      };
    }

    return {
      success: true,
      data: {
        userTier,
        isSovereignTier,
        isMasterTier,
        operatorHandle: normalizeOperatorHandle(user.email),
        mcpToolsOnlineCount: SOPHIA_MCP_TOOL_NAMES.length,
        activeApiKeyCount: apiKeyTelemetry.activeApiKeyCount,
        latestApiKeyPrefix: apiKeyTelemetry.latestApiKeyPrefix,
        validatedByokProviders,
        hasFalByokReady,
        connectedSocialChannels,
        dealVaultSummary,
        selectableDeals,
      },
    };
  } catch (err: unknown) {
    logger.error('getZaiSovereignCockpitSnapshotAction failed', {
      error: toError(err).message,
    });
    return {
      success: false,
      error: 'Failed to load ZAi Sovereign Cockpit snapshot',
      code: 'INTERNAL_ERROR',
    };
  }
}
