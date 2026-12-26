/**
 * MASTER 347-Deal Intelligence Vault — Actionable Deal Card
 *
 * Displays verified SaaS program economics, policy drift alerts, SHA-256 provenance,
 * 4-state Live Re-verify CTA, Policy History trigger, and fail-closed Studio Load CTA.
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant.
 *
 * @module components/niche-studio/master-vault/master-vault-deal-card
 */

'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldOff,
} from 'lucide-react';
import { ZaiBrandLogoAvatar } from '../zai-brand-logo-avatar';
import {
  formatMasterUsd,
  formatShortSha256,
  hasMasterItemPolicyDrift,
  isMasterItemBlockedForStudio,
  isMasterItemLoadableInStudio,
  resolveSafePortalUrl,
  type MasterCatalogItemDto,
  type MasterPolicyHistoryEventDto,
} from './master-347-vault-types';
import { MASTER_VAULT_COPY } from './master-vault-copy';

export interface MasterReauditCardState {
  readonly status: 'idle' | 'loading' | 'success' | 'passive_notice' | 'error';
  readonly message?: string;
}

export interface MasterVaultDealCardProps {
  readonly item: MasterCatalogItemDto;
  readonly locale: 'vi' | 'en';
  readonly domainEvents: readonly MasterPolicyHistoryEventDto[];
  readonly reauditState: MasterReauditCardState;
  readonly isLoadedInStudio: boolean;
  readonly onOpenHistory: (item: MasterCatalogItemDto) => void;
  readonly onReaudit: (item: MasterCatalogItemDto) => void;
  readonly onLoadIntoStudio: (item: MasterCatalogItemDto) => void;
}

function resolveBucketBadgeClass(item: MasterCatalogItemDto): string {
  if (isMasterItemBlockedForStudio(item)) {
    return 'rounded-md bg-destructive/15 px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-destructive';
  }
  if (item.auditBucket === 'MANUAL_SNAPSHOT') {
    return 'rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-amber-600 dark:text-amber-400';
  }
  if (item.auditBucket === 'PRIORITY') {
    return 'rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-primary';
  }
  return 'rounded-md bg-muted px-2 py-0.5 text-[11px] font-sans tabular-nums font-semibold text-foreground';
}

function resolveCardContainerClass(isBlocked: boolean, hasDrift: boolean): string {
  if (isBlocked) {
    return 'rounded-xl border border-destructive/40 bg-destructive/5 p-3.5 flex flex-col justify-between gap-3';
  }
  if (hasDrift) {
    return 'rounded-xl border border-amber-500/30 bg-background p-3.5 flex flex-col justify-between gap-3';
  }
  return 'rounded-xl border border-border bg-background p-3.5 flex flex-col justify-between gap-3';
}

function resolveDriftNote(
  item: MasterCatalogItemDto,
  locale: 'vi' | 'en',
  latestEvent: MasterPolicyHistoryEventDto | undefined,
): string {
  if (item.driftSummary) return item.driftSummary;
  if (latestEvent) {
    const localized =
      locale === 'vi'
        ? (latestEvent.summaryVi ?? latestEvent.summary ?? latestEvent.summaryEn)
        : (latestEvent.summaryEn ?? latestEvent.summary ?? latestEvent.summaryVi);
    if (localized) return localized;
  }
  return MASTER_VAULT_COPY[locale].driftBannerFallback;
}

function MasterDealCardAlerts({
  item,
  locale,
  isBlocked,
  hasDrift,
  driftNote,
}: {
  readonly item: MasterCatalogItemDto;
  readonly locale: 'vi' | 'en';
  readonly isBlocked: boolean;
  readonly hasDrift: boolean;
  readonly driftNote: string;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const showStatusNote = isBlocked || item.auditBucket === 'MANUAL_SNAPSHOT';
  const statusFallback =
    item.auditBucket === 'MANUAL_SNAPSHOT' ? c.snapshotHint : c.blockedStudioBtn;

  return (
    <>
      {hasDrift && (
        <div
          data-testid={`master-drift-banner-${item.slug}`}
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] font-sans leading-relaxed text-amber-600 dark:text-amber-400"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{c.driftBannerTitle}</span>
          </div>
          <p className="mt-0.5">{driftNote}</p>
        </div>
      )}

      {showStatusNote && (
        <div
          data-testid={`master-status-note-${item.slug}`}
          className={
            isBlocked
              ? 'rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] font-sans leading-relaxed text-destructive'
              : 'rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] font-sans leading-relaxed text-amber-600 dark:text-amber-400'
          }
        >
          {item.blockOrSnapshotReason ?? statusFallback}
        </div>
      )}
    </>
  );
}

