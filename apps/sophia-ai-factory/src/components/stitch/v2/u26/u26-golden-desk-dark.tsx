'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, Check, Copy, Plus, RefreshCw, Search, Sparkles, Users, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type {
  U26Content,
  U26FormattedPartner,
  U26RefreshState,
  U26StatusFilter,
  U26Tab,
} from './u26-contract';

export interface U26GoldenVariantProps {
  content: U26Content;
  filteredPartners: readonly U26FormattedPartner[];
  activeTab: U26Tab;
  onSelectTab: (tab: U26Tab) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: U26StatusFilter;
  onStatusFilterChange: (value: U26StatusFilter) => void;
  onResetFilters: () => void;
  onOpenInviteModal: () => void;
  onRefreshStats: () => void;
  refreshState: U26RefreshState;
  refreshError: string | null;
  copiedId: string | null;
  onCopyEndpoint: (id: string, routingPath: string) => void;
  discoverySlot: ReactNode;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

const ACCENT_BADGE_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container border-primary/25 text-on-primary-container',
  secondary: 'bg-secondary/10 border-secondary/25 text-secondary',
  tertiary: 'bg-tertiary/10 border-tertiary/25 text-tertiary',
};

const STATUS_DOT_CLASSES: Record<U26FormattedPartner['status'], string> = {
  active: 'bg-tertiary',
  pending: 'bg-secondary',
  suspended: 'bg-outline',
};

