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

function DeskLightTelemetryGrid({
  content,
  telemetry,
}: {
  content: A19Content;
  telemetry: A19Telemetry;
}) {
  const attentionCount = telemetry.atRiskCount + telemetry.rejectedCount;

  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-xs uppercase tracking-wider">
            {content.metricTotalLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            hub
          </span>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.totalCount, content.locale)}
          </span>
          <span className="font-body text-xs text-on-surface-variant">
            {telemetry.totalCount > 0
              ? `${content.metricTotalActivePrefix} ${formatA19Integer(telemetry.activeCount, content.locale)}`
              : content.metricTotalEmptyDetail}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-xs uppercase tracking-wider">
            {content.metricPendingLabel}
          </span>
          <span className="material-symbols-outlined text-secondary" aria-hidden="true">
            pending_actions
          </span>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.pendingCount, content.locale)}
          </span>
          <span className="font-body text-xs text-on-surface-variant">
            {telemetry.pendingCount > 0
              ? content.metricPendingDetailActive
              : content.metricPendingDetailEmpty}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-xs uppercase tracking-wider">
            {content.metricAcceptedLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.acceptedCount, content.locale)}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {telemetry.totalCount > 0
              ? formatA19Percent(telemetry.acceptanceRatePercent, content.locale)
              : content.metricAcceptedEmptyDetail}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-on-surface-variant">
          <span className="font-mono text-xs uppercase tracking-wider">
            {content.metricVerificationLabel}
          </span>
          <span
            className={
              attentionCount > 0
                ? 'material-symbols-outlined text-error'
                : 'material-symbols-outlined text-primary'
            }
            aria-hidden="true"
          >
            {attentionCount > 0 ? 'warning' : 'fact_check'}
          </span>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.verifiedCount, content.locale)}
          </span>
          <span
            className={
              attentionCount > 0
                ? 'font-body text-xs font-semibold text-error'
                : 'font-body text-xs text-on-surface-variant'
            }
          >
            {attentionCount > 0
              ? `${content.metricVerificationAtRiskPrefix} ${formatA19Integer(attentionCount, content.locale)}`
              : telemetry.verifiedCount > 0
                ? content.metricVerificationClearDetail
                : content.metricVerificationEmptyDetail}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A19GoldenDeskLight({
  content,
  telemetry,
  consoleSlot,
}: A19GoldenVariantProps) {
  const status = resolveA19OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A19_DESK_LIGHT"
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
                status.isError
                  ? 'inline-flex items-center gap-2 rounded-full bg-error text-on-error px-3.5 py-1.5 font-mono text-xs font-semibold'
                  : 'inline-flex items-center gap-2 rounded-full bg-primary text-on-primary px-3.5 py-1.5 font-mono text-xs font-semibold shadow-sm'
              }
            >
              {status.truthLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/30 font-mono text-xs text-on-surface-variant">
              {status.label}
            </span>
          </div>
        </section>

        {/* Executive Studio Ivory Governance Notice Bar */}
        <div
          className={
            status.isError
              ? 'w-full rounded-2xl bg-error-container text-on-error-container px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-error shadow-sm'
              : 'w-full rounded-2xl bg-secondary-fixed text-on-secondary-fixed px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-secondary shadow-sm'
          }
          role={status.isError ? 'alert' : undefined}
        >
          <div className="flex items-start gap-3">
            <span
              className={
                status.isError
                  ? 'material-symbols-outlined text-error text-2xl mt-0.5'
                  : 'material-symbols-outlined text-secondary text-2xl mt-0.5'
              }
              aria-hidden="true"
            >
              {status.isError ? 'gpp_maybe' : 'shield_lock'}
            </span>
            <div>
              <p className="font-headline text-sm font-bold">
                {status.isError ? content.loadErrorTitle : content.policyBannerTitle}
              </p>
              <p
                className={
                  status.isError
                    ? 'font-body text-xs'
                    : 'font-body text-xs text-on-secondary-fixed-variant'
                }
              >
                {status.isError ? content.loadErrorDescription : content.policyBannerDescription}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs text-on-surface border border-outline-variant/25">
              {content.adminScopeLabel}: {telemetry.adminId}
            </span>
          </div>
        </div>

        {/* 4-Column Executive Ivory Telemetry Cards */}
        <DeskLightTelemetryGrid content={content} telemetry={telemetry} />

        {/* Full-Width Primary Interactive Handover Console */}
        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.consoleSectionEyebrow}
            </span>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {content.consoleSectionTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.consoleSectionSubtitle}
            </p>
          </div>
          <div className="min-w-0 overflow-x-auto">{consoleSlot}</div>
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
                  <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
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
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                      {nav.icon}
                    </span>
                    <span>{nav.label}</span>
                  </span>
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                    chevron_right
                  </span>
                </Link>
              ))}
            </div>
            <p className="font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
          </nav>
        </div>
      </div>
    </div>
  );
}
