'use client';

import { ArrowRight, CreditCard, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { Link } from '@/navigation';
import type { U28GoldenVariantProps } from './u28-golden-desk-dark';

function U28MobDarkHeader({
  content,
  adjustedCostMCU,
}: {
  content: U28GoldenVariantProps['content'];
  adjustedCostMCU: number;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
      <div className="h-16 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="font-headline text-base font-bold text-primary tracking-tight">
            SOPHIA
          </Link>
          <div className="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-full font-mono text-[11px] text-tertiary tabular-nums">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              bolt
            </span>
            <span>{adjustedCostMCU} MCU</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/monetization"
            locale={content.locale === 'vi' ? 'en' : 'vi'}
            className="flex items-center gap-1 text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg text-xs font-medium"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              language
            </span>
            <span>{content.locale.toUpperCase()}</span>
          </Link>
          <Link
            href="/dashboard/settings"
            aria-label={content.defaultUserLabel}
            className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function U28MobDarkBottomNav({ content }: { content: U28GoldenVariantProps['content'] }) {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)] border-t border-outline-variant/15 pb-safe"
      aria-label="Mobile navigation"
    >
      <div className="flex justify-start gap-1 items-center h-20 px-2 overflow-x-auto">
        {content.mobDarkNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl bg-primary-container/20 text-primary font-bold transition-all shrink-0'
                : 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all shrink-0'
            }
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-[10px] truncate max-w-[48px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function U28GoldenMobDark({
  content,
  title,
  subtitle,
  metrics,
  topChannels,
  summaryCardsSlot,
  channelTableSlot,
  embeddedInShell = false,
}: U28GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full' : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'}
      data-stitch-variant="U28_MOB_DARK"
    >
      {/* Fixed Mobile Dark Topbar — Approved USER_U28_MOB_DARK Shell */}
      {!embeddedInShell && <U28MobDarkHeader content={content} adjustedCostMCU={metrics.adjustedCostMCU} />}

      <BodyTag className={embeddedInShell ? 'flex flex-col relative w-full bg-surface flex-1' : 'flex flex-col relative w-full pt-16 pb-24 bg-surface flex-1'}>
        <div className={embeddedInShell ? 'mx-auto flex w-full max-w-xl flex-col gap-5' : 'mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8'}>
        {/* Mobile Dark Header */}
        <section className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <span
              data-testid="financial-truth-badge"
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {content.truthBadgeLabel}
            </span>
            <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
              {title}
            </h1>
            <p className="text-xs text-on-surface-variant">{subtitle}</p>
          </div>
          <Link
            href="/dashboard/settings?tab=usage"
            aria-label={content.billingCtaLabel}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-surface-container text-secondary transition-colors hover:bg-surface-container-high"
          >
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </Link>
        </section>

        {/* 2-Column Mobile Dark KPI Grid */}
        <section className="grid grid-cols-2 gap-3">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant/15 bg-surface-container-low p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                {content.kpiRevenueLabel}
              </span>
              <TrendingUp className="h-4 w-4 text-secondary" aria-hidden="true" />
            </div>
            <div>
              <p className="font-headline text-xl font-bold tabular-nums text-on-surface">
                {metrics.totalRevenueFormatted}
              </p>
              <span className="mt-1 inline-flex rounded-full bg-tertiary-container/25 px-2 py-0.5 font-mono text-[11px] tabular-nums text-tertiary">
                {metrics.roiFormatted}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant/15 bg-surface-container-low p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                {content.kpiCostLabel}
              </span>
              <Wallet className="h-4 w-4 text-secondary" aria-hidden="true" />
            </div>
            <div>
              <p className="font-headline text-xl font-bold tabular-nums text-on-surface">
                {metrics.totalCostFormatted}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-on-surface-variant">
                {content.netResultLabel}: {metrics.netProfitFormatted}
              </p>
            </div>
          </div>
        </section>

        {/* Stacked Cost & Dynamic Pricing Progress Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.kpiPricingLabel}
            </h2>
            <span className="font-mono text-xs text-secondary">{metrics.tier}</span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-outline-variant/15 bg-surface-container-low p-4">
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                  <span className="font-semibold text-on-surface">{content.kpiRevenueLabel}</span>
                </div>
                <span className="font-mono text-xs tabular-nums text-on-surface">
                  {metrics.avgRevenueFormatted} / {content.unitsLabel}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${metrics.revenueProgressPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-outline-variant/15 bg-surface-container-low p-4">
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                  <span className="font-semibold text-on-surface">{content.adjustedMcuLabel}</span>
                </div>
                <span className="font-mono text-xs tabular-nums text-on-surface">
                  {metrics.adjustedCostMCU} ({metrics.multiplier}x)
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">
                {content.baseMcuLabel}: {metrics.baseCostMCU} · {metrics.unitCountFormatted}{' '}
                {content.unitsLabel}
              </p>
            </div>
          </div>
        </section>

        {/* Top Channels Mobile List */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.topChannelsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
              {metrics.topChannelCount}
            </span>
          </div>
          {topChannels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-outline-variant/25 bg-surface-container-low p-4 text-xs text-on-surface-variant">
              {content.topChannelsEmpty}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {topChannels.map((ch) => (
                <div
                  key={ch.channel}
                  className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-on-surface">{ch.channel}</p>
                    <p className="text-xs text-on-surface-variant">
                      {content.channelCostLabel}: {ch.costFormatted}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums text-tertiary">
                      {ch.revenueFormatted}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-on-surface-variant">
                      {ch.roiFormatted}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Preserved Interactive SummaryCards & ChannelTable Slots */}
        <section className="rounded-2xl border border-outline-variant/15 bg-surface-container-low p-4">
          <h2 className="mb-3 font-headline text-sm font-semibold text-on-surface">
            {content.ledgerSectionTitle}
          </h2>
          {summaryCardsSlot}
          <div className="mt-4">{channelTableSlot}</div>
        </section>

        {/* Truthful Read-Only Billing Link */}
        <section className="rounded-2xl border border-outline-variant/15 bg-surface-container p-4">
          <p className="text-xs text-on-surface-variant">{content.paymentRailsNote}</p>
          <Link
            href="/dashboard/settings?tab=usage"
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container"
          >
            {content.manageBillingLink}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
        </div>
      </BodyTag>

      {/* Fixed Mobile Dark Bottom Nav */}
      {!embeddedInShell && <U28MobDarkBottomNav content={content} />}
    </div>
  );
}
