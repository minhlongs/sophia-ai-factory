'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA19Integer,
  formatA19Percent,
  resolveA19OverallStatus,
  type A19Content,
  type A19Telemetry,
} from './a19-contract';
import type { A19GoldenVariantProps } from './a19-golden-desk-dark';

function MobLightStatusGrid({
  content,
  telemetry,
  statusLabel,
  isError,
}: {
  content: A19Content;
  telemetry: A19Telemetry;
  statusLabel: string;
  isError: boolean;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            hub
          </span>
          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary tabular-nums">
            {formatA19Integer(telemetry.activeCount, content.locale)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricTotalLabel}
          </p>
          <p className="mt-0.5 font-headline text-base font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.totalCount, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            pending_actions
          </span>
          <span
            className={
              isError
                ? 'rounded bg-error/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-error'
                : 'rounded bg-surface-container px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant'
            }
          >
            {statusLabel}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricPendingLabel}
          </p>
          <p className="mt-0.5 font-headline text-base font-bold text-primary tabular-nums">
            {formatA19Integer(telemetry.pendingCount, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            verified_user
          </span>
          <span className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant tabular-nums">
            {formatA19Percent(telemetry.acceptanceRatePercent, content.locale)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricAcceptedLabel}
          </p>
          <p className="mt-0.5 font-headline text-base font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.acceptedCount, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          fact_check
        </span>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricVerificationLabel}
          </p>
          <p className="mt-0.5 font-headline text-base font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.verifiedCount, content.locale)}
          </p>
        </div>
      </div>
    </section>
  );
}

export function A19GoldenMobLight({
  content,
  telemetry,
  consoleSlot,
}: A19GoldenVariantProps) {
  const status = resolveA19OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A19_MOB_LIGHT"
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
                  status.isError
                    ? 'inline-flex items-center rounded-full bg-error/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-error'
                    : 'inline-flex items-center rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-primary'
                }
              >
                {status.truthLabel}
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

        {/* Executive Ivory Policy Notice */}
        <div className="rounded-2xl bg-secondary-fixed/60 text-on-secondary-fixed p-4 border border-outline-variant/25 shadow-sm flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
            shield_lock
          </span>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="font-headline text-xs font-bold">{content.policyBadge}</span>
            <span className="font-body text-xs text-on-secondary-fixed-variant">
              {content.policyBannerTitle}
            </span>
          </div>
        </div>

        {/* Conditional Real Load Error Alert */}
        {telemetry.hasLoadError && (
          <div
            role="alert"
            className="rounded-2xl bg-error/10 border border-error/30 p-4 flex flex-col gap-1.5"
          >
            <div className="flex items-center gap-2 text-error">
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

        {/* Executive Ivory 2x2 Shadowed Status Cards */}
        <MobLightStatusGrid
          content={content}
          telemetry={telemetry}
          statusLabel={status.label}
          isError={status.isError}
        />

        {/* Primary Interactive Handover Console Slot */}
        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/35 shadow-sm overflow-x-auto"
        >
          {consoleSlot}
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
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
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
