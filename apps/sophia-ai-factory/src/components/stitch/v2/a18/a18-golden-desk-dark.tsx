'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA18CurrencyUsd,
  formatA18Integer,
  formatA18Percent,
  formatA18Ratio,
  resolveA18FinancialTruth,
  type A18Content,
  type A18Telemetry,
} from './a18-contract';

export interface A18GoldenVariantProps {
  content: A18Content;
  telemetry: A18Telemetry;
  dashboardSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

const TIER_STATUS_CLASSES: Record<'OPTIMAL' | 'HEALTHY' | 'COMPRESSED', string> = {
  OPTIMAL: 'bg-primary-container text-on-primary-container',
  HEALTHY: 'bg-secondary/15 text-secondary',
  COMPRESSED: 'bg-error-container text-on-error-container',
};

function DeskDarkKpiGrid({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricMarginLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            trending_up
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA18Percent(telemetry.grossMarginPct, content.locale)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.grossMarginPct >= 75
              ? content.metricMarginOptimalBadge
              : content.metricMarginHealthyBadge}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricCogsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            bolt
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.cogsPerVideoUsd, content.locale, 4)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {formatA18Integer(telemetry.totalVideosCompleted, content.locale)}{' '}
            {content.metricCogsVideosSuffix}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricLtvCacLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            query_stats
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA18Ratio(telemetry.ltvCacRatio, content.locale)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.ltvCacRatio >= 3
              ? content.metricLtvCacHealthyBadge
              : content.metricLtvCacTargetBadge}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricEdgeSavingsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            memory
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.edgeNodeSavingsUsd, content.locale, 2)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {formatA18Integer(telemetry.activeEdgeNodes, content.locale)}{' '}
            {content.metricEdgeNodesSuffix}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkProviderMatrix({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <section
      aria-label={content.providerSectionTitle}
      className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-secondary">
            {content.providerSectionEyebrow}
          </span>
          <h2 className="mt-1 font-headline text-lg font-bold text-on-surface">
            {content.providerSectionTitle}
          </h2>
          <p className="font-body text-sm text-on-surface-variant">
            {content.providerSectionSubtitle}
          </p>
        </div>
      </div>

      {telemetry.providerAllocations.length === 0 ? (
        <p className="rounded-2xl bg-surface-container-lowest p-4 font-body text-sm text-on-surface-variant">
          {content.providerEmptyText}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-sm">
            <thead>
              <tr className="bg-surface-container-lowest/70 font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                <th className="py-3 px-4 rounded-l-xl">{content.providerColumnService}</th>
                <th className="py-3 px-4 text-right">{content.providerColumnJobs}</th>
                <th className="py-3 px-4 text-right">{content.providerColumnShare}</th>
                <th className="py-3 px-4 text-right">{content.providerColumnAvgCost}</th>
                <th className="py-3 px-4 text-right">{content.providerColumnTotalCost}</th>
                <th className="py-3 px-4 text-right rounded-r-xl">
                  {content.providerColumnReliability}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 font-mono text-xs">
              {telemetry.providerAllocations.map((row) => (
                <tr key={row.id} className="hover:bg-surface-container/50 transition-colors">
                  <td className="py-3.5 px-4 font-body text-sm font-medium text-on-surface">
                    {row.displayName}
                  </td>
                  <td className="py-3.5 px-4 text-right text-on-surface-variant tabular-nums">
                    {formatA18Integer(row.successfulJobs, content.locale)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-secondary tabular-nums font-semibold">
                    {formatA18Percent(row.costSharePct, content.locale)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-on-surface-variant tabular-nums">
                    {formatA18CurrencyUsd(row.avgCostPerJobUsd, content.locale, 4)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-on-surface tabular-nums font-semibold">
                    {formatA18CurrencyUsd(row.totalCostUsd, content.locale, 2)}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-on-surface-variant">
                    {formatA18Percent(row.failureRatePct, content.locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/15">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricRevenueLabel}
          </span>
          <p className="mt-1 font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.totalRevenueUsd, content.locale, 2)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/15">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricTotalCostLabel}
          </span>
          <p className="mt-1 font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.totalCogsUsd, content.locale, 2)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/15">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricCustomersLabel}
          </span>
          <p className="mt-1 font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18Integer(telemetry.activePayingCustomers, content.locale)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/15">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricArpuLabel}
          </span>
          <p className="mt-1 font-headline text-lg font-bold text-secondary tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.arpuUsd, content.locale, 2)}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkSideRail({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <aside aria-label={content.safeguardsTitle} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-secondary">
            {content.tierSectionEyebrow}
          </span>
          <h2 className="mt-1 font-headline text-base font-bold text-on-surface">
            {content.tierSectionTitle}
          </h2>
          <p className="mt-0.5 font-body text-xs text-on-surface-variant">
            {content.tierSectionSubtitle}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          {telemetry.tierSnapshots.map((tier) => (
            <div
              key={tier.tier}
              className="rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-sm font-semibold text-on-surface">
                  {content.tierLabels[tier.tier]}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${TIER_STATUS_CLASSES[tier.status]}`}
                >
                  {content.tierStatusLabels[tier.status]}
                </span>
              </div>
              <div className="flex items-center justify-between font-mono text-xs text-on-surface-variant tabular-nums">
                <span>
                  {formatA18Integer(tier.activeSubscribers, content.locale)}{' '}
                  {content.tierSubscribersSuffix}
                </span>
                <span className="font-semibold text-on-surface">
                  {formatA18Percent(tier.grossMarginPct, content.locale)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.safeguardsTitle}
            </h2>
            <p className="mt-1 font-body text-xs text-on-surface-variant">
              {content.safeguardsSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.safeguards.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-headline text-sm font-semibold text-on-surface">{item.title}</p>
                <p className="mt-0.5 font-body text-xs text-on-surface-variant">{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <nav
        aria-label={content.quickNavTitle}
        className="flex flex-col gap-3 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
      >
        <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
          {content.quickNavTitle}
        </h2>
        <div className="flex flex-col gap-2">
          {content.quickNavItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  {nav.icon}
                </span>
                <span>{nav.label}</span>
              </span>
              <span
                className="material-symbols-outlined text-[16px] text-on-surface-variant"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </Link>
          ))}
        </div>
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">
          {content.footerCaption}
        </p>
      </nav>
    </aside>
  );
}

export function A18GoldenDeskDark({
  content,
  telemetry,
  dashboardSlot,
}: A18GoldenVariantProps) {
  const truth = resolveA18FinancialTruth(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A18_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={
                    truth.mode === 'error'
                      ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3.5 py-1.5 border border-error/30 font-mono text-xs font-semibold text-on-error-container'
                      : truth.mode === 'benchmark' || truth.mode === 'empty'
                        ? 'inline-flex items-center gap-2 rounded-full bg-secondary/15 px-3.5 py-1.5 border border-secondary/30 font-mono text-xs font-semibold text-secondary'
                        : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary'
                  }
                >
                  <span
                    className={
                      truth.mode === 'error'
                        ? 'h-2 w-2 rounded-full bg-error'
                        : truth.mode === 'benchmark' || truth.mode === 'empty'
                          ? 'h-2 w-2 rounded-full bg-secondary'
                          : 'h-2 w-2 rounded-full bg-primary'
                    }
                    aria-hidden="true"
                  />
                  <span>{truth.badgeLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                  {content.timeframePrefix}: {formatA18Integer(telemetry.timeframeDays, content.locale)}{' '}
                  {content.timeframeUnit}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Financial Truth & Data Provenance Banner */}
        <section
          role={truth.mode === 'error' ? 'alert' : undefined}
          className={
            truth.mode === 'error'
              ? 'rounded-[28px] bg-surface-container-low p-6 border border-error/35 flex flex-col gap-4 md:flex-row md:items-center md:justify-between'
              : 'rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4 md:flex-row md:items-center md:justify-between'
          }
        >
          <div className="flex items-start gap-4">
            <div
              className={
                truth.mode === 'error'
                  ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-error-container text-on-error-container'
                  : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary/15 text-secondary'
              }
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {truth.mode === 'error' ? 'warning' : 'verified_user'}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span
                className={
                  truth.mode === 'error'
                    ? 'font-mono text-xs font-semibold uppercase tracking-wider text-error'
                    : 'font-mono text-xs font-semibold uppercase tracking-wider text-secondary'
                }
              >
                {truth.bannerEyebrow}
              </span>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {truth.bannerTitle}
              </h2>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {truth.bannerDescription}
              </p>
            </div>
          </div>
          <div className="shrink-0 rounded-2xl bg-surface-container-lowest px-4 py-2.5 border border-outline-variant/20">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.adminScopeLabel}
            </span>
            <span className="mt-0.5 block max-w-[220px] truncate font-mono text-xs font-semibold text-on-surface">
              {telemetry.adminId}
            </span>
          </div>
        </section>

        {/* 4-Card Cinema Dark KPI Telemetry Grid */}
        <DeskDarkKpiGrid content={content} telemetry={telemetry} />

        {/* Sovereign Provider Cost Attribution Matrix */}
        <DeskDarkProviderMatrix content={content} telemetry={telemetry} />

        {/* 2/3 Interactive Unit Economics Dashboard Slot + 1/3 Governance & Tier Rail */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <section
            aria-label={content.workspaceSectionTitle}
            className="xl:col-span-2 flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
                {content.workspaceSectionEyebrow}
              </span>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {content.workspaceSectionTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.workspaceSectionSubtitle}
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl">{dashboardSlot}</div>
          </section>

          <DeskDarkSideRail content={content} telemetry={telemetry} />
        </div>
      </div>
    </div>
  );
}
