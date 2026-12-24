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

const BAR_CLASSES = ['bg-primary', 'bg-secondary', 'bg-tertiary-container', 'bg-outline'] as const;

function MobLightKpiGrid({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-on-surface-variant truncate">
            {content.metricMarginLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            trending_up
          </span>
        </div>
        <div>
          <p className="font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18Percent(telemetry.grossMarginPct, content.locale)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-primary">
            {telemetry.grossMarginPct >= 75
              ? content.metricMarginOptimalBadge
              : content.metricMarginHealthyBadge}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-on-surface-variant truncate">
            {content.metricCogsLabel}
          </span>
          <span
            className="material-symbols-outlined text-[18px] text-secondary"
            aria-hidden="true"
          >
            monitoring
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.cogsPerVideoUsd, content.locale, 4)}
          </p>
          <p className="mt-0.5 truncate font-body text-[11px] text-on-surface-variant">
            {formatA18Integer(telemetry.totalVideosCompleted, content.locale)}{' '}
            {content.metricCogsVideosSuffix}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-on-surface-variant truncate">
            {content.metricLtvCacLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            bolt
          </span>
        </div>
        <div>
          <p className="font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18Ratio(telemetry.ltvCacRatio, content.locale)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-primary">
            {telemetry.ltvCacRatio >= 3
              ? content.metricLtvCacHealthyBadge
              : content.metricLtvCacTargetBadge}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] text-on-surface-variant truncate">
            {content.metricEdgeSavingsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-lg font-bold text-on-surface tabular-nums lining-nums">
            {formatA18CurrencyUsd(telemetry.edgeNodeSavingsUsd, content.locale, 2)}
          </p>
          <p className="mt-0.5 truncate font-body text-[11px] text-on-surface-variant">
            {formatA18Integer(telemetry.activeEdgeNodes, content.locale)}{' '}
            {content.metricEdgeNodesSuffix}
          </p>
        </div>
      </div>
    </section>
  );
}

function MobLightAllocationAndCohort({
  content,
  telemetry,
}: {
  content: A18Content;
  telemetry: A18Telemetry;
}) {
  return (
    <>
      {/* Executive Ivory Provider Allocation Progress Card */}
      <section
        aria-label={content.providerSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-sm font-bold text-on-surface">
              {content.providerSectionTitle}
            </h2>
            <p className="font-body text-xs text-on-surface-variant">
              {content.providerSectionSubtitle}
            </p>
          </div>
          <span
            className="material-symbols-outlined text-on-surface-variant shrink-0"
            aria-hidden="true"
          >
            account_balance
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
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate font-body font-medium text-on-surface">
                      {row.displayName}
                    </span>
                    <span className="shrink-0 font-mono text-on-surface-variant tabular-nums">
                      {formatA18Percent(row.costSharePct, content.locale)} (
                      {formatA18CurrencyUsd(row.totalCostUsd, content.locale, 0)})
                    </span>
                  </div>
                  <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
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

      {/* Cohort Retention & Payback Card (A18 Mobile Light Topology) */}
      <section
        aria-label={content.cohortSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-sm font-bold text-on-surface">
              {content.cohortSectionTitle}
            </h2>
            <p className="font-body text-xs text-on-surface-variant">
              {content.cohortSectionSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-primary shrink-0" aria-hidden="true">
            groups
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-mono text-[10px] uppercase text-on-surface-variant truncate">
              {content.metricPaybackLabel}
            </span>
            <span className="mt-1 block font-headline text-sm font-bold text-primary tabular-nums lining-nums">
              {formatA18Decimal(telemetry.paybackMonths, content.locale, 1)}{' '}
              {content.metricPaybackUnit}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-mono text-[10px] uppercase text-on-surface-variant truncate">
              {content.metricChurnLabel}
            </span>
            <span className="mt-1 block font-headline text-sm font-bold text-on-surface tabular-nums lining-nums">
              {formatA18Percent(telemetry.estimatedMonthlyChurnPct, content.locale)}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
            <span className="block font-mono text-[10px] uppercase text-on-surface-variant truncate">
              {content.metricArpuLabel}
            </span>
            <span className="mt-1 block truncate font-headline text-sm font-bold text-secondary tabular-nums lining-nums">
              {formatA18CurrencyUsd(telemetry.arpuUsd, content.locale, 0)}
            </span>
          </div>
        </div>
      </section>
    </>
  );
}

export function A18GoldenMobLight({
  content,
  telemetry,
  dashboardSlot,
}: A18GoldenVariantProps) {
  const truth = resolveA18FinancialTruth(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A18_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Executive Ivory Mobile Header Card */}
        <section className="relative overflow-hidden rounded-[24px] bg-surface-container-low p-5 border border-outline-variant/35 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-fixed">
                {content.eyebrow}
              </span>
              <span
                className={
                  truth.mode === 'error'
                    ? 'inline-flex items-center rounded-full bg-error/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-error'
                    : truth.mode === 'benchmark' || truth.mode === 'empty'
                      ? 'inline-flex items-center rounded-full bg-secondary-fixed px-2.5 py-1 font-mono text-[11px] font-semibold text-on-secondary-fixed'
                      : 'inline-flex items-center rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-primary'
                }
              >
                {truth.badgeLabel}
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

        {/* Executive Ivory Data Provenance Notice */}
        <div
          role={truth.mode === 'error' ? 'alert' : undefined}
          className={
            truth.mode === 'error'
              ? 'rounded-2xl bg-error/10 border border-error/30 text-error p-4 flex items-start gap-3'
              : 'rounded-2xl bg-secondary-fixed/60 text-on-secondary-fixed p-4 border border-outline-variant/25 shadow-sm flex items-start gap-3'
          }
        >
          <span
            className="material-symbols-outlined text-[20px] shrink-0 mt-0.5"
            aria-hidden="true"
          >
            {truth.mode === 'error' ? 'warning' : 'verified_user'}
          </span>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="font-headline text-xs font-bold">{truth.bannerTitle}</span>
            <span
              className={
                truth.mode === 'error'
                  ? 'font-body text-xs text-error'
                  : 'font-body text-xs text-on-secondary-fixed-variant'
              }
            >
              {truth.bannerDescription}
            </span>
          </div>
        </div>

        {/* Executive Ivory 2x2 Shadowed KPI Cards */}
        <MobLightKpiGrid content={content} telemetry={telemetry} />

        {/* Provider Allocation & Cohort Retention */}
        <MobLightAllocationAndCohort content={content} telemetry={telemetry} />

        {/* Interactive Unit Economics Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-[24px] bg-surface-container-lowest p-3 border border-outline-variant/35 shadow-sm overflow-hidden"
        >
          {dashboardSlot}
        </section>

        {/* Executive Ivory Safeguards Stack */}
        <section
          aria-label={content.safeguardsTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
        >
          <h2 className="font-headline text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {content.safeguardsTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.safeguards.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-xl bg-surface-container-low p-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="font-body text-[11px] text-on-surface-variant">{item.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Compact Admin Quick Links */}
        <nav
          aria-label={content.quickNavTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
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
