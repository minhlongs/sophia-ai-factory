'use client';

import { ArrowLeft, Check, Copy, Plus, RefreshCw, Search, Sparkles, Users, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U26GoldenVariantProps } from './u26-golden-desk-dark';

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U26GoldenMobLight({
  content,
  filteredPartners,
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  statusFilter,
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
      data-stitch-variant="U26_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Executive Studio Ivory Mobile Header with Full-Width Primary Container CTA */}
        <section className="flex flex-col gap-3">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {content.backToDashboardLabel}
          </Link>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="text-xs text-on-surface-variant">{content.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onOpenInviteModal}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-3 text-sm font-semibold text-on-primary-container shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{content.inviteCtaLabel}</span>
          </button>

          <div className="flex flex-col gap-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                  {content.partnerBannerLabel}
                </span>
                {content.partnerBannerCode ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <code className="rounded bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                      {content.partnerBannerCode}
                    </code>
                    {content.partnerBannerMeta && (
                      <span className="truncate text-[11px] text-on-surface-variant">
                        {content.partnerBannerMeta}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="mt-1 block text-xs text-on-surface-variant">
                    {content.noLinkLabel}
                  </span>
                )}
              </div>
              {content.partnerBannerCode && (
                <button
                  type="button"
                  onClick={() =>
                    onCopyEndpoint('self-partner', `/api/r/${content.partnerBannerCode}`)
                  }
                  aria-label={content.copyLinkLabel}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-surface-container-low border border-outline-variant/30 text-primary"
                >
                  {copiedId === 'self-partner' ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
            <Link
              href="/dashboard/monetization"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-surface-container-low border border-outline-variant/30 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-surface-container transition-colors"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <span>{content.payoutCtaLabel}</span>
            </Link>
          </div>
        </section>

        {/* 2x2 Ivory KPI Cards */}
        <section aria-label={content.title} className="grid grid-cols-2 gap-3">
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-2 rounded-xl bg-surface-container-low p-4 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between gap-1 text-on-surface-variant">
                <span className="truncate text-[11px] font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined shrink-0 text-[18px] ${ACCENT_ICON_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="font-headline text-lg font-semibold tabular-nums text-on-surface">
                {kpi.value}
              </div>
              <span className="truncate font-mono text-[11px] font-medium text-primary">
                {kpi.badge}
              </span>
            </div>
          ))}
        </section>

        {/* Ivory Policy Verification Strip */}
        <section
          aria-label={content.policyNoticeTitle}
          className="rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-4 shadow-sm flex flex-col gap-1"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-xs font-semibold text-on-surface">
              {content.policyNoticeTitle}
            </h2>
            <span className="rounded-full bg-primary-container px-2 py-0.5 font-mono text-[10px] font-medium text-on-primary-container">
              {content.policyBadge}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant">{content.policyNoticeBody}</p>
        </section>

        {/* Mobile Ivory Segmented Tabs */}
        <div
          role="tablist"
          aria-label={content.title}
          className="grid grid-cols-2 gap-2 rounded-xl bg-surface-container-low p-1.5 border border-outline-variant/30"
        >
          <button
            type="button"
            role="tab"
            id="u26-mob-light-tab-partners"
            aria-selected={activeTab === 'partners'}
            aria-controls="u26-mob-light-panel-partners"
            onClick={() => onSelectTab('partners')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
              activeTab === 'partners'
                ? 'bg-surface-container-lowest text-primary font-semibold shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{content.partnersTabLabel}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="u26-mob-light-tab-discovery"
            aria-selected={activeTab === 'discovery'}
            aria-controls="u26-mob-light-panel-discovery"
            onClick={() => onSelectTab('discovery')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
              activeTab === 'discovery'
                ? 'bg-surface-container-lowest text-primary font-semibold shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{content.discoveryTabLabel}</span>
          </button>
        </div>

        {/* Search + Refresh Row & 4-State Feedback */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            {activeTab === 'partners' && (
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={content.searchPlaceholder}
                  aria-label={content.searchPlaceholder}
                  className="min-h-[44px] w-full rounded-xl bg-surface-container-low border border-outline-variant/30 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            )}
            <button
              type="button"
              onClick={onRefreshStats}
              disabled={refreshState === 'loading'}
              aria-label={content.refreshIdleLabel}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 px-3 text-xs font-medium text-on-surface shadow-sm hover:bg-surface-container disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshState === 'loading' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {activeTab === 'discovery' && (
                <span>
                  {refreshState === 'loading'
                    ? content.refreshLoadingLabel
                    : content.refreshIdleLabel}
                </span>
              )}
            </button>
          </div>

          {refreshState === 'success' && (
            <p
              role="status"
              className="rounded-xl bg-primary-container px-3 py-2 text-xs font-medium text-on-primary-container"
            >
              {content.refreshSuccessLabel}
            </p>
          )}
          {refreshState === 'error' && refreshError && (
            <p
              role="alert"
              className="rounded-xl bg-error-container border border-error/30 px-3 py-2 text-xs font-medium text-on-error-container"
            >
              {refreshError}
            </p>
          )}
        </div>

        {/* Active Panel */}
        {activeTab === 'discovery' ? (
          <section
            id="u26-mob-light-panel-discovery"
            role="tabpanel"
            aria-labelledby="u26-mob-light-tab-discovery"
            className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
          >
            {discoverySlot}
          </section>
        ) : (
          <section
            id="u26-mob-light-panel-partners"
            role="tabpanel"
            aria-labelledby="u26-mob-light-tab-partners"
            className="flex flex-col gap-3"
          >
            {filteredPartners.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm text-center">
                <h3 className="font-headline text-sm font-semibold text-on-surface">
                  {content.emptyRegistryTitle}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {hasFilters ? content.emptyFilteredBody : content.emptyRegistryBody}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-surface-container-low border border-outline-variant/30 px-4 text-xs font-medium text-on-surface"
                  >
                    {content.resetFilterLabel}
                  </button>
                )}
              </div>
            ) : (
              filteredPartners.map((partner) => (
                <article
                  key={partner.id}
                  className="flex flex-col gap-3 rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block rounded bg-primary-container px-2 py-0.5 font-mono text-[10px] font-medium text-on-primary-container mb-1">
                        {partner.statusLabel}
                      </span>
                      <h3 className="truncate font-headline text-sm font-semibold text-on-surface">
                        {partner.name}
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-medium text-on-surface-variant">
                      {partner.tierLabel}
                    </span>
                  </div>

                  {partner.routingPath && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-container-low px-3 py-2">
                      <span className="truncate font-mono text-xs text-on-surface-variant">
                        {partner.routingPath}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCopyEndpoint(partner.id, partner.routingPath!)}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg bg-surface-container-lowest border border-outline-variant/30 px-2.5 text-xs font-medium text-primary shadow-sm"
                      >
                        {copiedId === partner.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{content.copiedLabel}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{content.copyLinkLabel}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 border-t border-outline-variant/25 pt-2.5">
                    <div>
                      <div className="text-[10px] text-on-surface-variant">{content.colTierRate}</div>
                      <div className="font-mono text-xs font-semibold text-on-surface">
                        {partner.rateFormatted}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-on-surface-variant">{content.colPending}</div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-secondary">
                        {partner.pendingFormatted}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-on-surface-variant">{content.colSettled}</div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-primary">
                        {partner.settledFormatted}
                      </div>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  );
}
