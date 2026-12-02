'use client';

import { ArrowLeft, Check, Copy, Plus, RefreshCw, Search, Sparkles, Users, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U26FormattedPartner } from './u26-contract';
import type { U26GoldenVariantProps } from './u26-golden-desk-dark';

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

const STATUS_DOT_CLASSES: Record<U26FormattedPartner['status'], string> = {
  active: 'bg-tertiary',
  pending: 'bg-secondary',
  suspended: 'bg-outline',
};

export function U26GoldenMobDark({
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
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U26_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Dark Header */}
        <section className="flex flex-col gap-3">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {content.backToDashboardLabel}
          </Link>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="mt-1 text-xs text-on-surface-variant">{content.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onOpenInviteModal}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-primary-container px-3.5 py-2 text-xs font-semibold text-on-primary-container shadow-sm active:scale-95 transition-transform"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{content.inviteCtaLabel}</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5 rounded-2xl bg-surface-container border border-outline-variant/20 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                  {content.partnerBannerLabel}
                </span>
                {content.partnerBannerCode ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <code className="rounded-lg bg-surface-container-high border border-primary/25 px-2.5 py-0.5 font-mono text-xs font-semibold text-secondary">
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
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface-variant hover:text-secondary"
                >
                  {copiedId === 'self-partner' ? (
                    <Check className="h-4 w-4 text-tertiary" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
            <Link
              href="/dashboard/monetization"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-secondary/15 border border-secondary/30 px-3.5 py-2 text-xs font-semibold text-secondary hover:bg-secondary/20 transition-colors"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <span>{content.payoutCtaLabel}</span>
            </Link>
          </div>
        </section>

        {/* 2x2 Mobile Dark KPI Grid */}
        <section aria-label={content.title} className="grid grid-cols-2 gap-3">
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="relative flex flex-col justify-between gap-2 overflow-hidden rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between gap-1 text-on-surface-variant">
                <span className="truncate text-[11px] font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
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
              <span className="truncate font-mono text-[11px] text-on-surface-variant">
                {kpi.badge}
              </span>
            </div>
          ))}
        </section>

        {/* Compact Policy Notice */}
        <section
          aria-label={content.policyNoticeTitle}
          className="rounded-2xl bg-surface-container-low border border-secondary/20 p-4 flex flex-col gap-1"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-xs font-semibold text-on-surface">
              {content.policyNoticeTitle}
            </h2>
            <span className="rounded-full bg-secondary/10 px-2 py-0.5 font-mono text-[10px] font-medium text-secondary">
              {content.policyBadge}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant">{content.policyNoticeBody}</p>
        </section>

        {/* Mobile Segmented Tabs */}
        <div
          role="tablist"
          aria-label={content.title}
          className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-container-low p-1.5 border border-outline-variant/15"
        >
          <button
            type="button"
            role="tab"
            id="u26-mob-dark-tab-partners"
            aria-selected={activeTab === 'partners'}
            aria-controls="u26-mob-dark-panel-partners"
            onClick={() => onSelectTab('partners')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
              activeTab === 'partners'
                ? 'bg-primary-container text-on-primary-container font-semibold'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{content.partnersTabLabel}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="u26-mob-dark-tab-discovery"
            aria-selected={activeTab === 'discovery'}
            aria-controls="u26-mob-dark-panel-discovery"
            onClick={() => onSelectTab('discovery')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
              activeTab === 'discovery'
                ? 'bg-primary-container text-on-primary-container font-semibold'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{content.discoveryTabLabel}</span>
          </button>
        </div>

        {/* Search + Refresh Controls & Async Status Feedback */}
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
                  className="min-h-[44px] w-full rounded-xl bg-surface-container border border-outline-variant/20 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            )}
            <button
              type="button"
              onClick={onRefreshStats}
              disabled={refreshState === 'loading'}
              aria-label={content.refreshIdleLabel}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface-container border border-outline-variant/20 px-3 text-xs font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-60"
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
              className="rounded-xl bg-tertiary/10 border border-tertiary/25 px-3 py-2 text-xs font-medium text-tertiary"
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
            id="u26-mob-dark-panel-discovery"
            role="tabpanel"
            aria-labelledby="u26-mob-dark-tab-discovery"
            className="rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
          >
            {discoverySlot}
          </section>
        ) : (
          <section
            id="u26-mob-dark-panel-partners"
            role="tabpanel"
            aria-labelledby="u26-mob-dark-tab-partners"
            className="flex flex-col gap-3"
          >
            {filteredPartners.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container p-6 border border-outline-variant/15 text-center">
                <h3 className="font-headline text-sm font-semibold text-on-surface">
                  {content.emptyRegistryTitle}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {hasFilters ? content.emptyFilteredBody : content.emptyRegistryBody}
                </p>
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-surface-container-high px-4 text-xs font-medium text-on-surface"
                  >
                    {content.resetFilterLabel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenInviteModal}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary-container px-4 text-xs font-semibold text-on-primary-container"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{content.inviteCtaLabel}</span>
                  </button>
                )}
              </div>
            ) : (
              filteredPartners.map((partner) => (
                <article
                  key={partner.id}
                  className="flex flex-col gap-3 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT_CLASSES[partner.status]}`}
                          aria-hidden="true"
                        />
                        <h3 className="truncate font-headline text-sm font-semibold text-on-surface">
                          {partner.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-xs text-tertiary">
                        {partner.routingPath ?? partner.codeOrEmail}
                      </p>
                    </div>
                    {partner.routingPath && (
                      <button
                        type="button"
                        onClick={() => onCopyEndpoint(partner.id, partner.routingPath!)}
                        aria-label={content.copyLinkLabel}
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface-variant hover:text-secondary"
                      >
                        {copiedId === partner.id ? (
                          <Check className="h-4 w-4 text-tertiary" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-container-low/60 px-3 py-2.5">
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
                      <div className="font-mono text-xs font-semibold tabular-nums text-tertiary">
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
