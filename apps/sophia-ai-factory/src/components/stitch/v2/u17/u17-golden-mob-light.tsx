'use client';

import { ArrowLeft, Plus, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U17GoldenVariantProps } from './u17-golden-desk-dark';

export function U17GoldenMobLight({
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
      data-stitch-variant="U17_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Executive Ivory Mobile Editorial Header */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.breadcrumbRoot}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs font-medium text-primary">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                account_balance_wallet
              </span>
              {metrics.availableBalanceFormatted}
            </span>
          </div>

          <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
            {content.title}
          </h1>
          <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
        </section>

        {errorAlertSlot}

        {/* Featured Ivory Royalty & Balance Card */}
        <section className="flex flex-col gap-4 rounded-[24px] bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-[11px] font-semibold text-on-primary-fixed">
              {content.protocolBadge}
            </span>
            <span className="font-mono text-xs text-on-surface-variant">
              {metrics.averageRatingFormatted} / 5.0
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="font-body text-xs text-on-surface-variant">
              {content.kpiRoyaltyLabel}
            </span>
            <p className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {metrics.creatorRoyaltyFormatted}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-outline-variant/20 pt-3">
            <div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {content.kpiGrossLabel}
              </span>
              <p className="font-headline text-base font-bold tabular-nums text-on-surface">
                {metrics.grossEarningsFormatted}
              </p>
            </div>
            <div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {content.kpiTemplatesLabel}
              </span>
              <p className="font-headline text-base font-bold tabular-nums text-on-surface">
                {metrics.templateCount} • {metrics.totalUses} {content.kpiUsesSuffix}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenWithdrawModal}
            className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-surface-container-high px-4 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            {content.withdrawCta}
          </button>
        </section>

        {/* Ivory Interactive Templates & Withdrawals Workspace */}
        <section
          aria-label={content.registryTitle}
          className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm space-y-5"
        >
          {tabsSlot}
        </section>

        {/* Primary Mobile Action Pill */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenTemplateModal}
            className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {content.newTemplateCta}
          </button>
        </div>
      </div>

      {modalsSlot}
    </div>
  );
}
