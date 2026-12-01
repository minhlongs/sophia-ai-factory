'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA14Integer,
  formatA14Percent,
  formatA14Usd,
  resolveA14OverallStatus,
  type A14Content,
  type A14Telemetry,
} from './a14-contract';
import type { A14GoldenVariantProps } from './a14-golden-desk-dark';

function DeskLightBentoGrid({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  const progressWidth = `${Math.min(100, Math.max(0, telemetry.mrrProgressPct))}%`;

  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricMrrLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            account_balance_wallet
          </span>
        </div>
        <div>
          <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.currentMrrUsd, content.locale)}
          </p>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-body text-xs font-medium text-on-surface-variant">
            {telemetry.gapToTargetUsd > 0
              ? `${content.metricMrrGapPrefix} ${formatA14Usd(telemetry.gapToTargetUsd, content.locale)}`
              : content.metricMrrReachedDetail}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricCustomersLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            groups
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.currentPayingCustomers, content.locale)} /{' '}
            {formatA14Integer(telemetry.targetPayingCustomers, content.locale)}
          </p>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary-container px-2.5 py-1 font-body text-xs font-medium text-on-primary-container">
            {telemetry.customerGap > 0
              ? `${formatA14Integer(telemetry.customerGap, content.locale)} ${content.metricCustomersRemainingSuffix}`
              : content.metricCustomersReachedDetail}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricConversionLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            trending_up
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Percent(telemetry.overallConversionRatePct, content.locale)}
          </p>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-body text-xs font-medium text-on-surface-variant">
            {telemetry.totalVisitors > 0
              ? `${content.metricConversionDetailPrefix} ${formatA14Integer(telemetry.totalLeads, content.locale)}`
              : content.metricConversionEmptyDetail}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricArpuLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            receipt_long
          </span>
        </div>
        <div>
          <p className="truncate font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.arpuUsd, content.locale)}
          </p>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-body text-xs font-medium text-on-surface-variant">
            {telemetry.currentPayingCustomers > 0
              ? content.metricArpuDetailActive
              : content.metricArpuDetailEmpty}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryVisitorsLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            visibility
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.totalVisitors, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.secondaryLeadsDetailPrefix}{' '}
            {formatA14Integer(telemetry.totalLeads, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryTrialsLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.totalTrials, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.secondaryPaidDetailPrefix}{' '}
            {formatA14Integer(telemetry.totalPaid, content.locale)}
          </p>
        </div>
      </div>

      <div className="lg:col-span-2 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryMilestoneLabel}
          </span>
          <span className="material-symbols-outlined text-secondary text-[20px]" aria-hidden="true">
            balance
          </span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[200px] flex-1">
            <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
              {formatA14Usd(telemetry.currentMrrUsd, content.locale)}{' '}
              <span className="text-sm font-normal text-on-surface-variant">
                / {formatA14Usd(telemetry.targetMrrUsd, content.locale)}
              </span>
            </p>
            <div className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-secondary transition-all duration-300"
                style={{ width: progressWidth }}
              />
            </div>
          </div>
          <span className="inline-flex items-center rounded-full bg-secondary-container px-3 py-1.5 font-mono text-xs font-bold text-on-secondary-container tabular-nums">
            {formatA14Percent(telemetry.mrrProgressPct, content.locale)}{' '}
            {content.secondaryMilestoneUtilizedSuffix}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A14GoldenDeskLight({
  content,
  telemetry,
  dashboardSlot,
}: A14GoldenVariantProps) {
  const status = resolveA14OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A14_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        {/* Executive Studio Ivory Editorial Header */}
        <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 shadow-sm hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{content.backToDashboardLabel}</span>
              </Link>
              <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span
                className={
                  status.isError
                    ? 'inline-flex items-center rounded-full bg-error-container px-3 py-1 font-mono text-xs font-semibold text-on-error-container'
                    : 'inline-flex items-center rounded-full bg-surface-container px-3 py-1 font-mono text-xs font-medium text-on-surface-variant'
                }
              >
                {status.truthLabel}
              </span>
            </div>
            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 px-4 py-2 font-mono text-xs text-on-surface-variant shadow-sm">
              {content.windowBadge}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 px-4 py-2 font-mono text-xs text-on-surface shadow-sm">
              <span className="text-on-surface-variant">{content.adminScopeLabel}:</span>
              <span className="max-w-[140px] truncate text-primary">{telemetry.adminId}</span>
            </span>
          </div>
        </section>

        {telemetry.hasLoadError && (
          <section
            role="alert"
            className="rounded-[28px] bg-error-container p-6 border border-error/30 flex flex-col gap-1.5"
          >
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-on-error-container">
              {content.loadErrorEyebrow}
            </span>
            <h2 className="font-headline text-base font-bold text-on-error-container">
              {content.loadErrorTitle}
            </h2>
            <p className="font-body text-sm text-on-error-container">
              {content.loadErrorDescription}
            </p>
          </section>
        )}

        <DeskLightBentoGrid content={content} telemetry={telemetry} />

        {/* 3-Column Split: Live Workspace (2 cols) + Safeguards & Navigation (1 col) */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-primary">
                {content.dashboardSectionEyebrow}
              </span>
              <h2 className="font-headline text-xl font-bold text-on-surface">
                {content.dashboardSectionTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.dashboardSectionSubtitle}
              </p>
            </div>
            <div className="min-w-0 overflow-x-auto">
              {dashboardSlot ?? (
                <div className="rounded-2xl bg-surface-container-low p-6 text-center">
                  <p className="font-headline text-base font-semibold text-on-surface">
                    {content.dashboardUnavailableTitle}
                  </p>
                  <p className="mt-1 font-body text-sm text-on-surface-variant">
                    {content.dashboardUnavailableBody}
                  </p>
                </div>
              )}
            </div>
          </div>

          <aside className="flex flex-col gap-6">
            <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {content.safeguardsTitle}
                </h2>
                <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                  security
                </span>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                {content.safeguardsSubtitle}
              </p>
              <div className="flex flex-col gap-3">
                {content.safeguards.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface-container-low p-4 flex items-start gap-3"
                  >
                    <span
                      className="material-symbols-outlined text-primary text-[20px]"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="font-headline text-sm font-bold text-on-surface">
                        {item.title}
                      </p>
                      <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <nav
              aria-label={content.quickNavTitle}
              className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
            >
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.quickNavTitle}
              </h2>
              <div className="flex flex-col gap-2">
                {content.quickNavItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex min-h-[44px] items-center justify-between rounded-2xl bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className="material-symbols-outlined text-[18px] text-primary"
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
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
            </nav>
          </aside>
        </section>

        <footer className="border-t border-outline-variant/25 pt-4 text-center font-mono text-xs text-on-surface-variant">
          {content.footerCaption}
        </footer>
      </div>
    </div>
  );
}
