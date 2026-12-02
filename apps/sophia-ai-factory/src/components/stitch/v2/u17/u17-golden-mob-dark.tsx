'use client';

import { ArrowLeft, Plus, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U17GoldenVariantProps } from './u17-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

export function U17GoldenMobDark({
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
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U17_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Cinema Dark Mobile Studio Header Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.breadcrumbRoot}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-tertiary">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                {content.protocolBadge}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="font-body text-xs text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {errorAlertSlot}

        {/* Compact 2x2 Dark KPI Bento Grid */}
        <section className="grid grid-cols-2 gap-3">
          <article className="rounded-2xl bg-surface-container p-3.5 border border-outline-variant/20">
            <span className="font-body text-[11px] text-on-surface-variant">
              {content.kpiGrossLabel}
            </span>
            <p className="mt-1 font-headline text-lg font-semibold tabular-nums text-on-surface">
              {metrics.grossEarningsFormatted}
            </p>
          </article>

          <article className="rounded-2xl bg-surface-container p-3.5 border border-primary/35">
            <span className="font-body text-[11px] text-primary">{content.kpiRoyaltyLabel}</span>
            <p className="mt-1 font-headline text-lg font-semibold tabular-nums text-on-surface">
              {metrics.creatorRoyaltyFormatted}
            </p>
          </article>

          <article className="rounded-2xl bg-surface-container p-3.5 border border-outline-variant/20">
            <span className="font-body text-[11px] text-on-surface-variant">
              {content.kpiBalanceLabel}
            </span>
            <p className="mt-1 font-headline text-lg font-semibold tabular-nums text-tertiary">
              {metrics.availableBalanceFormatted}
            </p>
          </article>

          <article className="rounded-2xl bg-surface-container p-3.5 border border-outline-variant/20">
            <span className="font-body text-[11px] text-on-surface-variant">
              {content.kpiTemplatesLabel}
            </span>
            <p className="mt-1 font-headline text-lg font-semibold tabular-nums text-on-surface">
              {metrics.templateCount}
              <span className="ml-1 font-mono text-[11px] font-normal text-on-surface-variant">
                ({metrics.totalUses})
              </span>
            </p>
          </article>
        </section>

        {/* Mobile Quick Studio Action Bar */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenTemplateModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {content.newTemplateCta}
          </button>
          <button
            type="button"
            onClick={onOpenWithdrawModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-surface-container px-3 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high border border-outline-variant/25 transition-colors"
          >
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            {content.withdrawCta}
          </button>
        </div>

        {/* Interactive Templates & Withdrawals Workspace */}
        <section
          aria-label={content.registryTitle}
          className="rounded-2xl bg-surface-container p-4 border border-outline-variant/20 space-y-5"
        >
          {tabsSlot}
        </section>

        {/* Compact Royalty Protocol Guarantees */}
        <section aria-label={content.protocolTitle} className="flex flex-col gap-2.5">
          <h2 className="px-1 font-headline text-sm font-semibold text-on-surface">
            {content.protocolTitle}
          </h2>
          {content.protocolItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-headline text-sm font-medium text-on-surface">
                    {item.title}
                  </p>
                  <p className="truncate font-body text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-primary">{item.statusLabel}</span>
            </div>
          ))}
        </section>
      </div>

      {modalsSlot}
    </div>
  );
}
