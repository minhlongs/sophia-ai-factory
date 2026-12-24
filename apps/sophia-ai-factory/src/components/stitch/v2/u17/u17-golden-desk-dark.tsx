'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, Plus, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U17Content, U17StudioMetrics } from './u17-contract';

export interface U17GoldenVariantProps {
  content: U17Content;
  metrics: U17StudioMetrics;
  onOpenTemplateModal: () => void;
  onOpenWithdrawModal: () => void;
  errorAlertSlot: ReactNode;
  tabsSlot: ReactNode;
  modalsSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

function DeskDarkKpiGrid({ content, metrics }: { content: U17Content; metrics: U17StudioMetrics }) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <article className="relative overflow-hidden rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/5 blur-2xl" />
        <div className="mb-4 flex items-center justify-between">
          <span className="font-body text-xs font-medium text-on-surface-variant">
            {content.kpiGrossLabel}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high text-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              payments
            </span>
          </div>
        </div>
        <p className="mb-3 font-headline text-3xl font-semibold tabular-nums text-on-surface">
          {metrics.grossEarningsFormatted}
        </p>
        <p className="border-t border-outline-variant/15 pt-2.5 font-body text-xs text-on-surface-variant">
          {content.kpiGrossHint}
        </p>
      </article>

      <article className="relative overflow-hidden rounded-2xl bg-surface-container p-6 border border-primary/30">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/10 blur-2xl" />
        <div className="mb-4 flex items-center justify-between">
          <span className="font-body text-xs font-medium text-primary">
            {content.kpiRoyaltyLabel}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              trending_up
            </span>
          </div>
        </div>
        <p className="mb-3 font-headline text-3xl font-semibold tabular-nums text-on-surface">
          {metrics.creatorRoyaltyFormatted}
        </p>
        <p className="border-t border-outline-variant/15 pt-2.5 font-body text-xs text-on-surface-variant">
          {content.kpiRoyaltyHint}
        </p>
      </article>

      <article className="relative overflow-hidden rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="mb-4 flex items-center justify-between">
          <span className="font-body text-xs font-medium text-on-surface-variant">
            {content.kpiBalanceLabel}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high text-tertiary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              account_balance_wallet
            </span>
          </div>
        </div>
        <p className="mb-3 font-headline text-3xl font-semibold tabular-nums text-tertiary">
          {metrics.availableBalanceFormatted}
        </p>
        <p className="border-t border-outline-variant/15 pt-2.5 font-body text-xs text-on-surface-variant">
          {content.kpiBalanceHint}
        </p>
      </article>

      <article className="relative overflow-hidden rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/5 blur-2xl" />
        <div className="mb-4 flex items-center justify-between">
          <span className="font-body text-xs font-medium text-on-surface-variant">
            {content.kpiTemplatesLabel}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high text-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              auto_awesome
            </span>
          </div>
        </div>
        <div className="mb-3 flex items-baseline gap-2">
          <span className="font-headline text-3xl font-semibold tabular-nums text-on-surface">
            {metrics.templateCount}
          </span>
          <span className="font-mono text-xs text-on-surface-variant">
            ({metrics.totalUses} {content.kpiUsesSuffix})
          </span>
        </div>
        <p className="border-t border-outline-variant/15 pt-2.5 font-mono text-xs text-on-surface-variant">
          {metrics.averageRatingFormatted} / 5.0 ({metrics.totalReviews} {content.kpiReviewsSuffix})
        </p>
      </article>
    </section>
  );
}

function DeskDarkUtilityGrid({
  content,
  metrics,
  onOpenWithdrawModal,
}: {
  content: U17Content;
  metrics: U17StudioMetrics;
  onOpenWithdrawModal: () => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-6 rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
        <div>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-headline text-base font-semibold text-on-surface">
              {content.settlementTitle}
            </h3>
            <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-xs text-primary">
              {content.settlementBadge}
            </span>
          </div>
          <div className="mb-4 flex items-baseline gap-2">
            <span className="font-headline text-4xl font-semibold tabular-nums text-on-surface">
              {metrics.availableBalanceFormatted}
            </span>
            <span className="font-body text-sm text-on-surface-variant">
              {content.settlementBalanceHint}
            </span>
          </div>
          <p className="font-body text-sm text-on-surface-variant">
            {content.settlementDescription}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-outline-variant/15 pt-4">
          <button
            type="button"
            onClick={onOpenWithdrawModal}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              payments
            </span>
            {content.usdtRailLabel}
          </button>
          <button
            type="button"
            onClick={onOpenWithdrawModal}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-surface-container-high px-4 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-highest border border-outline-variant/20 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              qr_code_2
            </span>
            {content.vietQrRailLabel}
          </button>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-6 rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
        <div>
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-base font-semibold text-on-surface">
                {content.protocolTitle}
              </h3>
              <p className="mt-1 font-body text-xs text-on-surface-variant">
                {content.protocolSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs text-emerald-400">
              {content.protocolBadge}
            </span>
          </div>
          <div className="space-y-3">
            {content.protocolItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-3.5 border border-outline-variant/15"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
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
                <span className="shrink-0 font-mono text-xs text-primary">{item.statusLabel}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-outline-variant/15 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.protocolFooterNote}
          </span>
          <Link
            href="/settings"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            {content.settingsLinkLabel}
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}

export function U17GoldenDeskDark({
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
      data-stitch-variant="U17_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-8 pt-8 pb-24">
        <section className="flex flex-col gap-5 border-b border-outline-variant/20 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3.5 py-1.5 border border-outline-variant/25">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span className="font-mono text-xs text-on-surface-variant">{content.statusBadge}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenWithdrawModal}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high border border-outline-variant/25 transition-colors"
              >
                <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                {content.withdrawCta}
              </button>
              <button
                type="button"
                onClick={onOpenTemplateModal}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {content.newTemplateCta}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.eyebrow}
            </span>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="max-w-3xl font-body text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>
        </section>

        {errorAlertSlot}

        <DeskDarkKpiGrid content={content} metrics={metrics} />

        <section
          aria-label={content.registryTitle}
          className="rounded-2xl bg-surface-container p-6 border border-outline-variant/20 flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/15 pb-4">
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.registryTitle}
              </h2>
              <p className="mt-1 font-body text-sm text-on-surface-variant">
                {content.registrySubtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-xl bg-surface-container-high px-3 py-1.5 font-mono text-xs text-on-surface-variant">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              {content.registryLiveBadge}
            </span>
          </div>
          <div className="space-y-6">{tabsSlot}</div>
        </section>

        <DeskDarkUtilityGrid
          content={content}
          metrics={metrics}
          onOpenWithdrawModal={onOpenWithdrawModal}
        />
      </div>

      {modalsSlot}
    </div>
  );
}
