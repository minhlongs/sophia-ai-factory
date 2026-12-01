'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA19Integer,
  formatA19Percent,
  formatA19ProgressWidth,
  resolveA19AcceptanceLabel,
  resolveA19OverallStatus,
  type A19Content,
  type A19Telemetry,
} from './a19-contract';

export interface A19GoldenVariantProps {
  content: A19Content;
  telemetry: A19Telemetry;
  consoleSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkTelemetryGrid({
  content,
  telemetry,
}: {
  content: A19Content;
  telemetry: A19Telemetry;
}) {
  const totalWidth = formatA19ProgressWidth(telemetry.activeCount, telemetry.totalCount);
  const pendingWidth = formatA19ProgressWidth(telemetry.pendingCount, telemetry.totalCount);
  const acceptedWidth = formatA19ProgressWidth(telemetry.acceptedCount, telemetry.totalCount);
  const verifiedWidth = formatA19ProgressWidth(telemetry.verifiedCount, telemetry.totalCount);
  const attentionCount = telemetry.atRiskCount + telemetry.rejectedCount;

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricTotalLabel}
          </span>
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            hub
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.totalCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalCount > 0
              ? `${content.metricTotalActivePrefix} ${formatA19Integer(telemetry.activeCount, content.locale)}`
              : content.metricTotalEmptyDetail}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${totalWidth}%` }}
          />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricPendingLabel}
          </span>
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            pending_actions
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.pendingCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.pendingCount > 0
              ? content.metricPendingDetailActive
              : content.metricPendingDetailEmpty}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div
            className="h-full rounded-full bg-secondary transition-all"
            style={{ width: `${pendingWidth}%` }}
          />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricAcceptedLabel}
          </span>
          <span className="material-symbols-outlined text-[20px] text-tertiary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="font-headline text-3xl font-bold text-on-surface tabular-nums">
              {formatA19Integer(telemetry.acceptedCount, content.locale)}
            </p>
            {telemetry.totalCount > 0 && (
              <span className="font-mono text-xs font-semibold text-tertiary tabular-nums">
                {formatA19Percent(telemetry.acceptanceRatePercent, content.locale)}
              </span>
            )}
          </div>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.acceptedCount > 0
              ? `${content.metricAcceptedCertifiedPrefix} ${formatA19Integer(telemetry.certifiedCount, content.locale)}`
              : content.metricAcceptedEmptyDetail}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div
            className="h-full rounded-full bg-tertiary transition-all"
            style={{ width: `${acceptedWidth}%` }}
          />
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricVerificationLabel}
          </span>
          <span
            className={
              attentionCount > 0
                ? 'material-symbols-outlined text-[20px] text-error'
                : 'material-symbols-outlined text-[20px] text-secondary'
            }
            aria-hidden="true"
          >
            {attentionCount > 0 ? 'warning' : 'fact_check'}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-3xl font-bold text-on-surface tabular-nums">
            {formatA19Integer(telemetry.verifiedCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {attentionCount > 0
              ? `${content.metricVerificationAtRiskPrefix} ${formatA19Integer(attentionCount, content.locale)}`
              : telemetry.verifiedCount > 0
                ? content.metricVerificationClearDetail
                : content.metricVerificationEmptyDetail}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div
            className={
              attentionCount > 0
                ? 'h-full rounded-full bg-error transition-all'
                : 'h-full rounded-full bg-primary transition-all'
            }
            style={{ width: `${verifiedWidth}%` }}
          />
        </div>
      </div>
    </section>
  );
}

function DeskDarkSideRail({
  content,
  telemetry,
}: {
  content: A19Content;
  telemetry: A19Telemetry;
}) {
  return (
    <aside aria-label={content.safeguardsTitle} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-base font-bold text-on-surface">
            {content.recentSectionTitle}
          </h2>
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            swap_horiz
          </span>
        </div>
        {telemetry.recentHandovers.length === 0 ? (
          <p className="rounded-2xl bg-surface-container-low p-4 font-body text-xs text-on-surface-variant border border-outline-variant/15">
            {content.recentSectionEmpty}
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {telemetry.recentHandovers.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
              >
                <div className="min-w-0 flex flex-col">
                  <span className="truncate font-headline text-sm font-semibold text-on-surface">
                    {item.agencyName}
                  </span>
                  <span className="font-mono text-[11px] uppercase text-on-surface-variant">
                    {item.tier}
                  </span>
                </div>
                <span
                  className={
                    item.acceptanceStatus === 'accepted'
                      ? 'shrink-0 rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-primary-container'
                      : item.acceptanceStatus === 'rejected'
                        ? 'shrink-0 rounded-full bg-error-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                        : 'shrink-0 rounded-full bg-secondary/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-secondary'
                  }
                >
                  {resolveA19AcceptanceLabel(item.acceptanceStatus, content)}
                </span>
              </div>
            ))}
          </div>
        )}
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
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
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
                <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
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
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
      </nav>
    </aside>
  );
}

export function A19GoldenDeskDark({
  content,
  telemetry,
  consoleSlot,
}: A19GoldenVariantProps) {
  const status = resolveA19OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A19_DESK_DARK"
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
                    status.isError
                      ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3.5 py-1.5 border border-error/30 font-mono text-xs font-semibold text-on-error-container'
                      : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary'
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                    verified_user
                  </span>
                  <span>{status.label}</span>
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

        {/* Controlled Handover Governance Boundary Strip */}
        <section className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                shield_lock
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                  {content.policyBannerEyebrow}
                </span>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">
                  {content.policyBadge}
                </span>
              </div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.policyBannerTitle}
              </h2>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.policyBannerDescription}
              </p>
            </div>
          </div>
          <div className="shrink-0 rounded-2xl bg-surface-container-lowest px-4 py-2.5 border border-outline-variant/20">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.adminScopeLabel}
            </span>
            <span className="mt-0.5 block max-w-[200px] truncate font-mono text-xs font-semibold text-on-surface">
              {telemetry.adminId}
            </span>
          </div>
        </section>

        {/* Conditional Real Load Error Alert */}
        {telemetry.hasLoadError && (
          <div
            role="alert"
            className="rounded-[28px] bg-surface-container-low border border-error/35 p-6 flex items-start gap-4"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-error-container text-on-error-container">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                warning
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="inline-flex w-fit rounded-full bg-error-container px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-on-error-container">
                {content.loadErrorEyebrow}
              </span>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.loadErrorTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.loadErrorDescription}
              </p>
            </div>
          </div>
        )}

        {/* 4-Card Cinema Dark Telemetry Grid with Progress Bars */}
        <DeskDarkTelemetryGrid content={content} telemetry={telemetry} />

        {/* 2/3 Primary Interactive Handover Console + 1/3 Recent Handovers & Safeguards Rail */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <section
            aria-label={content.consoleSectionTitle}
            className="xl:col-span-2 flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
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

          <DeskDarkSideRail content={content} telemetry={telemetry} />
        </div>
      </div>
    </div>
  );
}
