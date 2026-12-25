/**
 * MASTER 347-Deal Vault — Policy Change History Timeline Drawer
 *
 * Displays chronological affiliate policy changes for a specific SaaS deal
 * or the global recent policy drift feed across all 347 audited programs.
 * Zen Design OS V2.1.0 (DS-MKT-01): semantic tokens only, min-h-[44px] controls,
 * Google Sans Flex tabular-nums for numerals, JetBrains Mono strictly for hashes/domains/ISO.
 *
 * @module components/niche-studio/master-vault/master-deal-policy-history-drawer
 */

'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Clock, ExternalLink, History, RefreshCw, ShieldAlert, X } from 'lucide-react';
import {
  formatSafeHttpsUrl,
  formatShortSha256,
  type MasterCatalogItemDto,
  type MasterPolicyHistoryEventDto,
} from './master-347-vault-types';
import { MASTER_VAULT_COPY, formatDetectedByLabel } from './master-vault-copy';

export type PolicyHistoryDrawerMode = 'deal' | 'global';

export interface MasterDealPolicyHistoryDrawerProps {
  readonly isOpen: boolean;
  readonly locale: 'vi' | 'en';
  readonly mode: PolicyHistoryDrawerMode;
  readonly selectedDeal: MasterCatalogItemDto | null;
  readonly dealEvents: readonly MasterPolicyHistoryEventDto[];
  readonly globalEvents: readonly MasterPolicyHistoryEventDto[];
  readonly isReauditingSelected?: boolean;
  readonly onModeChange: (mode: PolicyHistoryDrawerMode) => void;
  readonly onTriggerReaudit?: (deal: MasterCatalogItemDto) => void;
  readonly onClose: () => void;
}

function resolveEventSummary(
  event: MasterPolicyHistoryEventDto,
  locale: 'vi' | 'en',
): string {
  if (locale === 'vi') {
    return event.summaryVi ?? event.summary ?? event.summaryEn ?? event.verdict;
  }
  return event.summaryEn ?? event.summary ?? event.summaryVi ?? event.verdict;
}

function PolicyEventDiffChips({
  event,
  locale,
}: {
  readonly event: MasterPolicyHistoryEventDto;
  readonly locale: 'vi' | 'en';
}) {
  const c = MASTER_VAULT_COPY[locale];
  const hasDecisionDiff =
    Boolean(event.previousDecision || event.newDecision) &&
    event.previousDecision !== event.newDecision;
  const hasRateDiff =
    (event.previousRatePct !== null && event.previousRatePct !== undefined) ||
    (event.newRatePct !== null && event.newRatePct !== undefined);
  const hasCookieDiff =
    (event.previousCookieDays !== null && event.previousCookieDays !== undefined) ||
    (event.newCookieDays !== null && event.newCookieDays !== undefined);

  if (!hasDecisionDiff && !hasRateDiff && !hasCookieDiff) return null;

  return (
    <div className="flex flex-wrap gap-1.5 text-[11px]">
      {hasDecisionDiff && (
        <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-sans font-medium text-foreground">
          {c.drawerDecisionDiff}: {event.previousDecision ?? '—'} → {event.newDecision ?? '—'}
        </span>
      )}
      {hasRateDiff && (
        <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-sans tabular-nums font-medium text-amber-600 dark:text-amber-400">
          {c.drawerRateDiff}:{' '}
          {event.previousRatePct !== null && event.previousRatePct !== undefined
            ? `${event.previousRatePct}%`
            : '—'}{' '}
          →{' '}
          {event.newRatePct !== null && event.newRatePct !== undefined
            ? `${event.newRatePct}%`
            : '—'}
        </span>
      )}
      {hasCookieDiff && (
        <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-sans tabular-nums font-medium text-foreground">
          {c.drawerCookieDiff}:{' '}
          {event.previousCookieDays !== null && event.previousCookieDays !== undefined
            ? `${event.previousCookieDays}${c.cookieDaysSuffix}`
            : '—'}{' '}
          →{' '}
          {event.newCookieDays !== null && event.newCookieDays !== undefined
            ? `${event.newCookieDays}${c.cookieDaysSuffix}`
            : '—'}
        </span>
      )}
    </div>
  );
}

