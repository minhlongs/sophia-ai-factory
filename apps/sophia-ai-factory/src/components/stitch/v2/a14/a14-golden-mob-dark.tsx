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

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function MobDarkMilestoneCard({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  const progressWidth = `${Math.min(100, Math.max(0, telemetry.mrrProgressPct))}%`;

  return (
    <section className="rounded-2xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
          {content.secondaryMilestoneLabel}
        </span>
        <span className="font-mono text-xs font-semibold text-secondary tabular-nums">
          {formatA14Percent(telemetry.mrrProgressPct, content.locale)}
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
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
        <div
          className="h-full rounded-full bg-secondary transition-all duration-300"
          style={{ width: progressWidth }}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-variant">
        <span>{content.adminScopeLabel}</span>
        <span className="max-w-[160px] truncate text-secondary">{telemetry.adminId}</span>
      </div>
    </section>
  );
}

function MobDarkKpiGrid({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-body text-xs text-on-surface-variant truncate">
            {content.metricCustomersLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            groups
          </span>
        </div>
        <div>
          <p className="font-mono text-xl font-bold text-on-surface tabular-nums">
            {formatA14Integer(telemetry.currentPayingCustomers, content.locale)}
          </p>
          <p className="mt-0.5 font-body text-[11px] text-on-surface-variant">
            {content.metricCustomersTargetPrefix}{' '}
            {formatA14Integer(telemetry.targetPayingCustomers, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="font-body text-xs text-on-surface-variant truncate">
            {content.metricConversionLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            trending_up
          </span>
        </div>
        <div>
          <p className="font-mono text-xl font-bold text-secondary tabular-nums">
            {formatA14Percent(telemetry.overallConversionRatePct, content.locale)}
          </p>
          <p className="mt-0.5 font-body text-[11px] text-on-surface-variant">
            {formatA14Integer(telemetry.totalVisitors, content.locale)} →{' '}
            {formatA14Integer(telemetry.totalPaid, content.locale)}
          </p>
        </div>
      </div>
    </section>
  );
}

export function A14GoldenMobDark({
  content,
  telemetry,
  dashboardSlot,
}: A14GoldenVariantProps) {
  const status = resolveA14OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A14_MOB_DARK"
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
                      ? 'h-2 w-2 rounded-full bg-error'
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
              <span>{content.backToDashboardLabel}</span>
            </Link>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="font-body text-xs text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {telemetry.hasLoadError && (
          <section
            role="alert"
            className="rounded-2xl bg-error-container/20 border border-error/40 p-4 flex flex-col gap-1"
          >
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-error">
              {content.loadErrorEyebrow}
            </span>
            <p className="font-headline text-sm font-bold text-on-surface">
              {content.loadErrorTitle}
            </p>
            <p className="font-body text-xs text-on-surface-variant">
              {content.loadErrorDescription}
            </p>
          </section>
        )}

        <MobDarkMilestoneCard content={content} telemetry={telemetry} />
        <MobDarkKpiGrid content={content} telemetry={telemetry} />

        {/* Live Growth Dashboard Slot */}
        <section className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-secondary">
              {content.dashboardSectionEyebrow}
            </span>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.dashboardSectionTitle}
            </h2>
          </div>
          <div className="min-w-0 overflow-x-auto">
            {dashboardSlot ?? (
              <div className="rounded-xl bg-surface-container-lowest p-4 text-center">
                <p className="font-headline text-sm font-semibold text-on-surface">
                  {content.dashboardUnavailableTitle}
                </p>
                <p className="mt-1 font-body text-xs text-on-surface-variant">
                  {content.dashboardUnavailableBody}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Safeguards */}
        <section className="rounded-2xl bg-surface-container-low border border-outline-variant/20 p-4 flex flex-col gap-3">
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.safeguardsTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.safeguards.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-surface-container p-3 flex items-start gap-3"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-body text-[11px] text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Admin Quick Nav */}
        <nav
          aria-label={content.quickNavTitle}
          className="fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-xl border-t border-outline-variant/20 px-3 py-2 pb-safe"
        >
          <div className="mx-auto grid max-w-xl grid-cols-4 gap-1">
            {content.quickNavItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-body text-[10px] truncate max-w-full">
                  {item.shortLabel}
                </span>
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
