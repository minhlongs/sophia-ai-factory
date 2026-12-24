'use client';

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
import type { A18GoldenVariantProps } from './a18-golden-desk-dark';

const TIER_BORDER_CLASSES: Record<'OPTIMAL' | 'HEALTHY' | 'COMPRESSED', string> = {
  OPTIMAL: 'border-primary',
  HEALTHY: 'border-secondary',
  COMPRESSED: 'border-error',
};

const TIER_TEXT_CLASSES: Record<'OPTIMAL' | 'HEALTHY' | 'COMPRESSED', string> = {
  OPTIMAL: 'text-primary',
  HEALTHY: 'text-secondary',
  COMPRESSED: 'text-error',
};

function DeskLightKpiGrid({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricMarginLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            trending_up
          </span>
        </div>
        <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
          {formatA18Percent(telemetry.grossMarginPct, content.locale)}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricRevenueLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {formatA18CurrencyUsd(telemetry.totalRevenueUsd, content.locale, 0)}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricCogsLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            bolt
          </span>
        </div>
        <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
          {formatA18CurrencyUsd(telemetry.cogsPerVideoUsd, content.locale, 4)}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricTotalCostLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
            {formatA18CurrencyUsd(telemetry.totalCogsUsd, content.locale, 2)}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricLtvCacLabel}
          </span>
          <span className="material-symbols-outlined text-secondary" aria-hidden="true">
            query_stats
          </span>
        </div>
        <p className="font-headline text-2xl font-bold text-secondary tabular-nums lining-nums">
          {formatA18Ratio(telemetry.ltvCacRatio, content.locale)}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricArpuLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-secondary tabular-nums">
            {formatA18CurrencyUsd(telemetry.arpuUsd, content.locale, 2)}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricEdgeSavingsLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            memory
          </span>
        </div>
        <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
          {formatA18CurrencyUsd(telemetry.edgeNodeSavingsUsd, content.locale, 2)}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricEdgeNodesSuffix}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {formatA18Integer(telemetry.activeEdgeNodes, content.locale)}
          </span>
        </div>
      </div>
    </section>
  );
}