function PolicyTimelineEventCard({
  event,
  locale,
  showBrandHeader,
}: {
  readonly event: MasterPolicyHistoryEventDto;
  readonly locale: 'vi' | 'en';
  readonly showBrandHeader: boolean;
}) {
  const c = MASTER_VAULT_COPY[locale];
  const safeEvidenceUrl = formatSafeHttpsUrl(event.evidenceUrl);
  const prevSha = formatShortSha256(event.previousSha256);
  const currSha = formatShortSha256(event.currentSha256);
  const summaryText = resolveEventSummary(event, locale);

  return (
    <li
      data-testid={`master-policy-event-${event.id}`}
      className={
        event.isCritical
          ? 'rounded-lg border border-destructive/40 bg-destructive/5 p-3.5 space-y-2'
          : 'rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={
              event.isCritical
                ? 'inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2 py-0.5 text-[11px] font-sans font-semibold text-destructive'
                : 'inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-sans font-semibold text-amber-600 dark:text-amber-400'
            }
          >
            {event.isCritical ? (
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{event.isCritical ? c.drawerSeverityCritical : c.drawerSeverityUpdate}</span>
          </span>
          <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-sans font-medium text-foreground">
            {formatDetectedByLabel(locale, event.detectedBy)}
          </span>
          {showBrandHeader && (
            <span className="text-xs font-sans font-semibold text-foreground">
              {event.brandName}{' '}
              <span className="font-mono font-normal text-muted-foreground">({event.domain})</span>
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
          <Clock className="h-3 w-3" aria-hidden="true" />
          <span>{event.detectedAtIso}</span>
        </span>
      </div>

      <p className="text-xs font-sans leading-relaxed text-foreground">{summaryText}</p>

      <PolicyEventDiffChips event={event} locale={locale} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
        {(prevSha || currSha) && (
          <span className="font-mono">
            {c.drawerShaLabel} {prevSha ?? '—'} → {currSha ?? '—'}
          </span>
        )}
        {safeEvidenceUrl && (
          <a
            href={safeEvidenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-sans font-medium text-primary hover:bg-muted transition-colors"
          >
            <span>{c.drawerEvidenceLink}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </li>
  );
}

export function MasterDealPolicyHistoryDrawer({
  isOpen,
  locale,
  mode,
  selectedDeal,
  dealEvents,
  globalEvents,
  isReauditingSelected = false,
  onModeChange,
  onTriggerReaudit,
  onClose,
}: MasterDealPolicyHistoryDrawerProps) {
  const c = MASTER_VAULT_COPY[locale];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeEvents = mode === 'deal' && selectedDeal ? dealEvents : globalEvents;
  const heading =
    mode === 'deal' && selectedDeal
      ? `${c.drawerTitleDeal} · ${selectedDeal.brandName}`
      : c.drawerTitleGlobal;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      data-testid="master-policy-history-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-border bg-card shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-sans font-semibold text-foreground truncate">
                {heading}
              </h3>
            </div>
            {mode === 'deal' && selectedDeal && (
              <p className="text-xs font-mono text-muted-foreground truncate">
                {selectedDeal.domain}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.drawerClose}
            data-testid="master-policy-drawer-close"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-muted/40 text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={c.drawerTitleDeal}>
            {selectedDeal && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'deal'}
                onClick={() => onModeChange('deal')}
                className={
                  mode === 'deal'
                    ? 'min-h-[44px] rounded-lg bg-primary px-3 text-xs font-sans font-semibold tabular-nums text-primary-foreground transition-colors'
                    : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3 text-xs font-sans font-medium tabular-nums text-foreground hover:bg-muted transition-colors'
                }
              >
                {c.drawerTabDeal} ({dealEvents.length})
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'global'}
              onClick={() => onModeChange('global')}
              className={
                mode === 'global'
                  ? 'min-h-[44px] rounded-lg bg-primary px-3 text-xs font-sans font-semibold tabular-nums text-primary-foreground transition-colors'
                  : 'min-h-[44px] rounded-lg border border-border bg-muted/40 px-3 text-xs font-sans font-medium tabular-nums text-foreground hover:bg-muted transition-colors'
              }
            >
              {c.drawerTabGlobal} ({globalEvents.length})
            </button>
          </div>

          {mode === 'deal' && selectedDeal && onTriggerReaudit && (
            <button
              type="button"
              disabled={isReauditingSelected}
              onClick={() => onTriggerReaudit(selectedDeal)}
              data-testid="master-drawer-reaudit-btn"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-sans font-semibold text-primary hover:bg-primary/20 disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={isReauditingSelected ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
                aria-hidden="true"
              />
              <span>{isReauditingSelected ? c.reauditLoading : c.reauditIdle}</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {activeEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/40 p-6 text-center text-xs font-sans leading-relaxed text-muted-foreground">
              {mode === 'deal' ? c.drawerEmptyDeal : c.drawerEmptyGlobal}
            </div>
          ) : (
            <ol className="space-y-3">
              {activeEvents.map((event) => (
                <PolicyTimelineEventCard
                  key={event.id}
                  event={event}
                  locale={locale}
                  showBrandHeader={mode === 'global'}
                />
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