function MasterDealCardEconomics({
  item,
  locale,
  safePortalUrl,
}: {
  readonly item: MasterCatalogItemDto;
  readonly locale: 'vi' | 'en';
  readonly safePortalUrl: string | null;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const shortSha = formatShortSha256(item.evidenceSha256);

  return (
    <>
      <p className="text-xs font-sans leading-relaxed text-foreground">{item.commissionSummary}</p>

      <div className="rounded-lg bg-muted/40 p-2 space-y-1">
        <div className="text-[10px] font-sans font-medium text-muted-foreground text-center">
          {c.reconcileLabel}
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div>
            <div className="text-[10px] font-sans text-muted-foreground">Bear</div>
            <div className="text-xs font-sans tabular-nums font-semibold text-foreground">
              {formatMasterUsd(item.evBearUsd)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-sans text-muted-foreground">Base</div>
            <div className="text-xs font-sans tabular-nums font-semibold text-primary">
              {formatMasterUsd(item.evBaseUsd)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-sans text-muted-foreground">Bull</div>
            <div className="text-xs font-sans tabular-nums font-semibold text-foreground">
              {formatMasterUsd(item.evBullUsd)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="min-w-0 space-y-0.5">
          <div className="truncate font-mono">
            <span className="font-sans">{c.verifiedAtLabel} </span>
            {item.lastVerifiedAtIso}
          </div>
          {shortSha && <div className="font-mono text-[10px]">SHA-256: {shortSha}</div>}
        </div>
        {safePortalUrl && (
          <a
            href={safePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`master-vault-portal-${item.slug}`}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border bg-muted/40 px-2.5 text-xs font-sans font-medium text-foreground hover:bg-muted hover:border-primary/40 transition-colors"
          >
            <span>{c.portalLink}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </>
  );
}

function MasterDealCardActions({
  item,
  locale,
  historyCount,
  reauditState,
  canLoadStudio,
  isLoadedInStudio,
  onOpenHistory,
  onReaudit,
  onLoadIntoStudio,
}: {
  readonly item: MasterCatalogItemDto;
  readonly locale: 'vi' | 'en';
  readonly historyCount: number;
  readonly reauditState: MasterReauditCardState;
  readonly canLoadStudio: boolean;
  readonly isLoadedInStudio: boolean;
  readonly onOpenHistory: (item: MasterCatalogItemDto) => void;
  readonly onReaudit: (item: MasterCatalogItemDto) => void;
  readonly onLoadIntoStudio: (item: MasterCatalogItemDto) => void;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const isLoadingReaudit = reauditState.status === 'loading';
  const loadLabel = !canLoadStudio
    ? c.blockedStudioBtn
    : isLoadedInStudio
      ? c.loadedStudioBtn
      : c.loadStudioBtn;

  return (
    <div className="space-y-2 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onOpenHistory(item)}
          data-testid={`master-history-btn-${item.slug}`}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 text-xs font-sans tabular-nums font-medium text-foreground hover:bg-muted transition-colors"
        >
          <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {c.historyBtn} ({historyCount})
          </span>
        </button>

        <button
          type="button"
          disabled={isLoadingReaudit}
          onClick={() => onReaudit(item)}
          data-testid={`master-reaudit-btn-${item.slug}`}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-xs font-sans font-semibold text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors"
        >
          <RefreshCw
            className={isLoadingReaudit ? 'h-3.5 w-3.5 shrink-0 animate-spin' : 'h-3.5 w-3.5 shrink-0'}
            aria-hidden="true"
          />
          <span>{isLoadingReaudit ? c.reauditLoading : c.reauditIdle}</span>
        </button>
      </div>

      {reauditState.status === 'success' && reauditState.message && (
        <div
          role="status"
          data-testid={`master-reaudit-status-${item.slug}`}
          className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[11px] font-sans leading-relaxed text-foreground"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{reauditState.message}</span>
        </div>
      )}

      {reauditState.status === 'passive_notice' && reauditState.message && (
        <div
          role="status"
          data-testid={`master-reaudit-passive-${item.slug}`}
          className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-sans leading-relaxed text-amber-600 dark:text-amber-400"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{reauditState.message}</span>
        </div>
      )}

      {reauditState.status === 'error' && reauditState.message && (
        <div
          role="alert"
          data-testid={`master-reaudit-error-${item.slug}`}
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-[11px] font-sans leading-relaxed text-destructive"
        >
          {reauditState.message}
        </div>
      )}

      <button
        type="button"
        disabled={!canLoadStudio}
        onClick={() => onLoadIntoStudio(item)}
        data-testid={`master-load-studio-btn-${item.slug}`}
        className={
          canLoadStudio
            ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-sans font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors'
            : 'inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 text-xs font-sans font-semibold text-destructive disabled:opacity-60 transition-colors'
        }
      >
        {!canLoadStudio && <ShieldOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        <span>{loadLabel}</span>
      </button>
    </div>
  );
}

export function MasterVaultDealCard({
  item,
  locale,
  domainEvents,
  reauditState,
  isLoadedInStudio,
  onOpenHistory,
  onReaudit,
  onLoadIntoStudio,
}: MasterVaultDealCardProps) {
  const c = MASTER_VAULT_COPY[locale];
  const isBlocked = isMasterItemBlockedForStudio(item);
  const canLoadStudio = isMasterItemLoadableInStudio(item);
  const hasDrift = hasMasterItemPolicyDrift(item, domainEvents);
  const safePortalUrl = !isBlocked ? resolveSafePortalUrl(item) : null;
  const driftNote = resolveDriftNote(item, locale, domainEvents[0]);
  const rateDisplay =
    item.commissionRatePct !== null ? `${item.commissionRatePct}%` : c.unknownMetric;
  const cookieDisplay =
    item.cookieDays !== null ? `${item.cookieDays}${c.cookieDaysSuffix}` : c.unknownMetric;

  return (
    <article
      data-testid={`master-vault-card-${item.slug}`}
      className={resolveCardContainerClass(isBlocked, hasDrift)}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ZaiBrandLogoAvatar brandName={item.brandName} domain={item.domain} />
            <div className="min-w-0">
              <h3 className="text-sm font-sans font-semibold text-foreground truncate">
                {item.brandName}
              </h3>
              <p className="text-[11px] font-mono text-muted-foreground truncate">{item.domain}</p>
            </div>
          </div>
          <span className={resolveBucketBadgeClass(item)}>
            {c.bucketBadges[item.auditBucket]} · {item.weightedScore}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded bg-muted px-2 py-0.5 font-sans font-medium text-muted-foreground">
            {c.cohorts[item.sourceSheet]}
          </span>
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-muted-foreground">
            {item.platform}
          </span>
          <span className="rounded bg-primary/10 px-2 py-0.5 font-sans tabular-nums font-medium text-primary">
            {c.commissionLabel}: {rateDisplay}
          </span>
          <span className="rounded bg-muted px-2 py-0.5 font-sans tabular-nums text-muted-foreground">
            {c.cookieLabel}: {cookieDisplay}
          </span>
        </div>

        <MasterDealCardAlerts
          item={item}
          locale={locale}
          isBlocked={isBlocked}
          hasDrift={hasDrift}
          driftNote={driftNote}
        />

        <MasterDealCardEconomics
          item={item}
          locale={locale}
          safePortalUrl={safePortalUrl}
        />
      </div>

      <MasterDealCardActions
        item={item}
        locale={locale}
        historyCount={domainEvents.length}
        reauditState={reauditState}
        canLoadStudio={canLoadStudio}
        isLoadedInStudio={isLoadedInStudio}
        onOpenHistory={onOpenHistory}
        onReaudit={onReaudit}
        onLoadIntoStudio={onLoadIntoStudio}
      />
    </article>
  );
}
