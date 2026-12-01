'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Download, Plus, RefreshCw, Search } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatCurrencyUsd,
  formatInteger,
  formatPercent,
  type U27Content,
  type U27KpiCard,
  type U27LinkStatus,
} from './u27-contract';

export type U27ActionState = 'idle' | 'loading' | 'success' | 'error';

export interface U27ActionFeedback {
  tone: 'success' | 'error';
  message: string;
}

export interface U27GoldenVariantProps {
  content: U27Content;
  statusBadgeSlot: ReactNode;
  attributionChartSlot: ReactNode;
  truthBadgeSlot: ReactNode;
  refreshState: U27ActionState;
  actionFeedback: U27ActionFeedback | null;
  onRefresh: () => void;
  onExportCsv: () => void;
}

const PAGE_SIZE = 8;

const KPI_ICON_TONE: Record<U27KpiCard['accent'], string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  neutral: 'text-primary',
};

const KPI_BAR_TONE: Record<U27KpiCard['accent'], string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  neutral: 'bg-primary',
};

const STATUS_BADGE_TONE: Record<U27LinkStatus, string> = {
  live: 'bg-secondary-container/30 text-secondary',
  pending_verification: 'bg-tertiary-container/30 text-tertiary',
  dormant: 'bg-surface-container-high text-on-surface-variant',
};

const STATUS_DOT_TONE: Record<U27LinkStatus, string> = {
  live: 'bg-secondary',
  pending_verification: 'bg-tertiary',
  dormant: 'bg-outline',
};

export function U27GoldenDeskDark({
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
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U27_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-6 py-6 lg:px-8">
        {/* Header Bar */}
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/campaigns"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {content.backToCampaignsLabel}
              </Link>
              <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-secondary">
                <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                {content.eyebrow}
              </span>
              {statusBadgeSlot}
            </div>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface lg:text-3xl">
              {content.campaign.name}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshState === 'loading'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest disabled:opacity-60 transition-colors"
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
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{content.exportCsvLabel}</span>
              </button>
              <Link
                href="/dashboard/first-value"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container hover:opacity-95 transition-opacity"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{content.createCampaignLabel}</span>
              </Link>
            </div>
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
          </div>
        </header>

        {/* 4-Column Dark Telemetry KPI Grid with Bottom Progress Bars */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <article
              key={kpi.id}
              className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-[28px] border border-outline-variant/15 bg-surface-container-lowest p-5 transition-colors hover:bg-surface-container-low"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                  {kpi.label}
                </span>
                <span
                  className={`material-symbols-outlined text-[20px] ${KPI_ICON_TONE[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-headline text-3xl font-bold tracking-tight tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {kpi.footnote}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className={`h-full rounded-full ${KPI_BAR_TONE[kpi.accent]}`}
                  style={{ width: `${Math.max(kpi.progressPercent, 6)}%` }}
                />
              </div>
            </article>
          ))}
        </section>

        {/* Financial Truth / Zero-Synthetic Enforcement Banner */}
        <section
          aria-label={content.truthBannerTitle}
          className="relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-[28px] border border-outline-variant/15 bg-surface-container-lowest p-5 md:flex-row md:items-center"
        >
          <div className="absolute inset-y-0 left-0 w-1.5 bg-secondary" aria-hidden="true" />
          <div className="flex items-start gap-4 pl-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container/25 text-secondary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                verified_user
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                  {content.truthBannerTitle}
                </span>
                {truthBadgeSlot}
              </div>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {content.truthBannerDescription}
              </p>
            </div>
          </div>

          <a
            href="#attribution-ledger"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            {content.truthBannerActionLabel}
          </a>
        </section>

        {/* Revenue Attribution Timeline Slot */}
        <section className="rounded-[28px] border border-outline-variant/15 bg-surface-container-lowest p-6">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.timelineTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">{content.timelineSubtitle}</p>
            </div>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
              {content.syncedTimeLabel}
            </span>
          </div>
          {attributionChartSlot}
        </section>

        {/* Active Routing & Attribution Ledger */}
        <section
          id="attribution-ledger"
          className="flex flex-col overflow-hidden rounded-[28px] border border-outline-variant/15 bg-surface-container-lowest"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/15 p-6 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.ledgerTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">{content.ledgerSubtitle}</p>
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
                className="min-h-[44px] w-full rounded-full bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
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
                  <tr className="bg-surface-container-low font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                    <th className="px-6 py-3">{content.colCampaignCode}</th>
                    <th className="px-6 py-3">{content.colTargetUrl}</th>
                    <th className="px-6 py-3">{content.colRoutingEndpoint}</th>
                    <th className="px-6 py-3">{content.colClicksConversions}</th>
                    <th className="px-6 py-3">{content.colPendingRevenue}</th>
                    <th className="px-6 py-3">{content.colSettledRevenue}</th>
                    <th className="px-6 py-3 text-right">{content.colStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/10 text-sm text-on-surface">
                  {visibleLinks.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-surface-container-low/60">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-on-surface">{row.name}</span>
                          <span className="font-mono text-xs text-secondary">{row.code}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block max-w-[220px] truncate font-mono text-xs text-on-surface-variant">
                          {row.targetUrl}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <code className="rounded bg-surface-container-high px-2 py-1 font-mono text-xs text-secondary">
                          {row.routingEndpoint}
                        </code>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs tabular-nums">
                        <div className="flex flex-col">
                          <span className="text-on-surface">
                            {formatInteger(row.clicks, content.locale)} /{' '}
                            {formatInteger(row.conversions, content.locale)}
                          </span>
                          <span className="text-secondary">
                            {formatPercent(row.conversionRatePct, content.locale)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold tabular-nums text-tertiary">
                        {formatCurrencyUsd(row.pendingUsd, content.locale)}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs tabular-nums text-on-surface-variant">
                        {formatCurrencyUsd(row.settledUsd, content.locale)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-xs font-medium ${STATUS_BADGE_TONE[row.status]}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_TONE[row.status]}`}
                            aria-hidden="true"
                          />
                          {content.statusLabels[row.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-low px-6 py-3 text-xs text-on-surface-variant">
            <span className="tabular-nums">
              {content.paginationSummary(visibleLinks.length, filteredLinks.length)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="min-h-[44px] rounded-full bg-surface-container-high px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-highest disabled:opacity-50 transition-colors"
              >
                {content.previousLabel}
              </button>
              <span className="px-2 font-mono font-semibold text-on-surface tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                className="min-h-[44px] rounded-full bg-surface-container-high px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-highest disabled:opacity-50 transition-colors"
              >
                {content.nextLabel}
              </button>
            </div>
          </div>
        </section>

        {/* Bottom Verification Strip */}
        <footer className="flex flex-col items-start justify-between gap-3 rounded-[28px] border border-outline-variant/15 bg-surface-container-lowest px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 font-mono text-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
              fingerprint
            </span>
            <span>{content.footerRefLabel}</span>
            <span className="text-on-surface">{content.campaign.id}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface">
            <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider">
              <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
              {content.footerVerifiedLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider text-on-surface-variant">
              <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                bolt
              </span>
              {content.footerStatusLabel}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
