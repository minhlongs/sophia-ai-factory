'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA18CurrencyUsd,
  formatA18Decimal,
  formatA18Integer,
  formatA18Percent,
  formatA18Ratio,
  resolveA18FinancialTruth,
  type A18Content,
  type A18Telemetry,
} from './a18-contract';
import type { A18GoldenVariantProps } from './a18-golden-desk-dark';

const BAR_CLASSES = [
  'bg-primary',
  'bg-secondary',
  'bg-tertiary',
  'bg-outline',
] as const;

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function MobDarkKpiGrid({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="flex flex-col justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/20">
        <span className="font-body text-xs text-on-surface-variant">
          {content.metricMarginLabel}
        </span>
        <div className="mt-2 flex flex-col">
          <span className="font-headline text-lg font-bold text-secondary tabular-nums lining-nums">
            {formatA18Percent(telemetry.grossMarginPct, content.locale)}
          </span>
          <span className="mt-1 font-mono text-[11px] text-tertiary">
            {telemetry.grossMarginPct >= 75
              ? content.metricMarginOptimalBadge
              : content.metricMarginHealthyBadge}
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/20">
        <span className="font-body text-xs text-on-surface-variant">
          {content.metricCogsLabel}
        </span>
        <div className="mt-2 flex flex-col min-w-0">
          <span className="truncate font-headline text-lg font-bold text-secondary tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.cogsPerVideoUsd, content.locale, 4)}
          </span>
          <span className="mt-1 truncate font-mono text-[11px] text-on-surface-variant">
            {formatA18Integer(telemetry.totalVideosCompleted, content.locale)}{' '}
            {content.metricCogsVideosSuffix}
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/20">
        <span className="font-body text-xs text-on-surface-variant">
          {content.metricLtvCacLabel}
        </span>
        <div className="mt-2 flex flex-col">
          <span className="font-headline text-lg font-bold text-secondary tabular-nums lining-nums">
            {formatA18Ratio(telemetry.ltvCacRatio, content.locale)}
          </span>
          <span className="mt-1 font-mono text-[11px] text-on-surface-variant">
            {telemetry.ltvCacRatio >= 3
              ? content.metricLtvCacHealthyBadge
              : content.metricLtvCacTargetBadge}
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/20">
        <span className="font-body text-xs text-on-surface-variant">
          {content.metricEdgeSavingsLabel}
        </span>
        <div className="mt-2 flex flex-col min-w-0">
          <span className="truncate font-headline text-lg font-bold text-secondary tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.edgeNodeSavingsUsd, content.locale, 2)}
          </span>
          <span className="mt-1 truncate font-mono text-[11px] text-tertiary">
            {formatA18Integer(telemetry.activeEdgeNodes, content.locale)}{' '}
            {content.metricEdgeNodesSuffix}
          </span>
        </div>
      </div>
    </section>
  );
}

