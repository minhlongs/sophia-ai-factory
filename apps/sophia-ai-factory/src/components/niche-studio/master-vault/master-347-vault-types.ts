/**
 * MASTER 347-Deal Intelligence Vault Explorer — Contract DTOs & Pure Helpers
 *
 * Clean parallel contract decoupled from W49-C server action types.
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant.
 *
 * @module components/niche-studio/master-vault/master-347-vault-types
 */

import type { ZaiDirectBrandNetworkSlug, ZaiNetworkSlug, ZaiRadarDeal } from '@/tree/affiliate/zai-radar';

export type MasterSourceSheet =
  | 'firstpromoter_top100'
  | 'rewardful_top100'
  | 'inhouse_top147';

export type MasterAuditBucket =
  | 'PRIORITY'
  | 'TEST'
  | 'RESEARCH'
  | 'REJECT'
  | 'POLICY_BLOCKED'
  | 'MANUAL_SNAPSHOT'
  | 'UNREACHABLE';

export type MasterVaultFilterBucket =
  | 'ALL'
  | 'PRIORITY'
  | 'TEST'
  | 'RESEARCH'
  | 'DRIFT'
  | 'MANUAL_SNAPSHOT'
  | 'REJECT_BLOCKED';

export type MasterVaultSortKey =
  | 'ev_desc'
  | 'score_desc'
  | 'commission_desc'
  | 'drift_recent';

export interface MasterCatalogItemDto {
  readonly rowIndex?: number;
  readonly slug: string;
  readonly brandName: string;
  readonly domain: string;
  readonly sourceSheet: MasterSourceSheet;
  readonly auditBucket: MasterAuditBucket;
  readonly decision: 'PRIORITY' | 'TEST' | 'RESEARCH' | 'REJECT';
  readonly weightedScore: number;
  readonly platform: string;
  readonly commissionSummary: string;
  readonly commissionRatePct: number | null;
  readonly cookieDays: number | null;
  readonly evBearUsd: number;
  readonly evBaseUsd: number;
  readonly evBullUsd: number;
  readonly programUrl: string;
  readonly evidenceUrl?: string;
  readonly hasPolicyDrift: boolean;
  readonly driftSummary?: string | null;
  readonly blockOrSnapshotReason?: string | null;
  readonly lastVerifiedAtIso: string;
  readonly evidenceSha256?: string | null;
  readonly radarDeal?: ZaiRadarDeal | null;
}

export interface MasterPolicyHistoryEventDto {
  readonly id: string;
  readonly domain: string;
  readonly brandName: string;
  readonly detectedAtIso: string;
  readonly detectedBy: string;
  readonly verdict: string;
  readonly isCritical: boolean;
  readonly previousDecision?: string | null;
  readonly newDecision?: string | null;
  readonly previousRatePct?: number | null;
  readonly newRatePct?: number | null;
  readonly previousCookieDays?: number | null;
  readonly newCookieDays?: number | null;
  readonly summaryVi?: string;
  readonly summaryEn?: string;
  readonly summary?: string;
  readonly evidenceUrl?: string | null;
  readonly previousSha256?: string | null;
  readonly currentSha256?: string | null;
}

export interface MasterVault347PayloadDto {
  readonly unlocked: boolean;
  readonly userTier?: string;
  readonly totalAudited: number;
  readonly cohortCounts?: Record<string, number>;
  readonly bucketCounts?: Record<string, number>;
  readonly items?: readonly MasterCatalogItemDto[];
  readonly policyHistory?: readonly MasterPolicyHistoryEventDto[];
  readonly lastSweepAtIso?: string | null;
}

export interface ReauditMasterDealResponseDto {
  readonly success: boolean;
  readonly data?: {
    readonly updatedItem?: MasterCatalogItemDto;
    readonly newEvent?: MasterPolicyHistoryEventDto | null;
    readonly policyHistoryForDomain?: readonly MasterPolicyHistoryEventDto[];
  };
  readonly error?: string;
}

export type ReauditMasterDealFn = (input: {
  readonly domainOrSlug: string;
}) => Promise<ReauditMasterDealResponseDto>;

export function normalizeMasterDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
}

export function isMasterItemBlockedForStudio(item: MasterCatalogItemDto): boolean {
  return (
    item.auditBucket === 'POLICY_BLOCKED' ||
    item.auditBucket === 'REJECT' ||
    item.auditBucket === 'UNREACHABLE' ||
    item.decision === 'REJECT'
  );
}