function DeskLightProviderAndTiers({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <>
      {/* Provider Cost Attribution Table */}
      <section
        aria-label={content.providerSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
      >
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-primary">
            {content.providerSectionEyebrow}
          </span>
          <h2 className="mt-1 font-headline text-lg font-bold text-on-surface">
            {content.providerSectionTitle}
          </h2>
          <p className="font-body text-sm text-on-surface-variant">
            {content.providerSectionSubtitle}
          </p>
        </div>
        {telemetry.providerAllocations.length === 0 ? (
          <p className="rounded-xl bg-surface-container-low p-4 font-body text-sm text-on-surface-variant">
            {content.providerEmptyText}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant/30 font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3 px-4">{content.providerColumnService}</th>
                  <th className="py-3 px-4 text-right">{content.providerColumnJobs}</th>
                  <th className="py-3 px-4 text-right">{content.providerColumnShare}</th>
                  <th className="py-3 px-4 text-right">{content.providerColumnAvgCost}</th>
                  <th className="py-3 px-4 text-right">{content.providerColumnTotalCost}</th>
                  <th className="py-3 px-4 text-right">{content.providerColumnReliability}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 font-mono text-xs">
                {telemetry.providerAllocations.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-container/50 transition-colors">
                    <td className="py-3.5 px-4 font-body text-sm font-medium text-on-surface">
                      {row.displayName}
                    </td>
                    <td className="py-3.5 px-4 text-right text-on-surface-variant tabular-nums">
                      {formatA18Integer(row.successfulJobs, content.locale)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-primary tabular-nums">
                      {formatA18Percent(row.costSharePct, content.locale)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-on-surface-variant tabular-nums">
                      {formatA18CurrencyUsd(row.avgCostPerJobUsd, content.locale, 4)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-on-surface tabular-nums">
                      {formatA18CurrencyUsd(row.totalCostUsd, content.locale, 2)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-on-surface-variant tabular-nums">
                      {formatA18Percent(row.failureRatePct, content.locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tier Margin Cards (Executive Studio Ivory Border-Left Grid) */}
      <section
        aria-label={content.tierSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
      >
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-primary">
            {content.tierSectionEyebrow}
          </span>
          <h2 className="mt-1 font-headline text-lg font-bold text-on-surface">
            {content.tierSectionTitle}
          </h2>
          <p className="font-body text-sm text-on-surface-variant">
            {content.tierSectionSubtitle}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {telemetry.tierSnapshots.map((tier) => (
            <div
              key={tier.tier}
              className={`rounded-xl bg-surface-container-low p-4 border-l-4 ${TIER_BORDER_CLASSES[tier.status]} flex flex-col justify-between gap-3`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-sm font-bold text-on-surface">
                  {content.tierLabels[tier.tier]}
                </span>
                <span
                  className={`font-mono text-[11px] font-bold uppercase ${TIER_TEXT_CLASSES[tier.status]}`}
                >
                  {content.tierStatusLabels[tier.status]}
                </span>
              </div>
              <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
                {formatA18Percent(tier.grossMarginPct, content.locale)}
              </p>
              <div className="flex flex-col gap-1 border-t border-outline-variant/20 pt-2.5 font-body text-xs text-on-surface-variant">
                <span>
                  {formatA18Integer(tier.activeSubscribers, content.locale)}{' '}
                  {content.tierSubscribersSuffix}
                </span>
                <span className="font-mono tabular-nums">
                  {content.tierRevenueLabel}:{' '}
                  {formatA18CurrencyUsd(tier.monthlyRevenueUsd, content.locale, 0)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function A18GoldenDeskLight({
  content,
  telemetry,
  dashboardSlot,
}: A18GoldenVariantProps) {
  const truth = resolveA18FinancialTruth(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A18_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        {/* Executive Studio Ivory Editorial Header */}
        <section className="flex flex-col justify-between gap-6 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-semibold tracking-wider text-on-primary-container uppercase">
                {content.eyebrow}
              </span>
            </div>
            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={
                truth.mode === 'error'
                  ? 'inline-flex items-center gap-2 rounded-full bg-error text-on-error px-3.5 py-1.5 font-mono text-xs font-semibold'
                  : truth.mode === 'benchmark' || truth.mode === 'empty'
                    ? 'inline-flex items-center gap-2 rounded-full bg-secondary-container text-on-secondary-container px-3.5 py-1.5 font-mono text-xs font-semibold'
                    : 'inline-flex items-center gap-2 rounded-full bg-primary text-on-primary px-3.5 py-1.5 font-mono text-xs font-semibold shadow-sm'
              }
            >
              {truth.badgeLabel}
            </span>
            <span className="inline-flex items-center rounded-full bg-surface-container-low px-3.5 py-1.5 border border-outline-variant/30 font-mono text-xs text-on-surface-variant">
              {content.timeframePrefix}: {formatA18Integer(telemetry.timeframeDays, content.locale)}{' '}
              {content.timeframeUnit}
            </span>
          </div>
        </section>

        {/* Executive Studio Ivory Provenance Status Bar */}
        <div
          role={truth.mode === 'error' ? 'alert' : undefined}
          className={
            truth.mode === 'error'
              ? 'w-full rounded-2xl bg-surface-container-high px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-error shadow-sm'
              : truth.mode === 'benchmark' || truth.mode === 'empty'
                ? 'w-full rounded-2xl bg-surface-container-high px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-secondary shadow-sm'
                : 'w-full rounded-2xl bg-surface-container-high px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-primary shadow-sm'
          }
        >
          <div className="flex items-center gap-3">
            <span
              className={
                truth.mode === 'error'
                  ? 'material-symbols-outlined text-error text-2xl'
                  : truth.mode === 'benchmark' || truth.mode === 'empty'
                    ? 'material-symbols-outlined text-secondary text-2xl'
                    : 'material-symbols-outlined text-primary text-2xl'
              }
              aria-hidden="true"
            >
              {truth.mode === 'error' ? 'gpp_maybe' : 'verified_user'}
            </span>
            <div>
              <p className="font-headline text-sm font-bold text-on-surface">{truth.bannerTitle}</p>
              <p className="font-body text-xs text-on-surface-variant">
                {truth.bannerDescription}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs text-on-surface border border-outline-variant/25">
            {content.adminScopeLabel}: {telemetry.adminId}
          </span>
        </div>

        {/* 4-Column Executive Ivory KPI Cards */}
        <DeskLightKpiGrid content={content} telemetry={telemetry} />

        {/* Provider Cost Attribution & Tier Margins */}
        <DeskLightProviderAndTiers content={content} telemetry={telemetry} />

        {/* Full-Width Interactive Unit Economics Workspace Slot */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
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

        {/* Bottom Executive Governance & Admin Navigation Strip */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section
            aria-label={content.safeguardsTitle}
            className="lg:col-span-2 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
          >
            <div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.safeguardsTitle}
              </h2>
              <p className="mt-1 font-body text-xs text-on-surface-variant">
                {content.safeguardsSubtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {content.safeguards.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-2"
                >
                  <span
                    className="material-symbols-outlined text-[20px] text-primary"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <p className="font-headline text-sm font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">{item.subtitle}</p>
                </div>
              ))}
            </div>
          </section>

          <nav
            aria-label={content.quickNavTitle}
            className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2.5">
              <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
                {content.quickNavTitle}
              </h2>
              {content.quickNavItems.map((nav) => (
                <Link
                  key={nav.id}
                  href={nav.href}
                  className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                >
                  <span className="flex items-center gap-2">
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
            <p className="font-mono text-[11px] text-on-surface-variant">
              {content.footerCaption}
            </p>
          </nav>
        </div>
      </div>
    </div>
  );
}
