/**
 * MASTER 347-Deal Intelligence Vault Explorer
 *
 * Executive-grade DS-MKT-01 explorer inside ZaiDealRadarPanel for MASTER operators:
 * - Visual 6-bucket action matrix with live counts (Google Sans Flex tabular-nums)
 * - 3-sheet source cohort filter (FirstPromoter Top 100 / Rewardful Top 100 / In-House Direct Top 147)
 * - Instant search, multi-criteria sort, fast 12/page pagination
 * - 1-click Live Re-verify (4-state Idle/Loading/Success/Error) updating cards & policy history in-place
 * - Policy Change History Timeline Drawer (per-deal + global recent policy changes feed)
 * - 1-Click Load into Sun Tzu Video Studio (fail-closed disabled on POLICY_BLOCKED/REJECT/UNREACHABLE)
 *
 * @module components/niche-studio/master-vault/master-347-vault-explorer
 */

'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Lock, Search, Sparkles } from 'lucide-react';
import type { ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import {
  convertMasterCatalogItemToRadarDeal,
  hasMasterItemPolicyDrift,
  isMasterItemBlockedForStudio,
  isPassiveComplianceStopResponse,
  normalizeMasterDomain,
  type MasterCatalogItemDto,
  type MasterPolicyHistoryEventDto,
  type MasterSourceSheet,
  type MasterVault347PayloadDto,
  type MasterVaultFilterBucket,
  type MasterVaultSortKey,
  type ReauditMasterDealFn,
} from './master-347-vault-types';
import { MASTER_VAULT_COPY } from './master-vault-copy';
import {
  MasterDealPolicyHistoryDrawer,
  type PolicyHistoryDrawerMode,
} from './master-deal-policy-history-drawer';
import { MasterVaultDealCard, type MasterReauditCardState } from './master-vault-deal-card';

const PAGE_SIZE = 12;

const SIX_BUCKET_ORDER: readonly Exclude<MasterVaultFilterBucket, 'ALL'>[] = [
  'PRIORITY',
  'TEST',
  'RESEARCH',
  'DRIFT',
  'MANUAL_SNAPSHOT',
  'REJECT_BLOCKED',
];

const COHORT_ORDER: readonly ('ALL' | MasterSourceSheet)[] = [
  'ALL',
  'firstpromoter_top100',
  'rewardful_top100',
  'inhouse_top147',
];

function mergePolicyEvents(
  existing: readonly MasterPolicyHistoryEventDto[],
  incoming: readonly MasterPolicyHistoryEventDto[],
): MasterPolicyHistoryEventDto[] {
  const map = new Map<string, MasterPolicyHistoryEventDto>();
  for (const event of incoming) {
    map.set(event.id, event);
  }
  for (const event of existing) {
    if (!map.has(event.id)) {
      map.set(event.id, event);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.detectedAtIso.localeCompare(a.detectedAtIso),
  );
}

function matchesBucket(
  item: MasterCatalogItemDto,
  bucket: MasterVaultFilterBucket,
  eventsByDomain: ReadonlyMap<string, readonly MasterPolicyHistoryEventDto[]>,
): boolean {
  if (bucket === 'ALL') return true;
  if (bucket === 'PRIORITY') return item.auditBucket === 'PRIORITY';
  if (bucket === 'TEST') return item.auditBucket === 'TEST';
  if (bucket === 'RESEARCH') return item.auditBucket === 'RESEARCH';
  if (bucket === 'MANUAL_SNAPSHOT') return item.auditBucket === 'MANUAL_SNAPSHOT';
  if (bucket === 'REJECT_BLOCKED') return isMasterItemBlockedForStudio(item);
  const domainKey = normalizeMasterDomain(item.domain);
  return hasMasterItemPolicyDrift(item, eventsByDomain.get(domainKey) ?? []);
}

function computeLatestEventIso(
  item: MasterCatalogItemDto,
  eventsByDomain: ReadonlyMap<string, readonly MasterPolicyHistoryEventDto[]>,
): string {
  const events = eventsByDomain.get(normalizeMasterDomain(item.domain));
  if (events && events.length > 0) {
    return events[0].detectedAtIso;
  }
  return item.hasPolicyDrift ? item.lastVerifiedAtIso : '';
}

function computeBucketCounts(
  items: readonly MasterCatalogItemDto[],
  eventsByDomain: ReadonlyMap<string, readonly MasterPolicyHistoryEventDto[]>,
): Record<MasterVaultFilterBucket, number> {
  const counts: Record<MasterVaultFilterBucket, number> = {
    ALL: items.length,
    PRIORITY: 0,
    TEST: 0,
    RESEARCH: 0,
    DRIFT: 0,
    MANUAL_SNAPSHOT: 0,
    REJECT_BLOCKED: 0,
  };
  for (const item of items) {
    if (item.auditBucket === 'PRIORITY') counts.PRIORITY += 1;
    if (item.auditBucket === 'TEST') counts.TEST += 1;
    if (item.auditBucket === 'RESEARCH') counts.RESEARCH += 1;
    if (item.auditBucket === 'MANUAL_SNAPSHOT') counts.MANUAL_SNAPSHOT += 1;
    if (isMasterItemBlockedForStudio(item)) counts.REJECT_BLOCKED += 1;
    const domainKey = normalizeMasterDomain(item.domain);
    if (hasMasterItemPolicyDrift(item, eventsByDomain.get(domainKey) ?? [])) {
      counts.DRIFT += 1;
    }
  }
  return counts;
}

function filterAndSortMasterItems(params: {
  readonly items: readonly MasterCatalogItemDto[];
  readonly activeBucket: MasterVaultFilterBucket;
  readonly activeCohort: 'ALL' | MasterSourceSheet;
  readonly searchQuery: string;
  readonly sortBy: MasterVaultSortKey;
  readonly eventsByDomain: ReadonlyMap<string, readonly MasterPolicyHistoryEventDto[]>;
}): MasterCatalogItemDto[] {
  const query = params.searchQuery.trim().toLowerCase();
  const filtered = params.items.filter((item) => {
    if (params.activeCohort !== 'ALL' && item.sourceSheet !== params.activeCohort) return false;
    if (!matchesBucket(item, params.activeBucket, params.eventsByDomain)) return false;
    if (!query) return true;
    const haystack = [
      item.brandName,
      item.domain,
      item.commissionSummary,
      item.platform,
      item.driftSummary ?? '',
      item.blockOrSnapshotReason ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  return [...filtered].sort((a, b) => {
    if (params.sortBy === 'score_desc') {
      return b.weightedScore - a.weightedScore || b.evBaseUsd - a.evBaseUsd;
    }
    if (params.sortBy === 'commission_desc') {
      return (b.commissionRatePct ?? -1) - (a.commissionRatePct ?? -1) || b.evBaseUsd - a.evBaseUsd;
    }
    if (params.sortBy === 'drift_recent') {
      const aIso = computeLatestEventIso(a, params.eventsByDomain);
      const bIso = computeLatestEventIso(b, params.eventsByDomain);
      if (aIso !== bIso) return bIso.localeCompare(aIso);
      return b.weightedScore - a.weightedScore;
    }
    return b.evBaseUsd - a.evBaseUsd || b.weightedScore - a.weightedScore;
  });
}

export function MasterVaultLockedBanner({
  locale,
  totalAudited,
}: {
  readonly locale: 'vi' | 'en';
  readonly totalAudited: number;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const message =
    totalAudited > 0 && totalAudited !== 347
      ? c.lockedMessage.replaceAll('347', String(totalAudited))
      : c.lockedMessage;
  return (
    <div
      data-testid="master-vault-347-locked-banner"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs font-sans leading-relaxed text-amber-600 dark:text-amber-400"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <span className="font-semibold">{c.lockedTitle}: </span>
          <span className="tabular-nums">{message}</span>
        </div>
      </div>
    </div>
  );
}

function MasterVaultBucketMatrix({
  locale,
  activeBucket,
  bucketCounts,
  onSelectBucket,
}: {
  readonly locale: 'vi' | 'en';
  readonly activeBucket: MasterVaultFilterBucket;
  readonly bucketCounts: Record<MasterVaultFilterBucket, number>;
  readonly onSelectBucket: (bucket: MasterVaultFilterBucket) => void;
}) {
  const c = MASTER_VAULT_COPY[locale];
  return (
    <div
      role="group"
      aria-label="MASTER 6-Bucket Action Matrix"
      data-testid="master-6-bucket-matrix"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
    >
      {SIX_BUCKET_ORDER.map((bucket) => {
        const isActive = activeBucket === bucket;
        const isDrift = bucket === 'DRIFT';
        const isBlockedBucket = bucket === 'REJECT_BLOCKED';
        const pillClass = isActive
          ? 'flex min-h-[44px] items-center justify-between gap-2 rounded-lg bg-primary px-3 py-2 text-left text-xs font-sans font-semibold text-primary-foreground transition-colors'
          : isDrift
            ? 'flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-left text-xs font-sans font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors'
            : isBlockedBucket
              ? 'flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-left text-xs font-sans font-medium text-destructive hover:bg-destructive/10 transition-colors'
              : 'flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-left text-xs font-sans font-medium text-foreground hover:bg-muted transition-colors';

        return (
          <button
            key={bucket}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectBucket(bucket)}
            data-testid={`master-bucket-pill-${bucket}`}
            className={pillClass}
          >
            <span className="truncate">{c.buckets[bucket]}</span>
            <span className="shrink-0 rounded-md bg-background/20 px-2 py-0.5 font-sans tabular-nums font-semibold">
              {bucketCounts[bucket]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function MasterVaultFilterToolbar({
  locale,
  activeBucket,
  activeCohort,
  bucketAllCount,
  cohortCounts,
  searchQuery,
  sortBy,
  onSelectCohort,
  onResetBucket,
  onChangeSearch,
  onChangeSort,
}: {
  readonly locale: 'vi' | 'en';
  readonly activeBucket: MasterVaultFilterBucket;
  readonly activeCohort: 'ALL' | MasterSourceSheet;
  readonly bucketAllCount: number;
  readonly cohortCounts: Record<'ALL' | MasterSourceSheet, number>;
  readonly searchQuery: string;
  readonly sortBy: MasterVaultSortKey;
  readonly onSelectCohort: (cohort: 'ALL' | MasterSourceSheet) => void;
  readonly onResetBucket: () => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onChangeSort: (value: MasterVaultSortKey) => void;
}) {
  const c = MASTER_VAULT_COPY[locale];
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="MASTER 3-Sheet Source Cohorts"
          className="flex flex-wrap gap-2"
        >
          {COHORT_ORDER.map((cohort) => {
            const selected = activeCohort === cohort;
            return (
              <button
                key={cohort}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectCohort(cohort)}
                data-testid={`master-cohort-tab-${cohort}`}
                className={
                  selected
                    ? 'min-h-[44px] rounded-lg bg-primary px-3 text-xs font-sans tabular-nums font-semibold text-primary-foreground transition-colors'
                    : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3 text-xs font-sans tabular-nums font-medium text-foreground hover:bg-muted transition-colors'
                }
              >
                {c.cohorts[cohort]} ({cohortCounts[cohort]})
              </button>
            );
          })}
        </div>

        {activeBucket !== 'ALL' && (
          <button
            type="button"
            onClick={onResetBucket}
            data-testid="master-bucket-reset-btn"
            className="min-h-[44px] rounded-lg border border-border bg-background px-3 text-xs font-sans tabular-nums font-medium text-foreground hover:bg-muted transition-colors"
          >
            {c.allBucketsBtn} ({bucketAllCount})
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            aria-label={c.searchAriaLabel}
            placeholder={c.searchPlaceholder}
            data-testid="master-vault-search-input"
            className="min-h-[44px] w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs font-sans text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <select
          value={sortBy}
          onChange={(e) => onChangeSort(e.target.value as MasterVaultSortKey)}
          aria-label={c.sortAriaLabel}
          data-testid="master-vault-sort-select"
          className="min-h-[44px] rounded-lg border border-border bg-background px-3 text-xs font-sans font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          {(Object.keys(c.sorts) as MasterVaultSortKey[]).map((key) => (
            <option key={key} value={key}>
              {c.sorts[key]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function MasterVaultPaginationBar({
  locale,
  totalCount,
  safePage,
  totalPages,
  onPrev,
  onNext,
}: {
  readonly locale: 'vi' | 'en';
  readonly totalCount: number;
  readonly safePage: number;
  readonly totalPages: number;
  readonly onPrev: () => void;
  readonly onNext: () => void;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const rangeStart = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, totalCount);

  return (
    <div
      data-testid="master-vault-pagination"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs font-sans text-muted-foreground"
    >
      <span className="tabular-nums">
        {c.paginationShowing} {rangeStart}–{rangeEnd} {c.paginationOf} {totalCount}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={onPrev}
          data-testid="master-vault-prev-page"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border bg-muted/40 px-3 text-xs font-sans font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{c.paginationPrev}</span>
        </button>
        <span className="font-sans tabular-nums font-medium text-foreground">
          {c.paginationPage} {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={onNext}
          data-testid="master-vault-next-page"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-border bg-muted/40 px-3 text-xs font-sans font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
        >
          <span>{c.paginationNext}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function useMasterVaultReaudit({
  locale,
  onReauditMasterDeal,
  setItems,
  setPolicyHistory,
}: {
  readonly locale: 'vi' | 'en';
  readonly onReauditMasterDeal?: ReauditMasterDealFn;
  readonly setItems: React.Dispatch<React.SetStateAction<readonly MasterCatalogItemDto[]>>;
  readonly setPolicyHistory: React.Dispatch<
    React.SetStateAction<readonly MasterPolicyHistoryEventDto[]>
  >;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const [reauditByDomain, setReauditByDomain] = useState<
    Record<string, MasterReauditCardState>
  >({});

  const handleReaudit = useCallback(
    async (item: MasterCatalogItemDto) => {
      const domainKey = normalizeMasterDomain(item.domain);
      if (!onReauditMasterDeal) {
        setReauditByDomain((prev) => ({
          ...prev,
          [domainKey]: { status: 'error', message: c.reauditUnavailable },
        }));
        return;
      }

      setReauditByDomain((prev) => ({ ...prev, [domainKey]: { status: 'loading' } }));
      try {
        const res = await onReauditMasterDeal({ domainOrSlug: item.domain });
        if (!res?.success) {
          if (isPassiveComplianceStopResponse(res)) {
            setReauditByDomain((prev) => ({
              ...prev,
              [domainKey]: { status: 'passive_notice', message: c.reauditPassiveNotice },
            }));
            return;
          }
          setReauditByDomain((prev) => ({
            ...prev,
            [domainKey]: { status: 'error', message: res?.error ?? c.reauditErrorDefault },
          }));
          return;
        }

        const updatedItem = res.data?.updatedItem;
        if (updatedItem) {
          const updatedKey = normalizeMasterDomain(updatedItem.domain);
          setItems((prev) =>
            prev.map((existing) =>
              normalizeMasterDomain(existing.domain) === domainKey ||
              normalizeMasterDomain(existing.domain) === updatedKey ||
              existing.slug === updatedItem.slug
                ? updatedItem
                : existing,
            ),
          );
        }

        const incomingEvents: MasterPolicyHistoryEventDto[] = [];
        if (res.data?.newEvent) incomingEvents.push(res.data.newEvent);
        if (Array.isArray(res.data?.policyHistoryForDomain)) {
          incomingEvents.push(...res.data.policyHistoryForDomain);
        }
        if (incomingEvents.length > 0) {
          setPolicyHistory((prev) => mergePolicyEvents(prev, incomingEvents));
        }

        setReauditByDomain((prev) => ({
          ...prev,
          [domainKey]: {
            status: 'success',
            message: res.data?.newEvent ? c.reauditSuccessWithDrift : c.reauditSuccess,
          },
        }));
      } catch (err) {
        const message = err instanceof Error && err.message ? err.message : c.reauditErrorDefault;
        setReauditByDomain((prev) => ({
          ...prev,
          [domainKey]: { status: 'error', message },
        }));
      }
    },
    [
      c.reauditErrorDefault,
      c.reauditPassiveNotice,
      c.reauditSuccess,
      c.reauditSuccessWithDrift,
      c.reauditUnavailable,
      onReauditMasterDeal,
      setItems,
      setPolicyHistory,
    ],
  );

  return { reauditByDomain, handleReaudit };
}

function MasterVaultFreshnessBar({
  locale,
  totalAudited,
  lastSweepAtIso,
  globalHistoryCount,
  onOpenGlobalHistory,
}: {
  readonly locale: 'vi' | 'en';
  readonly totalAudited: number;
  readonly lastSweepAtIso?: string | null;
  readonly globalHistoryCount: number;
  readonly onOpenGlobalHistory: () => void;
}) {
  const c = MASTER_VAULT_COPY[locale];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs font-sans leading-relaxed text-foreground">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="font-semibold tabular-nums">
          {totalAudited} {c.totalAuditedSuffix}
        </span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">
          {c.freshnessPrefix}{' '}
          <span className="font-mono text-foreground">
            {lastSweepAtIso ?? c.freshnessUnknown}
          </span>
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenGlobalHistory}
        data-testid="master-global-policy-history-btn"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-sans tabular-nums font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors"
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {c.globalHistoryBtn} ({globalHistoryCount})
        </span>
      </button>
    </div>
  );
}

function buildEventsByDomainMap(
  policyHistory: readonly MasterPolicyHistoryEventDto[],
): Map<string, MasterPolicyHistoryEventDto[]> {
  const map = new Map<string, MasterPolicyHistoryEventDto[]>();
  const sorted = [...policyHistory].sort((a, b) =>
    b.detectedAtIso.localeCompare(a.detectedAtIso),
  );
  for (const event of sorted) {
    const key = normalizeMasterDomain(event.domain);
    const list = map.get(key) ?? [];
    list.push(event);
    map.set(key, list);
  }
  return map;
}

function computeCohortCounts(
  items: readonly MasterCatalogItemDto[],
  totalAudited: number,
): Record<'ALL' | MasterSourceSheet, number> {
  const counts: Record<'ALL' | MasterSourceSheet, number> = {
    ALL: items.length || totalAudited,
    firstpromoter_top100: 0,
    rewardful_top100: 0,
    inhouse_top147: 0,
  };
  for (const item of items) {
    counts[item.sourceSheet] += 1;
  }
  return counts;
}

export interface Master347VaultExplorerProps {
  readonly locale: 'vi' | 'en';
  readonly payload: MasterVault347PayloadDto;
  readonly loadedDealSlug?: string | null;
  readonly onLoadDeal: (deal: ZaiRadarDeal) => void;
  readonly onReauditMasterDeal?: ReauditMasterDealFn;
}

export function Master347VaultExplorer({
  locale,
  payload,
  loadedDealSlug,
  onLoadDeal,
  onReauditMasterDeal,
}: Master347VaultExplorerProps) {
  const c = MASTER_VAULT_COPY[locale];
  const [items, setItems] = useState<readonly MasterCatalogItemDto[]>(payload.items ?? []);
  const [policyHistory, setPolicyHistory] = useState<readonly MasterPolicyHistoryEventDto[]>(
    payload.policyHistory ?? [],
  );
  const [activeBucket, setActiveBucket] = useState<MasterVaultFilterBucket>('ALL');
  const [activeCohort, setActiveCohort] = useState<'ALL' | MasterSourceSheet>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<MasterVaultSortKey>('ev_desc');
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<PolicyHistoryDrawerMode>('deal');
  const [drawerDomainKey, setDrawerDomainKey] = useState<string | null>(null);

  useEffect(() => {
    setItems(payload.items ?? []);
  }, [payload.items]);

  useEffect(() => {
    setPolicyHistory(payload.policyHistory ?? []);
  }, [payload.policyHistory]);

  const { reauditByDomain, handleReaudit } = useMasterVaultReaudit({
    locale,
    onReauditMasterDeal,
    setItems,
    setPolicyHistory,
  });

  const eventsByDomain = useMemo(() => buildEventsByDomainMap(policyHistory), [policyHistory]);
  const sortedGlobalHistory = useMemo(
    () => [...policyHistory].sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso)),
    [policyHistory],
  );
  const bucketCounts = useMemo(
    () => computeBucketCounts(items, eventsByDomain),
    [eventsByDomain, items],
  );
  const cohortCounts = useMemo(
    () => computeCohortCounts(items, payload.totalAudited),
    [items, payload.totalAudited],
  );
  const filteredAndSortedItems = useMemo(
    () =>
      filterAndSortMasterItems({
        items,
        activeBucket,
        activeCohort,
        searchQuery,
        sortBy,
        eventsByDomain,
      }),
    [activeBucket, activeCohort, eventsByDomain, items, searchQuery, sortBy],
  );

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filteredAndSortedItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredAndSortedItems, safePage],
  );
  const selectedDrawerDeal = useMemo(
    () =>
      drawerDomainKey
        ? (items.find((item) => normalizeMasterDomain(item.domain) === drawerDomainKey) ?? null)
        : null,
    [drawerDomainKey, items],
  );
  const selectedDrawerEvents = drawerDomainKey ? (eventsByDomain.get(drawerDomainKey) ?? []) : [];

  const handleLoadIntoStudio = useCallback(
    (item: MasterCatalogItemDto) => {
      if (isMasterItemBlockedForStudio(item)) return;
      onLoadDeal(convertMasterCatalogItemToRadarDeal(item));
    },
    [onLoadDeal],
  );

  return (
    <div data-testid="master-347-vault-explorer" className="space-y-4">
      <MasterVaultFreshnessBar
        locale={locale}
        totalAudited={payload.totalAudited || items.length}
        lastSweepAtIso={payload.lastSweepAtIso}
        globalHistoryCount={sortedGlobalHistory.length}
        onOpenGlobalHistory={() => {
          setDrawerMode('global');
          setDrawerOpen(true);
        }}
      />

      <MasterVaultBucketMatrix
        locale={locale}
        activeBucket={activeBucket}
        bucketCounts={bucketCounts}
        onSelectBucket={(bucket) => {
          setActiveBucket((prev) => (prev === bucket && bucket !== 'ALL' ? 'ALL' : bucket));
          setPage(1);
        }}
      />

      <MasterVaultFilterToolbar
        locale={locale}
        activeBucket={activeBucket}
        activeCohort={activeCohort}
        bucketAllCount={bucketCounts.ALL}
        cohortCounts={cohortCounts}
        searchQuery={searchQuery}
        sortBy={sortBy}
        onSelectCohort={(cohort) => {
          setActiveCohort(cohort);
          setPage(1);
        }}
        onResetBucket={() => {
          setActiveBucket('ALL');
          setPage(1);
        }}
        onChangeSearch={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
        onChangeSort={(value) => {
          setSortBy(value);
          setPage(1);
        }}
      />

      {pageItems.length === 0 ? (
        <div
          data-testid="master-vault-empty-state"
          className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center text-xs font-sans leading-relaxed text-muted-foreground"
        >
          {c.emptyFiltered}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {pageItems.map((item) => {
            const domainKey = normalizeMasterDomain(item.domain);
            return (
              <MasterVaultDealCard
                key={`${item.sourceSheet}-${item.slug}`}
                item={item}
                locale={locale}
                domainEvents={eventsByDomain.get(domainKey) ?? []}
                reauditState={reauditByDomain[domainKey] ?? { status: 'idle' }}
                isLoadedInStudio={loadedDealSlug === item.slug}
                onOpenHistory={(target) => {
                  setDrawerDomainKey(normalizeMasterDomain(target.domain));
                  setDrawerMode('deal');
                  setDrawerOpen(true);
                }}
                onReaudit={(target) => void handleReaudit(target)}
                onLoadIntoStudio={handleLoadIntoStudio}
              />
            );
          })}
        </div>
      )}

      <MasterVaultPaginationBar
        locale={locale}
        totalCount={filteredAndSortedItems.length}
        safePage={safePage}
        totalPages={totalPages}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />

      <MasterDealPolicyHistoryDrawer
        isOpen={drawerOpen}
        locale={locale}
        mode={drawerMode}
        selectedDeal={selectedDrawerDeal}
        dealEvents={selectedDrawerEvents}
        globalEvents={sortedGlobalHistory}
        isReauditingSelected={
          selectedDrawerDeal
            ? reauditByDomain[normalizeMasterDomain(selectedDrawerDeal.domain)]?.status ===
              'loading'
            : false
        }
        onModeChange={setDrawerMode}
        onTriggerReaudit={(deal) => void handleReaudit(deal)}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
