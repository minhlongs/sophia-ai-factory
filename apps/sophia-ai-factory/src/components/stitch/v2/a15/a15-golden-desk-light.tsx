'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA15Integer,
  formatA15Money,
  resolveA15OverallStatus,
  type A15Content,
  type A15Telemetry,
} from './a15-contract';
import type { A15GoldenVariantProps } from './a15-golden-desk-dark';

function DeskLightTelemetryGrid({
  content,
  telemetry,
  statusLabel,
}: {
  content: A15Content;
  telemetry: A15Telemetry;
  statusLabel: string;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricVolumeLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            account_balance_wallet
          </span>
        </div>
        <p className="truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA15Money(
            telemetry.totalPendingAmountCents,
            telemetry.primaryCurrency,
            content.locale,
          )}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricPendingLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {formatA15Integer(telemetry.pendingCount, content.locale)}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricPartnersLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            groups
          </span>
        </div>
        <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA15Integer(telemetry.uniquePartnersCount, content.locale)}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {content.metricCommissionsLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {formatA15Integer(telemetry.totalCommissionsCount, content.locale)}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricGateLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <p className="font-headline text-2xl font-bold text-on-surface">
          {content.metricGateValue}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant/20 pt-4">
          <span className="truncate font-body text-xs text-on-surface-variant">
            {content.metricGateDetail}
          </span>
          <span className="shrink-0 font-mono text-xs font-semibold text-primary">
            {statusLabel}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A15GoldenDeskLight({
  content,
  telemetry,
  queueSlot,
}: A15GoldenVariantProps) {
  const status = resolveA15OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A15_DESK_LIGHT"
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
              {content.gatePolicyBadge}
            </span>
          </div>
        </section>

        {/* Executive Studio Ivory Status Bar */}
        <div
          className={
            status.isError
              ? 'w-full rounded-2xl bg-surface-container-high px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-error shadow-sm'
              : 'w-full rounded-2xl bg-surface-container-high px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-primary shadow-sm'
          }
          role={status.isError ? 'alert' : undefined}
        >
          <div className="flex items-center gap-3">
            <span
              className={
                status.isError
                  ? 'material-symbols-outlined text-error text-2xl'
                  : 'material-symbols-outlined text-primary text-2xl'
              }
              aria-hidden="true"
            >
              {status.isError ? 'gpp_maybe' : 'shield_lock'}
            </span>
            <div>
              <p className="font-headline text-sm font-bold text-on-surface">
                {status.isError ? content.loadErrorTitle : content.gateBannerTitle}
              </p>
              <p className="font-body text-xs text-on-surface-variant">
                {status.isError ? content.loadErrorDescription : content.gateBannerDescription}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs text-on-surface border border-outline-variant/25">
              {content.adminScopeLabel}: {telemetry.adminId}
            </span>
          </div>
        </div>

        {/* 3-Column Executive Ivory Telemetry Cards */}
        <DeskLightTelemetryGrid
          content={content}
          telemetry={telemetry}
          statusLabel={status.label}
        />

        {/* Full-Width Primary Interactive Payout Review Queue */}
        <section
          aria-label={content.queueSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.queueSectionEyebrow}
            </span>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {content.queueSectionTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.queueSectionSubtitle}
            </p>
          </div>
          <div>{queueSlot}</div>
        </section>

        {/* Bottom Executive Governance & Admin Navigation Strip */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section
            aria-label={content.guaranteesTitle}
            className="lg:col-span-2 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
          >
            <div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.guaranteesTitle}
              </h2>
              <p className="mt-1 font-body text-xs text-on-surface-variant">
                {content.guaranteesSubtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {content.guarantees.map((item) => (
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
