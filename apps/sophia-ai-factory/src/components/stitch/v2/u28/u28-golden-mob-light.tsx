'use client';

import { ArrowRight, CreditCard, ShieldCheck, TrendingUp } from 'lucide-react';
import { Link } from '@/navigation';
import type { U28GoldenVariantProps } from './u28-golden-desk-dark';

export function U28GoldenMobLight({
  content,
  title,
  subtitle,
  metrics,
  topChannels,
  summaryCardsSlot,
  channelTableSlot,
}: U28GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U28_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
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
            href="/dashboard/billing"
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
            href="/dashboard/billing"
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container shadow-sm"
          >
            {content.manageBillingLink}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
