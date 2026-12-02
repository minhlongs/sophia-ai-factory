'use client';

import { ArrowLeft, Check, Copy, Plus, RefreshCw, Search, Sparkles, Users, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U26StatusFilter } from './u26-contract';
import type { U26GoldenVariantProps } from './u26-golden-desk-dark';

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U26GoldenDeskLight({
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
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U26_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Executive Studio Ivory Breadcrumb & Header */}
        <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 border border-outline-variant/40 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-on-surface-variant"
              >
                <span>{content.breadcrumbRoot}</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-primary">{content.breadcrumbCurrent}</span>
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRefreshStats}
                disabled={refreshState === 'loading'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-lowest border border-outline-variant/40 px-5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary shadow-sm hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{content.inviteCtaLabel}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="max-w-3xl text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container-lowest border border-outline-variant/30 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {content.partnerBannerLabel}
              </span>
              {content.partnerBannerCode ? (
                <>
                  <code className="rounded-lg bg-primary/10 px-3 py-1 font-mono text-xs font-semibold text-primary">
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
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low border border-outline-variant/30 px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {copiedId === 'self-partner' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <span>{content.payoutCtaLabel}</span>
            </Link>
          </div>

          {refreshState === 'success' && (
            <p
              role="status"
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary-container px-3 py-2 text-xs font-medium text-on-primary-container"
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
        </section>

        {/* 4-Column Executive Studio Ivory KPI Cards */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                  {kpi.label}
                </span>
                <span
                  className={`material-symbols-outlined text-[20px] ${ACCENT_ICON_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className="text-xs font-medium text-on-surface-variant">{kpi.footnote}</span>
              </div>
            </div>
          ))}
        </section>

        {/* Single-Row Horizontal Policy Verification Banner (Distinct Ivory Topology) */}
        <section
          aria-label={content.policySectionTitle}
          className="relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/30 shadow-sm md:flex-row md:items-center"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                security
              </span>
            </div>
            <div className="flex max-w-3xl flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.policyNoticeTitle}
                </h2>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                  {content.policyBadge}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant">{content.policyNoticeBody}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab(activeTab === 'discovery' ? 'partners' : 'discovery')}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 px-5 py-2 text-sm font-medium text-on-surface shadow-sm hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {activeTab === 'discovery' ? content.partnersTabLabel : content.discoveryTabLabel}
            </span>
          </button>
        </section>

        {/* Tabbed Main Surface Card */}
        <section className="flex flex-col gap-6 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-outline-variant/25 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div role="tablist" aria-label={content.title} className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="tab"
                id="u26-light-tab-partners"
                aria-selected={activeTab === 'partners'}
                aria-controls="u26-light-panel-partners"
                onClick={() => onSelectTab('partners')}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  activeTab === 'partners'
                    ? 'bg-primary-container text-on-primary-container font-semibold'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>{content.partnersTabLabel}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="u26-light-tab-discovery"
                aria-selected={activeTab === 'discovery'}
                aria-controls="u26-light-panel-discovery"
                onClick={() => onSelectTab('discovery')}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  activeTab === 'discovery'
                    ? 'bg-primary-container text-on-primary-container font-semibold'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{content.discoveryTabLabel}</span>
              </button>
            </div>

            {activeTab === 'partners' && (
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
                    className="min-h-[44px] w-64 rounded-full bg-surface-container-low border border-outline-variant/30 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value as U26StatusFilter)}
                  aria-label={content.colStatus}
                  className="min-h-[44px] rounded-full bg-surface-container-low border border-outline-variant/30 px-4 text-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="all">{content.filterAllLabel}</option>
                  <option value="active">{content.filterActiveLabel}</option>
                  <option value="pending">{content.filterPendingLabel}</option>
                </select>
              </div>
            )}
          </div>

          {activeTab === 'discovery' ? (
            <div
              id="u26-light-panel-discovery"
              role="tabpanel"
              aria-labelledby="u26-light-tab-discovery"
            >
              {discoverySlot}
            </div>
          ) : (
            <div
              id="u26-light-panel-partners"
              role="tabpanel"
              aria-labelledby="u26-light-tab-partners"
              className="flex flex-col gap-4"
            >
              <div>
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  {content.registryTitle}
                </h3>
                <p className="mt-0.5 text-sm text-on-surface-variant">{content.registrySubtitle}</p>
              </div>

              {filteredPartners.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-surface-container-low border border-outline-variant/25 px-6 py-12 text-center">
                  <h4 className="font-headline text-base font-semibold text-on-surface">
                    {content.emptyRegistryTitle}
                  </h4>
                  <p className="max-w-md text-sm text-on-surface-variant">
                    {hasFilters ? content.emptyFilteredBody : content.emptyRegistryBody}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    {hasFilters ? (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="inline-flex min-h-[44px] items-center rounded-full bg-surface-container-lowest border border-outline-variant/30 px-5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
                      >
                        {content.resetFilterLabel}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenInviteModal}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary shadow-sm hover:opacity-90 transition-opacity"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>{content.inviteCtaLabel}</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-outline-variant/30 font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                        <th className="py-3.5 px-4">{content.colPartner}</th>
                        <th className="py-3.5 px-4">{content.colTierRate}</th>
                        <th className="py-3.5 px-4">{content.colRouting}</th>
                        <th className="py-3.5 px-4">{content.colPending}</th>
                        <th className="py-3.5 px-4">{content.colSettled}</th>
                        <th className="py-3.5 px-4 text-right">{content.colActions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20 text-sm">
                      {filteredPartners.map((partner) => (
                        <tr
                          key={partner.id}
                          className="hover:bg-surface-container-low/70 transition-colors"
                        >
                          <td className="py-4 px-4">
                            <div className="flex flex-col gap-1">
                              <span className="font-semibold text-on-surface">{partner.name}</span>
                              <span className="w-fit rounded bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                                {partner.codeOrEmail}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex flex-col">
                              <span className="font-medium text-on-surface">{partner.tierLabel}</span>
                              <span className="font-mono text-xs text-on-surface-variant">
                                {partner.rateFormatted} • {partner.statusLabel}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            {partner.routingPath ? (
                              <code className="rounded bg-surface-container-low px-2.5 py-1 font-mono text-xs text-on-surface">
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
                          <td className="py-4 px-4 font-mono tabular-nums text-on-surface-variant">
                            {partner.settledFormatted}
                          </td>
                          <td className="py-4 px-4 text-right">
                            {partner.routingPath ? (
                              <button
                                type="button"
                                onClick={() => onCopyEndpoint(partner.id, partner.routingPath!)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low border border-outline-variant/30 px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                {copiedId === partner.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
