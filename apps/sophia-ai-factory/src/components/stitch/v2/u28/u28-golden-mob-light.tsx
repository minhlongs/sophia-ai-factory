'use client';

import { ArrowRight, CreditCard, ShieldCheck, TrendingUp } from 'lucide-react';
import { Link } from '@/navigation';
import type { U28GoldenVariantProps } from './u28-golden-desk-dark';

function U28MobLightHeader({
  content,
  adjustedCostMCU,
}: {
  content: U28GoldenVariantProps['content'];
  adjustedCostMCU: number;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/15">
      <div className="h-16 px-4 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
              smart_toy
            </span>
          </div>
          <span className="font-headline text-base font-semibold text-on-surface">
            {content.brandName}
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant tabular-nums">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              bolt
            </span>
            <span>{adjustedCostMCU} MCU</span>
          </div>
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

function U28MobLightBottomNav({ content }: { content: U28GoldenVariantProps['content'] }) {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl overflow-x-auto border-t border-outline-variant/15 pb-safe"
      aria-label="Mobile navigation"
    >
      <div className="flex justify-start items-center h-20 px-4 gap-2 min-w-max">
        {content.mobLightNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl bg-primary-container text-on-primary-container font-medium transition-all flex-shrink-0'
                : 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all flex-shrink-0'
            }
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-[11px] truncate max-w-[54px]">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function U28GoldenMobLight({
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
      data-stitch-variant="U28_MOB_LIGHT"
    >
      {/* Fixed Mobile Light Topbar — Approved USER_U28_MOB_LIGHT Shell */}
      {!embeddedInShell && <U28MobLightHeader content={content} adjustedCostMCU={metrics.adjustedCostMCU} />}

      <BodyTag className={embeddedInShell ? 'flex flex-col relative w-full bg-surface flex-grow' : 'flex flex-col relative w-full pt-16 pb-24 bg-surface flex-grow'}>
        <div className={embeddedInShell ? 'mx-auto flex w-full max-w-xl flex-col gap-5' : 'mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8'}>
        {/* Mobile Light Header */}
        <section className="flex items-start justify-between gap-3 pt-1">
          <div className="flex flex-col gap-1.5">
            <span
              data-testid="financial-truth-badge"
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-semibold text-on-primary-container"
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
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface transition-colors hover:bg-surface-container-highest"
          >
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </Link>
        </section>

        {/* 2-Column Mobile Light KPI Cards */}
        <section className="grid grid-cols-2 gap-3">
          <div className="flex flex-col rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {content.kpiRevenueLabel}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                {metrics.roiFormatted}
              </span>
            </div>
            <p className="font-headline text-xl font-bold tabular-nums text-on-surface">
              {metrics.totalRevenueFormatted}
            </p>
            <p className="mt-1 text-[11px] text-on-surface-variant">
              {content.avgPerUnitLabel}: {metrics.avgRevenueFormatted}
            </p>
          </div>

          <div className="flex flex-col rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-1">
              <span className="text-xs font-medium text-on-surface-variant">
                {content.kpiCostLabel}
              </span>
              <span className="rounded bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px] font-medium text-on-surface-variant">
                {metrics.tier}
              </span>
            </div>
            <p className="font-headline text-xl font-bold tabular-nums text-on-surface">
              {metrics.totalCostFormatted}
            </p>
            <p className="mt-1 text-[11px] text-on-surface-variant">
              {content.netResultLabel}: {metrics.netProfitFormatted}
            </p>
          </div>
        </section>

        {/* Unified Ivory Cost & Pricing Card */}
        <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.kpiPricingLabel}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {metrics.multiplier}x
            </span>
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-on-surface">{content.kpiRevenueLabel}</span>
                <span className="font-mono tabular-nums text-on-surface-variant">
                  {metrics.totalRevenueFormatted}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${metrics.revenueProgressPercent}%` }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-on-surface">{content.kpiCostLabel}</span>
                <span className="font-mono tabular-nums text-on-surface-variant">
                  {metrics.totalCostFormatted}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
                <div
                  className="h-full rounded-full bg-secondary-container"
                  style={{ width: `${metrics.costRatioPercent}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-outline-variant/20 pt-2 text-[11px] text-on-surface-variant">
              <span>
                {content.baseMcuLabel}: {metrics.baseCostMCU}
              </span>
              <span>
                {content.adjustedMcuLabel}: {metrics.adjustedCostMCU}
              </span>
            </div>
          </div>
        </section>

        {/* Compact Top Channels Card */}
        <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.topChannelsTitle}
            </h2>
            <span className="font-mono text-xs text-primary tabular-nums">
              {metrics.topChannelCount}
            </span>
          </div>
          {topChannels.length === 0 ? (
            <p className="text-xs text-on-surface-variant">{content.topChannelsEmpty}</p>
          ) : (
            <div className="space-y-2">
              {topChannels.map((ch) => (
                <div
                  key={ch.channel}
                  className="flex items-center justify-between rounded-xl bg-surface p-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-on-surface">{ch.channel}</p>
                    <p className="text-[11px] text-on-surface-variant">
                      {ch.unitCount} {content.unitsLabel} · {ch.roiFormatted}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-on-surface">
                    {ch.revenueFormatted}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Preserved Interactive Slots */}
        <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-sm">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.ledgerSectionTitle}
          </h2>
          {summaryCardsSlot}
          <div className="border-t border-outline-variant/20 pt-3">{channelTableSlot}</div>
        </section>

        {/* Read-Only Payment Rails & Billing CTA */}
        <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4">
          <p className="text-xs text-on-surface-variant">{content.paymentRailsNote}</p>
          <Link
            href="/dashboard/settings?tab=usage"
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container shadow-sm"
          >
            {content.manageBillingLink}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
        </div>
      </BodyTag>

      {/* Fixed Mobile Light Bottom Nav */}
      {!embeddedInShell && <U28MobLightBottomNav content={content} />}
    </div>
  );
}
