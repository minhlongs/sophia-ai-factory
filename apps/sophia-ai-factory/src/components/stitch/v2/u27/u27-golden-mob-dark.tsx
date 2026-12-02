'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Link } from '@/navigation';
import { AttributionChart } from '@/components/growth/attribution-chart';
import {
  buildU27WindowKpis,
  filterTimelineByWindow,
  formatCurrencyUsd,
  formatInteger,
  formatPercent,
  type U27LinkStatus,
  type U27TimeWindow,
} from './u27-contract';
import type { U27GoldenVariantProps } from './u27-golden-desk-dark';

const TIME_WINDOWS: readonly U27TimeWindow[] = ['7d', '30d', '90d'];

const MOB_DARK_STATUS_TONE: Record<U27LinkStatus, string> = {
  live: 'bg-secondary-container/30 text-secondary',
  pending_verification: 'bg-tertiary-container/30 text-tertiary',
  dormant: 'bg-surface-container-high text-on-surface-variant',
};

export function U27GoldenMobDark({
  content,
  statusBadgeSlot,
  truthBadgeSlot,
  refreshState,
  actionFeedback,
  onRefresh,
}: U27GoldenVariantProps) {
  const [windowKey, setWindowKey] = useState<U27TimeWindow>('30d');

  const filteredTimeline = useMemo(
    () => filterTimelineByWindow(content.timeline, windowKey, content.nowMs),
    [content.timeline, windowKey, content.nowMs],
  );

  const windowKpis = useMemo(
    () => buildU27WindowKpis(content, filteredTimeline, windowKey),
    [content, filteredTimeline, windowKey],
  );

  const panelId = 'u27-mob-dark-window-panel';

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U27_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-28">
        {/* Mobile Dark Header */}
        <header className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/dashboard/campaigns"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{content.backToCampaignsLabel}</span>
            </Link>
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshState === 'loading'}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-medium text-on-surface disabled:opacity-60 transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshState === 'loading' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {refreshState === 'loading'
                  ? content.refreshingLabel
                  : content.refreshLabel}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
              {content.campaign.name}
            </h1>
            {statusBadgeSlot}
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {content.subtitle}
          </p>
          {actionFeedback && (
            <p
              role={actionFeedback.tone === 'error' ? 'alert' : 'status'}
              className={`text-xs font-medium ${
                actionFeedback.tone === 'error' ? 'text-error' : 'text-secondary'
              }`}
            >
              {actionFeedback.message}
            </p>
          )}
        </header>

        {/* Horizontal Pill Time Window Selector */}
        <div
          role="tablist"
          aria-label={content.timeWindowGroupLabel}
          className="flex items-center gap-2 overflow-x-auto py-1"
        >
          {TIME_WINDOWS.map((win) => {
            const selected = windowKey === win;
            return (
              <button
                key={win}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                onClick={() => setWindowKey(win)}
                className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-primary-container text-on-primary-container shadow-sm'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {content.timeWindowLabels[win]}
              </button>
            );
          })}
        </div>

        <div id={panelId} role="tabpanel" className="flex flex-col gap-5">
          {/* 2x2 Dark KPI Metric Grid */}
          <section aria-label={content.title} className="grid grid-cols-2 gap-3">
            {windowKpis.map((kpi) => (
              <article
                key={kpi.id}
                className="flex flex-col gap-1.5 rounded-xl bg-surface-container p-4"
              >
                <span className="text-xs text-on-surface-variant">{kpi.label}</span>
                <span className="font-headline text-xl font-bold tracking-tight tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className="text-[11px] text-secondary tabular-nums">
                  {kpi.footnote}
                </span>
              </article>
            ))}
          </section>

          {/* Financial Truth + Attribution Velocity Card */}
          <section className="flex flex-col gap-3 rounded-xl bg-surface-container p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                {content.timelineTitle}
              </h2>
              <span className="rounded bg-tertiary-container/25 px-2 py-0.5 font-mono text-[11px] text-tertiary">
                {content.timeWindowLabels[windowKey]}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">{truthBadgeSlot}</div>
            <AttributionChart data={filteredTimeline} locale={content.locale} />
            {filteredTimeline.length === 0 &&
              content.timeline.length > 0 &&
              windowKey !== '90d' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-container-low px-3 py-2">
                  <span className="text-xs text-on-surface-variant">
                    {content.emptyTimelineWindowMessage(
                      content.timeWindowLabels[windowKey],
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setWindowKey('90d')}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary-container px-3.5 py-1.5 text-xs font-semibold text-on-primary-container"
                  >
                    {content.expandWindowLabel}
                  </button>
                </div>
              )}
          </section>

          {/* All-Time Tracked Links Ledger */}
          <section aria-label={content.mobileLinksTitle} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.mobileLinksTitle}
                </h2>
                <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                  {content.mobileLinksAllTimeBadge}
                </span>
              </div>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                {formatInteger(content.links.length, content.locale)}
              </span>
            </div>
            {content.links.length === 0 ? (
              <div className="rounded-xl bg-surface-container p-5 text-center">
                <p className="font-headline text-sm font-semibold text-on-surface">
                  {content.emptyLedgerTitle}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {content.emptyLedgerDescription}
                </p>
              </div>
            ) : (
              content.links.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col gap-3 rounded-xl bg-surface-container p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-1">
                      <h3 className="truncate font-headline text-sm font-semibold text-on-surface">
                        {row.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${MOB_DARK_STATUS_TONE[row.status]}`}
                        >
                          {content.statusLabels[row.status]}
                        </span>
                        <code className="rounded-full bg-surface-container-high px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                          {row.routingEndpoint}
                        </code>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-container-low px-3 py-2.5">
                    <div className="flex flex-col">
                      <span className="text-[11px] text-on-surface-variant">
                        {content.mobileClicksLabel}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-on-surface">
                        {formatInteger(row.clicks, content.locale)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-on-surface-variant">
                        {content.mobilePendingLabel}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-tertiary">
                        {formatCurrencyUsd(row.pendingUsd, content.locale)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-on-surface-variant">
                        {content.mobileCvrLabel}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-on-surface">
                        {formatPercent(row.conversionRatePct, content.locale)}
                      </span>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>

        <Link
          href="/dashboard/campaigns"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-surface-container-high px-4 py-3 text-xs font-semibold text-secondary hover:bg-surface-container-highest transition-colors"
        >
          <span>{content.viewCampaignsLabel}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>
    </div>
  );
}