export function U26GoldenDeskDark({
  content,
  filteredPartners,
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  onOpenInviteModal,
  onRefreshStats,
  refreshState,
  refreshError,
  copiedId,
  onCopyEndpoint,
  discoverySlot,
}: U26GoldenVariantProps) {
  const hasFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U26_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 border border-secondary/20 px-3 py-1 font-mono text-xs font-medium uppercase tracking-wider text-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
                  {content.statusBadge}
                </span>
                <span className="font-mono text-xs text-on-surface-variant">{content.eyebrow}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRefreshStats}
                  disabled={refreshState === 'loading'}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high border border-outline-variant/30 px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-highest disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshState === 'loading' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {refreshState === 'loading'
                      ? content.refreshLoadingLabel
                      : content.refreshIdleLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenInviteModal}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary-container hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{content.inviteCtaLabel}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container border border-outline-variant/20 px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                  {content.partnerBannerLabel}
                </span>
                {content.partnerBannerCode ? (
                  <>
                    <code className="rounded-lg bg-surface-container-high border border-primary/25 px-3 py-1 font-mono text-xs font-semibold text-secondary">
                      {content.partnerBannerCode}
                    </code>
                    {content.partnerBannerMeta && (
                      <span className="text-xs text-on-surface-variant">
                        {content.partnerBannerMeta}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onCopyEndpoint('self-partner', `/api/r/${content.partnerBannerCode}`)
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {copiedId === 'self-partner' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                          <span>{content.copiedLabel}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{content.copyLinkLabel}</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-on-surface-variant">{content.noLinkLabel}</span>
                )}
              </div>

              <Link
                href="/dashboard/monetization"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-secondary/15 border border-secondary/30 px-4 py-2 text-xs font-semibold text-secondary hover:bg-secondary/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                <span>{content.payoutCtaLabel}</span>
              </Link>
            </div>

            {refreshState === 'success' && (
              <p
                role="status"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-tertiary/10 border border-tertiary/25 px-3 py-2 text-xs font-medium text-tertiary"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {content.refreshSuccessLabel}
              </p>
            )}
            {refreshState === 'error' && refreshError && (
              <p
                role="alert"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-error-container border border-error/30 px-3 py-2 text-xs font-medium text-on-error-container"
              >
                {refreshError}
              </p>
            )}
          </div>
        </section>

        {/* 4-Column Expressive Dark KPI Strip */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-[28px] bg-surface-container p-6 border border-outline-variant/20"
            >
              <div className="pointer-events-none absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-primary/5 blur-xl" />
              <div className="relative z-10 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-on-surface-variant">
                  <span className="text-xs font-medium uppercase tracking-wider">{kpi.label}</span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${ACCENT_BADGE_CLASSES[kpi.accent]}`}
                  >
                    {kpi.badge}
                  </span>
                </div>
                <div className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </div>
              </div>
              <div className="relative z-10 flex items-center justify-between gap-2 border-t border-outline-variant/15 pt-3 text-xs text-on-surface-variant">
                <span className="truncate">{kpi.footnote}</span>
                <span
                  className={`material-symbols-outlined shrink-0 text-[18px] ${ACCENT_ICON_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Attribution Engine & Policy Enforcement Card (Dark Dual-Progress Split) */}
        <section
          aria-label={content.policySectionTitle}
          className="rounded-[28px] bg-surface-container p-6 border border-outline-variant/20 flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2 border-b border-outline-variant/15 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[20px] text-secondary"
                  aria-hidden="true"
                >
                  verified_user
                </span>
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {content.policySectionTitle}
                </h2>
              </div>
              <p className="mt-1 text-sm text-on-surface-variant">{content.policySectionSubtitle}</p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-surface-container-high border border-outline-variant/20 px-4 py-1.5 font-mono text-xs font-medium text-on-surface">
              <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
              {content.policyBadge}
            </span>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-surface-container-high border border-secondary/20 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary/10 text-secondary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                shield
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-sm font-semibold text-on-surface">
                {content.policyNoticeTitle}
              </h3>
              <p className="text-sm text-on-surface-variant">{content.policyNoticeBody}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col justify-between gap-3 rounded-2xl bg-surface-container-high border border-outline-variant/15 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-secondary" aria-hidden="true" />
                  <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface">
                    {content.pendingBarLabel}
                  </span>
                </div>
                <span className="font-headline text-lg font-semibold tabular-nums text-secondary">
                  {content.pendingBarValue}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-lowest">
                <div
                  className="h-full rounded-full bg-secondary transition-all"
                  style={{ width: `${content.pendingBarPercent}%` }}
                />
              </div>
              <p className="text-xs text-on-surface-variant">{content.pendingBarFootnote}</p>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl bg-surface-container-high border border-outline-variant/15 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-tertiary" aria-hidden="true" />
                  <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface">
                    {content.settledBarLabel}
                  </span>
                </div>
                <span className="font-headline text-lg font-semibold tabular-nums text-tertiary">
                  {content.settledBarValue}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-lowest">
                <div
                  className="h-full rounded-full bg-tertiary transition-all"
                  style={{ width: `${content.settledBarPercent}%` }}
                />
              </div>
              <p className="text-xs text-on-surface-variant">{content.settledBarFootnote}</p>
            </div>
          </div>
        </section>

        {/* Primary Tab Switcher: Partners & Links vs Offer Discovery */}
        <div
          role="tablist"
          aria-label={content.title}
          className="flex flex-wrap items-center gap-2 border-b border-outline-variant/20 pb-3"
        >
          <button
            type="button"
            role="tab"
            id="u26-tab-partners"
            aria-selected={activeTab === 'partners'}
            aria-controls="u26-panel-partners"
            onClick={() => onSelectTab('partners')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              activeTab === 'partners'
                ? 'bg-primary-container text-on-primary-container font-semibold'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{content.partnersTabLabel}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="u26-tab-discovery"
            aria-selected={activeTab === 'discovery'}
            aria-controls="u26-panel-discovery"
            onClick={() => onSelectTab('discovery')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              activeTab === 'discovery'
                ? 'bg-primary-container text-on-primary-container font-semibold'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{content.discoveryTabLabel}</span>
          </button>
        </div>

        {/* Tab Panels */}
        {activeTab === 'discovery' ? (
          <section
            id="u26-panel-discovery"
            role="tabpanel"
            aria-labelledby="u26-tab-discovery"
            className="rounded-[28px] bg-surface-container p-6 border border-outline-variant/20"
          >
            {discoverySlot}
          </section>
        ) : (
          <section
            id="u26-panel-partners"
            role="tabpanel"
            aria-labelledby="u26-tab-partners"
            className="rounded-[28px] bg-surface-container p-6 border border-outline-variant/20 flex flex-col gap-5"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {content.registryTitle}
                </h2>
                <p className="mt-0.5 text-sm text-on-surface-variant">{content.registrySubtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={content.searchPlaceholder}
                    aria-label={content.searchPlaceholder}
                    className="min-h-[44px] w-64 rounded-full bg-surface-container-high border border-outline-variant/25 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value as U26StatusFilter)}
                  aria-label={content.colStatus}
                  className="min-h-[44px] rounded-full bg-surface-container-high border border-outline-variant/25 px-4 text-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="all">{content.filterAllLabel}</option>
                  <option value="active">{content.filterActiveLabel}</option>
                  <option value="pending">{content.filterPendingLabel}</option>
                </select>
              </div>
            </div>

            {filteredPartners.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-surface-container-low border border-outline-variant/15 px-6 py-12 text-center">
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  {content.emptyRegistryTitle}
                </h3>
                <p className="max-w-md text-sm text-on-surface-variant">
                  {hasFilters ? content.emptyFilteredBody : content.emptyRegistryBody}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                  {hasFilters ? (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="inline-flex min-h-[44px] items-center rounded-full bg-surface-container-high px-5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                    >
                      {content.resetFilterLabel}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onOpenInviteModal}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary-container hover:opacity-90 transition-opacity"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>{content.inviteCtaLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTab('discovery')}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high border border-outline-variant/25 px-5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                      >
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>{content.discoveryTabLabel}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-outline-variant/20 font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                      <th className="py-3.5 px-4">{content.colPartner}</th>
                      <th className="py-3.5 px-4">{content.colTierRate}</th>
                      <th className="py-3.5 px-4">{content.colRouting}</th>
                      <th className="py-3.5 px-4">{content.colPending}</th>
                      <th className="py-3.5 px-4">{content.colSettled}</th>
                      <th className="py-3.5 px-4">{content.colStatus}</th>
                      <th className="py-3.5 px-4 text-right">{content.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/15 text-sm">
                    {filteredPartners.map((partner) => (
                      <tr
                        key={partner.id}
                        className="hover:bg-surface-container-high/50 transition-colors"
                      >
                        <td className="py-4 px-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-on-surface">{partner.name}</span>
                            <span className="font-mono text-xs text-secondary">
                              {partner.codeOrEmail}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-on-surface">{partner.tierLabel}</span>
                            <span className="font-mono text-xs text-on-surface-variant">
                              {partner.rateFormatted}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {partner.routingPath ? (
                            <code className="rounded-lg bg-surface-container-high border border-outline-variant/15 px-2.5 py-1 font-mono text-xs text-secondary">
                              {partner.routingPath}
                            </code>
                          ) : (
                            <span className="text-xs text-on-surface-variant">
                              {content.noLinkLabel}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 font-mono font-semibold tabular-nums text-secondary">
                          {partner.pendingFormatted}
                        </td>
                        <td className="py-4 px-4 font-mono tabular-nums text-on-surface">
                          {partner.settledFormatted}
                        </td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-medium text-on-surface">
                            <span
                              className={`h-2 w-2 rounded-full ${STATUS_DOT_CLASSES[partner.status]}`}
                              aria-hidden="true"
                            />
                            {partner.statusLabel}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          {partner.routingPath ? (
                            <button
                              type="button"
                              onClick={() => onCopyEndpoint(partner.id, partner.routingPath!)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              {copiedId === partner.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                                  <span>{content.copiedLabel}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{content.copyLinkLabel}</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="font-mono text-xs text-on-surface-variant">
                              {partner.createdDateFormatted}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