function MobDarkAllocationAndCohort({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <>
      {/* Provider Cost Allocation Progress Card (A18 Mobile Dark Topology) */}
      <section
        aria-label={content.providerSectionTitle}
        className="flex flex-col p-4 rounded-xl bg-surface-container border border-outline-variant/20 gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.providerSectionTitle}
          </h2>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-mono text-[10px]">
            {formatA18Integer(telemetry.timeframeDays, content.locale)} {content.timeframeUnit}
          </span>
        </div>

        {telemetry.providerAllocations.length === 0 ? (
          <p className="font-body text-xs text-on-surface-variant">{content.providerEmptyText}</p>
        ) : (
          <div className="flex flex-col gap-3.5">
            {telemetry.providerAllocations.map((row, idx) => {
              const clampedWidth = Math.max(0, Math.min(100, Math.round(row.costSharePct)));
              const barClass = BAR_CLASSES[idx % BAR_CLASSES.length];
              return (
                <div key={row.id} className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center gap-2 text-xs">
                    <span className="truncate font-body font-medium text-on-surface">
                      {row.displayName}
                    </span>
                    <span className="shrink-0 font-mono text-secondary tabular-nums">
                      {formatA18Percent(row.costSharePct, content.locale)} (
                      {formatA18CurrencyUsd(row.totalCostUsd, content.locale, 0)})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barClass}`}
                      style={{ width: `${clampedWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cohort & Unit Profitability 3-Column Card */}
      <section
        aria-label={content.cohortSectionTitle}
        className="flex flex-col p-4 rounded-xl bg-surface-container border border-outline-variant/20 gap-3"
      >
        <h2 className="font-headline text-sm font-bold text-on-surface">
          {content.cohortSectionTitle}
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-body text-[11px] text-on-surface-variant truncate">
              {content.metricPaybackLabel}
            </span>
            <span className="mt-1 block font-headline text-sm font-bold text-secondary tabular-nums lining-nums">
              {formatA18Decimal(telemetry.paybackMonths, content.locale, 1)}{' '}
              {content.metricPaybackUnit}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-body text-[11px] text-on-surface-variant truncate">
              {content.metricChurnLabel}
            </span>
            <span className="mt-1 block font-headline text-sm font-bold text-secondary tabular-nums lining-nums">
              {formatA18Percent(telemetry.estimatedMonthlyChurnPct, content.locale)}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-body text-[11px] text-on-surface-variant truncate">
              {content.metricArpuLabel}
            </span>
            <span className="mt-1 block truncate font-headline text-sm font-bold text-tertiary tabular-nums lining-nums">
              {formatA18CurrencyUsd(telemetry.arpuUsd, content.locale, 0)}
            </span>
          </div>
        </div>
      </section>
    </>
  );
}

export function A18GoldenMobDark({
  content,
  telemetry,
  dashboardSlot,
}: A18GoldenVariantProps) {
  const truth = resolveA18FinancialTruth(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A18_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Cinema Dark Mobile Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span
                className={
                  truth.mode === 'error'
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-error-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                    : truth.mode === 'benchmark' || truth.mode === 'empty'
                      ? 'inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-secondary'
                      : 'inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-secondary'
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
            </div>

            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToDashboardLabel}
            </Link>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Financial Provenance Strip */}
        <div
          role={truth.mode === 'error' ? 'alert' : undefined}
          className={
            truth.mode === 'error'
              ? 'rounded-2xl bg-surface-container-low border border-error/35 p-4 flex items-start gap-3'
              : 'rounded-2xl bg-surface-container p-4 border border-outline-variant/20 flex items-start gap-3'
          }
        >
          <span
            className={
              truth.mode === 'error'
                ? 'material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5'
                : 'material-symbols-outlined text-[20px] text-secondary shrink-0 mt-0.5'
            }
            aria-hidden="true"
          >
            {truth.mode === 'error' ? 'warning' : 'verified_user'}
          </span>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="font-headline text-xs font-bold text-on-surface">
              {truth.bannerTitle}
            </span>
            <span className="font-body text-xs text-on-surface-variant">
              {truth.bannerDescription}
            </span>
          </div>
        </div>

        {/* 2x2 Cinema Dark Mobile KPI Grid */}
        <MobDarkKpiGrid content={content} telemetry={telemetry} />

        {/* Provider Allocation & Cohort Profitability */}
        <MobDarkAllocationAndCohort content={content} telemetry={telemetry} />

        {/* Interactive Unit Economics Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-3 border border-outline-variant/20 overflow-hidden"
        >
          {dashboardSlot}
        </section>

        {/* Financial Safeguards Stack */}
        <section
          aria-label={content.safeguardsTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.safeguardsTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.safeguards.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3 border border-outline-variant/15"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Compact Admin Quick Navigation */}
        <nav
          aria-label={content.quickNavTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <h2 className="font-headline text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {content.quickNavTitle}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {content.quickNavItems.map((nav) => (
              <Link
                key={nav.id}
                href={nav.href}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <span
                  className="material-symbols-outlined text-[16px] text-primary"
                  aria-hidden="true"
                >
                  {nav.icon}
                </span>
                <span className="truncate">{nav.shortLabel}</span>
              </Link>
            ))}
          </div>
          <p className="pt-1 text-center font-mono text-[11px] text-on-surface-variant">
            {content.footerCaption}
          </p>
        </nav>
      </div>
    </div>
  );
}
