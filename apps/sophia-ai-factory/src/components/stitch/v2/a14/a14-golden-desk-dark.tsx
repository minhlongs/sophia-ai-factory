'use client';

import type { ReactNode } from 'react';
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

export interface A14GoldenVariantProps {
  content: A14Content;
  telemetry: A14Telemetry;
  dashboardSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkPrimaryKpiGrid({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricMrrLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            account_balance_wallet
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.currentMrrUsd, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.gapToTargetUsd > 0
              ? `${content.metricMrrGapPrefix} ${formatA14Usd(telemetry.gapToTargetUsd, content.locale)}`
              : content.metricMrrReachedDetail}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricCustomersLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            groups
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-secondary tabular-nums">
            {formatA14Integer(telemetry.currentPayingCustomers, content.locale)}
            <span className="text-sm font-normal text-on-surface-variant">
              {' '}
              / {formatA14Integer(telemetry.targetPayingCustomers, content.locale)}
            </span>
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.customerGap > 0
              ? `${formatA14Integer(telemetry.customerGap, content.locale)} ${content.metricCustomersRemainingSuffix}`
              : content.metricCustomersReachedDetail}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricConversionLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            trending_up
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Percent(telemetry.overallConversionRatePct, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalVisitors > 0
              ? `${content.metricConversionDetailPrefix} ${formatA14Integer(telemetry.totalLeads, content.locale)}`
              : content.metricConversionEmptyDetail}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricArpuLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            bolt
          </span>
        </div>
        <div>
          <p className="truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.arpuUsd, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.currentPayingCustomers > 0
              ? content.metricArpuDetailActive
              : content.metricArpuDetailEmpty}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkMilestoneStrip({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  const progressWidth = `${Math.min(100, Math.max(0, telemetry.mrrProgressPct))}%`;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/20 p-5 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryVisitorsLabel}
          </span>
          <span className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.totalVisitors, content.locale)}
          </span>
          <span className="font-body text-xs text-secondary">
            {content.secondaryLeadsDetailPrefix}{' '}
            {formatA14Integer(telemetry.totalLeads, content.locale)}
          </span>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-secondary">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            filter_alt
          </span>
        </div>
      </div>

      <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/20 p-5 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryTrialsLabel}
          </span>
          <span className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.totalTrials, content.locale)}
          </span>
          <span className="font-body text-xs text-on-surface-variant">
            {content.secondaryPaidDetailPrefix}{' '}
            {formatA14Integer(telemetry.totalPaid, content.locale)}
          </span>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            verified_user
          </span>
        </div>
      </div>

      <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.secondaryMilestoneLabel}
          </span>
          <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs font-semibold text-secondary tabular-nums">
            {formatA14Percent(telemetry.mrrProgressPct, content.locale)}{' '}
            {content.secondaryMilestoneUtilizedSuffix}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-lg font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.currentMrrUsd, content.locale)}
          </span>
          <span className="font-mono text-xs text-on-surface-variant tabular-nums">
            / {formatA14Usd(telemetry.targetMrrUsd, content.locale)}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div
            className="h-full rounded-full bg-secondary transition-all duration-300"
            style={{ width: progressWidth }}
          />
        </div>
      </div>
    </section>
  );
}

export function A14GoldenDeskDark({
  content,
  telemetry,
  dashboardSlot,
}: A14GoldenVariantProps) {
  const status = resolveA14OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A14_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24">
        {/* Cinema Dark Executive Header */}
        <section className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/20 hover:bg-surface-container-highest hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{content.backToDashboardLabel}</span>
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs uppercase tracking-wider text-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
                {content.eyebrow}
              </span>
              <span
                className={
                  status.isError
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-error/15 px-3 py-1 font-mono text-xs font-medium text-error'
                    : 'inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium text-on-primary-container'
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
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low border border-outline-variant/20 px-4 py-2 font-mono text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                calendar_today
              </span>
              {content.windowBadge}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low border border-outline-variant/20 px-4 py-2 font-mono text-xs text-on-surface">
              <span className="text-on-surface-variant">{content.adminScopeLabel}:</span>
              <span className="max-w-[140px] truncate text-secondary">{telemetry.adminId}</span>
            </span>
          </div>
        </section>

        {telemetry.hasLoadError && (
          <section
            role="alert"
            className="rounded-[24px] bg-error-container/20 border border-error/40 p-5 flex flex-col gap-1.5"
          >
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-error">
              {content.loadErrorEyebrow}
            </span>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.loadErrorTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.loadErrorDescription}
            </p>
          </section>
        )}

        <DeskDarkPrimaryKpiGrid content={content} telemetry={telemetry} />
        <DeskDarkMilestoneStrip content={content} telemetry={telemetry} />

        {/* Asymmetric 12-Column Live Workspace & Safeguards Rail */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-[28px] bg-surface-container-low border border-outline-variant/20 p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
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
                <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/20 p-6 text-center">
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

          <aside className="lg:col-span-4 flex flex-col gap-6">
            <div className="rounded-[28px] bg-surface-container-low border border-outline-variant/20 p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {content.safeguardsTitle}
                </h2>
                <span className="rounded-full bg-secondary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-secondary">
                  {status.label}
                </span>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                {content.safeguardsSubtitle}
              </p>
              <div className="flex flex-col gap-3">
                {content.safeguards.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-surface-container border border-outline-variant/15 p-3.5 flex items-start gap-3"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-headline text-sm font-semibold text-on-surface">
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
              className="rounded-[28px] bg-surface-container-low border border-outline-variant/20 p-6 flex flex-col gap-3"
            >
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.quickNavTitle}
              </h2>
              <div className="flex flex-col gap-2">
                {content.quickNavItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex min-h-[44px] items-center justify-between rounded-2xl bg-surface-container px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className="material-symbols-outlined text-[18px] text-secondary"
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

        <footer className="border-t border-outline-variant/20 pt-4 text-center font-mono text-xs text-on-surface-variant">
          {content.footerCaption}
        </footer>
      </div>
    </div>
  );
}