export function isMasterItemLoadableInStudio(item: MasterCatalogItemDto): boolean {
  if (isMasterItemBlockedForStudio(item)) return false;
  return item.decision === 'PRIORITY' || item.decision === 'TEST' || item.decision === 'RESEARCH';
}

export function hasMasterItemPolicyDrift(
  item: MasterCatalogItemDto,
  domainEvents: readonly MasterPolicyHistoryEventDto[],
): boolean {
  return item.hasPolicyDrift || domainEvents.length > 0;
}

export function formatSafeHttpsUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https:\/\//i.test(trimmed) ? trimmed : null;
}

export function formatShortSha256(sha?: string | null): string | null {
  if (!sha) return null;
  const cleaned = sha.trim();
  if (!cleaned) return null;
  return cleaned.length > 12 ? cleaned.slice(0, 12) : cleaned;
}

export function formatMasterUsd(amount: number): string {
  if (!Number.isFinite(amount)) return '$0';
  return `$${amount.toFixed(amount >= 100 ? 0 : 2)}`;
}

function resolveNetworkSlug(platform: string, sourceSheet: MasterSourceSheet): ZaiNetworkSlug {
  const normalized = platform.trim().toLowerCase();
  const directSet: ReadonlySet<string> = new Set<ZaiDirectBrandNetworkSlug>([
    'direct',
    'firstpromoter',
    'rewardful',
    'tolt',
    'promotekit',
  ]);
  if (directSet.has(normalized)) {
    return normalized as ZaiDirectBrandNetworkSlug;
  }
  if (sourceSheet === 'firstpromoter_top100') return 'firstpromoter';
  if (sourceSheet === 'rewardful_top100') return 'rewardful';
  return 'direct';
}

export function convertMasterCatalogItemToRadarDeal(item: MasterCatalogItemDto): ZaiRadarDeal {
  if (item.radarDeal) {
    return item.radarDeal;
  }
  const safeDomain = normalizeMasterDomain(item.domain) || item.slug;
  const safeProgramUrl = formatSafeHttpsUrl(item.programUrl) ?? `https://${safeDomain}`;
  const safeEvidenceUrl = formatSafeHttpsUrl(item.evidenceUrl) ?? safeProgramUrl;
  const vanitySlug = item.slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 10) || 'SAAS';
  const ratePct = item.commissionRatePct ?? 25;
  const cookieDays = item.cookieDays ?? 30;

  return {
    slug: item.slug,
    brandName: item.brandName,
    domain: safeDomain,
    productUrl: `https://${safeDomain}`,
    programUrl: safeProgramUrl,
    network: resolveNetworkSlug(item.platform, item.sourceSheet),
    fingerprintState: 'confirmed_active_integration',
    commissionTerms: item.commissionSummary,
    commissionRatePct: ratePct,
    recurringMonths: 12,
    productPriceUsd: 49,
    estimatedCommissionUsd: Number(((49 * ratePct) / 100).toFixed(2)),
    cookieDays,
    freeTrialDays: 14,
    evBearUsd: item.evBearUsd,
    evBaseUsd: item.evBaseUsd,
    evBullUsd: item.evBullUsd,
    weightedScore: item.weightedScore,
    decision: item.decision,
    hardRejectReason: isMasterItemBlockedForStudio(item)
      ? (item.blockOrSnapshotReason ?? item.auditBucket)
      : null,
    evidenceUrl: safeEvidenceUrl,
    evidenceCapturedAtIso: item.lastVerifiedAtIso,
    recommendedVanityCoupon: `SOPHIA${vanitySlug}`,
    hookAngleVi: `So sánh thực tế ${item.brandName} (${item.commissionSummary}) — trực tiếp hãng, tự rút $ tại cổng SaaS.`,
    hookAngleEn: `Hands-on ${item.brandName} breakdown (${item.commissionSummary}) — direct-brand SaaS partner payout.`,
    settlementModel: isMasterItemBlockedForStudio(item)
      ? 'intermediary_marketplace_blocked'
      : 'brand_direct_to_creator',
    payoutCustodyMode: 'reconciliation_only_self_withdraw_on_saas',
    directWithdrawalPortalUrl: safeProgramUrl,
  };
}
