'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, Download, Plus, RefreshCw, Search } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatCurrencyUsd,
  formatInteger,
  formatPercent,
  type U27KpiCard,
  type U27LinkStatus,
} from './u27-contract';
import type { U27GoldenVariantProps } from './u27-golden-desk-dark';

const PAGE_SIZE = 8;

const LIGHT_KPI_ICON_TONE: Record<U27KpiCard['accent'], string> = {
  primary: 'text-primary',
  secondary: 'text-primary',
  tertiary: 'text-tertiary',
  neutral: 'text-primary',
};

const LIGHT_KPI_FOOTNOTE_TONE: Record<U27KpiCard['accent'], string> = {
  primary: 'text-secondary',
  secondary: 'text-on-surface-variant',
  tertiary: 'text-tertiary',
  neutral: 'text-on-surface-variant',
};

const LIGHT_STATUS_TONE: Record<U27LinkStatus, string> = {
  live: 'bg-secondary-container text-on-secondary-container',
  pending_verification: 'bg-tertiary-container text-on-tertiary-container',
  dormant: 'bg-surface-container text-on-surface-variant',
};

export function U27GoldenDeskLight({
  content,
  statusBadgeSlot,
  attributionChartSlot,
  truthBadgeSlot,
  refreshState,
  actionFeedback,
  onRefresh,
  onExportCsv,
}: U27GoldenVariantProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return content.links;
    return content.links.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.routingEndpoint.toLowerCase().includes(q),
    );
  }, [content.links, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLinks.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleLinks = filteredLinks.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U27_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-7 px-6 py-7 lg:px-8">
        {/* Executive Studio Ivory Header */}
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
              <Link
                href="/dashboard/campaigns"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {content.breadcrumbParent}
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-primary">
                {content.breadcrumbCurrent}
              </span>
              {statusBadgeSlot}
            </div>
            <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface lg:text-3xl">
              {content.campaign.name}
            </h1>
            <p className="max-w-2xl text-sm text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshState === 'loading'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshState === 'loading' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {refreshState === 'loading'
                    ? content.refreshingLabel
                    : content.refreshLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
              >
                <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{content.exportCsvLabel}</span>
              </button>
              <Link
                href="/dashboard/first-value"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary shadow-sm hover:opacity-95 transition-opacity"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{content.createCampaignLabel}</span>
              </Link>
            </div>
            {actionFeedback && (
              <p
                role={actionFeedback.tone === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium ${
                  actionFeedback.tone === 'error' ? 'text-error' : 'text-primary'
                }`}
              >
                {actionFeedback.message}
              </p>
            )}
          </div>
        </header>

        {/* 4-Column Elevated Light KPI Cards (distinct light studio anatomy without progress bars) */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <article
              key={kpi.id}
              className="relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                <span className="font-mono text-xs uppercase tracking-wider">
                  {kpi.label}
                </span>
                <span
                  className={`material-symbols-outlined text-[20px] ${LIGHT_KPI_ICON_TONE[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="mt-4">
                <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
                  {kpi.value}
                </div>
                <div className={`mt-1 text-xs font-medium tabular-nums ${LIGHT_KPI_FOOTNOTE_TONE[kpi.accent]}`}>
                  {kpi.footnote}
                </div>
              </div>
            </article>
          ))}
        </section>

        {/* Light Tonal Financial Truth Enforcement Card */}
        <section
          aria-label={content.truthBannerTitle}
          className="flex flex-col items-start justify-between gap-4 rounded-[28px] border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-sm md:flex-row md:items-center"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-tertiary-container text-on-tertiary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                security
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.truthBannerTitle}
                </h2>
                {truthBadgeSlot}
              </div>
              <p className="mt-1 text-sm text-on-surface-variant">
                {content.truthBannerDescription}
              </p>
            </div>
          </div>
          <a
            href="#attribution-ledger"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-tertiary px-5 py-2 text-xs font-semibold text-on-tertiary hover:opacity-95 transition-opacity"
          >
            {content.truthBannerActionLabel}
          </a>
        </section>

        {/* Revenue Attribution Timeline Slot */}
        <section className="rounded-[28px] border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-sm">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.timelineTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">{content.timelineSubtitle}</p>
            </div>
            <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant tabular-nums">
              {content.syncedTimeLabel}
            </span>
          </div>
          {attributionChartSlot}
        </section>

        {/* Active Routing & Attribution Ledger */}
        <section
          id="attribution-ledger"
          className="flex flex-col overflow-hidden rounded-[28px] border border-outline-variant/20 bg-surface-container-lowest shadow-sm"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/20 p-6 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.ledgerTitle}
              </h2>
              <span className="text-xs text-on-surface-variant">{content.ledgerSubtitle}</span>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-outline"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                aria-label={content.searchAriaLabel}
                placeholder={content.searchPlaceholder}
                className="min-h-[44px] w-full rounded-full bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {content.links.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <p className="font-headline text-sm font-semibold text-on-surface">
                {content.emptyLedgerTitle}
              </p>
              <p className="max-w-md text-xs text-on-surface-variant">
                {content.emptyLedgerDescription}
              </p>
            </div>
          ) : visibleLinks.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-on-surface-variant">
              {content.emptySearchMessage}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant/20 bg-surface-container-low font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                    <th className="px-6 py-3">{content.colCampaignCode}</th>
                    <th className="px-6 py-3">{content.colTargetUrl}</th>
                    <th className="px-6 py-3">{content.colRoutingEndpoint}</th>
                    <th className="px-6 py-3">{content.colClicksConversions}</th>
                    <th className="px-6 py-3">{content.colPendingRevenue}</th>
                    <th className="px-6 py-3">{content.colSettledRevenue}</th>
                    <th className="px-6 py-3">{content.colStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-sm text-on-surface">
                  {visibleLinks.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-surface-container-low/50">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-on-surface">{row.name}</div>
                        <div className="font-mono text-xs text-outline">{row.code}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block max-w-xs truncate font-mono text-xs text-on-surface-variant">
                          {row.targetUrl}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <code className="rounded bg-primary/10 px-2 py-1 font-mono text-xs text-primary">
                          {row.routingEndpoint}
                        </code>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs tabular-nums text-on-surface">
                        {formatInteger(row.clicks, content.locale)} /{' '}
                        {formatInteger(row.conversions, content.locale)}{' '}
                        <span className="text-primary">
                          ({formatPercent(row.conversionRatePct, content.locale)})
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold tabular-nums text-on-surface">
                        {formatCurrencyUsd(row.pendingUsd, content.locale)}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs tabular-nums text-on-surface-variant">
                        {formatCurrencyUsd(row.settledUsd, content.locale)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-xs font-medium ${LIGHT_STATUS_TONE[row.status]}`}
                        >
                          {content.statusLabels[row.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/20 px-6 py-4 text-xs text-on-surface-variant">
            <span className="tabular-nums">
              {content.paginationSummary(visibleLinks.length, filteredLinks.length)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="min-h-[44px] rounded-xl bg-surface-container px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-50 transition-colors"
              >
                {content.previousLabel}
              </button>
              <span className="rounded-xl bg-primary px-3.5 py-2 font-mono text-xs font-semibold text-on-primary tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                className="min-h-[44px] rounded-xl bg-surface-container px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-50 transition-colors"
              >
                {content.nextLabel}
              </button>
            </div>
          </div>
        </section>

        {/* Bottom Verification Footer */}
        <footer className="flex flex-col items-start justify-between gap-2 border-t border-outline-variant/20 py-4 font-mono text-xs text-on-surface-variant sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              fingerprint
            </span>
            <span>
              {content.footerRefLabel} {content.campaign.id}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              {content.footerVerifiedLabel}
            </span>
            <span>{content.footerStatusLabel}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
