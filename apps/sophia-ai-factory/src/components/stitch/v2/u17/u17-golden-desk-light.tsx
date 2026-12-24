'use client';

import { ArrowLeft, Plus, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U17Content, U17StudioMetrics } from './u17-contract';
import type { U17GoldenVariantProps } from './u17-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

function DeskLightRightRail({
  content,
  metrics,
  onOpenTemplateModal,
  onOpenWithdrawModal,
}: {
  content: U17Content;
  metrics: U17StudioMetrics;
  onOpenTemplateModal: () => void;
  onOpenWithdrawModal: () => void;
}) {
  return (
    <aside className="lg:col-span-5 flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              account_balance_wallet
            </span>
            <h3 className="font-headline text-base font-bold text-on-surface">
              {content.settlementTitle}
            </h3>
          </div>
          <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-semibold text-on-primary-fixed">
            {content.protocolBadge}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-surface-container-low p-4">
            <span className="font-body text-xs text-on-surface-variant">
              {content.kpiGrossLabel}
            </span>
            <p className="mt-1 font-headline text-xl font-bold tabular-nums text-on-surface">
              {metrics.grossEarningsFormatted}
            </p>
          </div>
          <div className="rounded-2xl bg-primary-container/40 p-4">
            <span className="font-body text-xs text-primary">{content.kpiRoyaltyLabel}</span>
            <p className="mt-1 font-headline text-xl font-bold tabular-nums text-on-surface">
              {metrics.creatorRoyaltyFormatted}
            </p>
          </div>
          <div className="rounded-2xl bg-surface-container-low p-4">
            <span className="font-body text-xs text-on-surface-variant">
              {content.kpiBalanceLabel}
            </span>
            <p className="mt-1 font-headline text-xl font-bold tabular-nums text-tertiary">
              {metrics.availableBalanceFormatted}
            </p>
          </div>
          <div className="rounded-2xl bg-surface-container-low p-4">
            <span className="font-body text-xs text-on-surface-variant">
              {content.kpiTemplatesLabel}
            </span>
            <p className="mt-1 font-headline text-xl font-bold tabular-nums text-on-surface">
              {metrics.templateCount}
            </p>
            <span className="font-mono text-[11px] text-on-surface-variant">
              {metrics.totalReviews} {content.kpiReviewsSuffix}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTemplateModal}
          className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {content.newTemplateCta}
        </button>
      </section>

      <section className="flex flex-col gap-5 rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary" aria-hidden="true">
              verified_user
            </span>
            <h3 className="font-headline text-base font-bold text-on-surface">
              {content.protocolTitle}
            </h3>
          </div>
          <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant">
            {content.settlementBadge}
          </span>
        </div>
        <p className="font-body text-sm text-on-surface-variant">
          {content.settlementDescription}
        </p>

        <div className="flex flex-col gap-3">
          {content.protocolItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container-low p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-headline text-sm font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="truncate font-body text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-medium text-primary">
                {item.statusLabel}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenWithdrawModal}
          className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-surface-container-high px-5 py-3 text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
        >
          <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
          {content.withdrawCta}
        </button>
      </section>
    </aside>
  );
}

export function U17GoldenDeskLight({
  content,
  metrics,
  onOpenTemplateModal,
  onOpenWithdrawModal,
  errorAlertSlot,
  tabsSlot,
  modalsSlot,
}: U17GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U17_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24">
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-on-surface-variant">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-3.5 py-2 font-body text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.breadcrumbRoot}
            </Link>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              chevron_right
            </span>
            <span className="font-semibold text-primary">{content.breadcrumbCurrent}</span>
          </div>

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl font-body text-base text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenWithdrawModal}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
              >
                <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                {content.withdrawCta}
              </button>
              <button
                type="button"
                onClick={onOpenTemplateModal}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {content.newTemplateCta}
              </button>
            </div>
          </div>
        </section>

        {errorAlertSlot}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-label={content.registryTitle}
            className="lg:col-span-7 flex flex-col gap-6 rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/20 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  edit_note
                </span>
                <div>
                  <h2 className="font-headline text-lg font-bold text-on-surface">
                    {content.registryTitle}
                  </h2>
                  <p className="font-body text-xs text-on-surface-variant">
                    {content.registrySubtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface">
                  {metrics.templateCount} • {metrics.totalUses} {content.kpiUsesSuffix}
                </span>
                <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-semibold text-on-primary-fixed">
                  {metrics.averageRatingFormatted} / 5.0
                </span>
              </div>
            </div>
            <div className="space-y-6">{tabsSlot}</div>
          </section>

          <DeskLightRightRail
            content={content}
            metrics={metrics}
            onOpenTemplateModal={onOpenTemplateModal}
            onOpenWithdrawModal={onOpenWithdrawModal}
          />
        </div>
      </div>

      {modalsSlot}
    </div>
  );
}
