'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA16Integer,
  formatA16UsdFromCents,
  resolveA16OverallStatus,
  type A16Content,
  type A16Telemetry,
} from './a16-contract';
import type { A16GoldenVariantProps } from './a16-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function MobDarkPrimaryCards({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="relative overflow-hidden rounded-xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col justify-between gap-2">
        <div className="pointer-events-none absolute -right-4 -bottom-4 h-20 w-20 rounded-full bg-primary/10 blur-xl" />
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-[11px] uppercase tracking-wider truncate">
            {content.metricValueLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary shrink-0" aria-hidden="true">
            payments
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono text-lg font-bold text-on-surface tabular-nums">
            {formatA16UsdFromCents(telemetry.totalEstimatedValueCents, content.locale)}
          </p>
          <p className="mt-1 font-body text-[11px] text-tertiary truncate">
            {content.metricDealsWonPrefix} {formatA16Integer(telemetry.wonDeals, content.locale)}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col justify-between gap-2">
        <div className="pointer-events-none absolute -right-4 -bottom-4 h-20 w-20 rounded-full bg-tertiary/10 blur-xl" />
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-[11px] uppercase tracking-wider truncate">
            {content.metricHotLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary shrink-0" aria-hidden="true">
            local_fire_department
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-lg font-bold text-tertiary tabular-nums">
            {formatA16Integer(telemetry.hotDeals, content.locale)}
          </p>
          <p className="mt-1 font-body text-[11px] text-on-surface-variant truncate">
            {content.metricHotWarmPrefix} {formatA16Integer(telemetry.warmDeals, content.locale)}
          </p>
        </div>
      </div>
    </section>
  );
}

function MobDarkSummaryStrip({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="rounded-2xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
          {content.adminScopeLabel}
        </span>
        <span className="max-w-[180px] truncate font-mono text-xs font-semibold text-secondary">
          {telemetry.adminId}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
          <span className="block font-body text-[11px] text-on-surface-variant truncate">
            {content.metricDealsLabel}
          </span>
          <span className="mt-1 block font-mono text-base font-bold text-on-surface tabular-nums">
            {formatA16Integer(telemetry.totalDeals, content.locale)}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
          <span className="block font-body text-[11px] text-on-surface-variant truncate">
            {content.metricScoreLabel}
          </span>
          <span className="mt-1 block font-mono text-base font-bold text-secondary tabular-nums">
            {formatA16Integer(telemetry.avgBantScore, content.locale)}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
          <span className="block font-body text-[11px] text-on-surface-variant truncate">
            {content.activeSandboxesLabel}
          </span>
          <span className="mt-1 block font-mono text-base font-bold text-secondary tabular-nums">
            {formatA16Integer(telemetry.activeSandboxCount, content.locale)}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A16GoldenMobDark({
  content,
  telemetry,
  dealsSlot,
}: A16GoldenVariantProps) {
  const status = resolveA16OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A16_MOB_DARK"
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
                  status.isError
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-error-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                    : 'inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-secondary'
                }
              >
                <span
                  className={
                    status.isError
                      ? 'h-2 w-2 rounded-full bg-on-error-container'
                      : 'h-2 w-2 rounded-full bg-secondary'
                  }
                  aria-hidden="true"
                />
                <span>{status.truthLabel}</span>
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

        {/* 2-Card Primary KPI Row (A16 Mobile Dark Topology) */}
        <MobDarkPrimaryCards content={content} telemetry={telemetry} />

        {/* Compact 3-Metric Breakdown Strip */}
        <MobDarkSummaryStrip content={content} telemetry={telemetry} />

        {/* Conditional Real Load Error Alert */}
        {telemetry.hasLoadError && (
          <div
            role="alert"
            className="rounded-2xl bg-surface-container-low border border-error/35 p-4 flex flex-col gap-1.5"
          >
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-error-container px-2.5 py-1 text-on-error-container">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                warning
              </span>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                {content.loadErrorEyebrow}
              </span>
            </div>
            <p className="font-headline text-sm font-bold text-on-surface">
              {content.loadErrorTitle}
            </p>
            <p className="font-body text-xs text-on-surface-variant">
              {content.loadErrorDescription}
            </p>
          </div>
        )}

        {/* Primary Interactive Enterprise Deals Slot */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20"
        >
          {dealsSlot}
        </section>

        {/* Pipeline Integrity Safeguards */}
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
                <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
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
