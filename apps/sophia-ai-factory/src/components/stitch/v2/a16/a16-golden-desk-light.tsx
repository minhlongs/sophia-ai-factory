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

function DeskLightReadinessRow({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                hub
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.readinessPipelineTitle}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {content.readinessPipelineSubtitle}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary-container px-3 py-1 font-mono text-xs font-semibold text-on-secondary-container">
            <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
            <span>{formatA16Integer(telemetry.totalDeals, content.locale)}</span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-outline-variant/20 pt-4">
          <div>
            <span className="font-body text-xs text-on-surface-variant">{content.tierHotLabel}</span>
            <p className="mt-1 font-mono text-sm font-bold text-on-surface tabular-nums">
              {formatA16Integer(telemetry.hotDeals, content.locale)}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-surface-variant">{content.tierWarmLabel}</span>
            <p className="mt-1 font-mono text-sm font-bold text-on-surface tabular-nums">
              {formatA16Integer(telemetry.warmDeals, content.locale)}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-surface-variant">{content.tierColdLabel}</span>
            <p className="mt-1 font-mono text-sm font-bold text-secondary tabular-nums">
              {formatA16Integer(telemetry.coldDeals, content.locale)}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                handshake
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.readinessEnablementTitle}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {content.readinessEnablementSubtitle}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-semibold text-on-primary-container">
            {content.policyBadge}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-outline-variant/20 pt-4">
          <div>
            <span className="font-body text-xs text-on-surface-variant">
              {content.proposalsReadyLabel}
            </span>
            <p className="mt-1 font-mono text-sm font-bold text-on-surface tabular-nums">
              {formatA16Integer(telemetry.proposalsReadyCount, content.locale)}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-surface-variant">
              {content.activeSandboxesLabel}
            </span>
            <p className="mt-1 font-mono text-sm font-bold text-primary tabular-nums">
              {formatA16Integer(telemetry.activeSandboxCount, content.locale)}
            </p>
          </div>
          <div>
            <span className="font-body text-xs text-on-surface-variant">{content.wonDealsLabel}</span>
            <p className="mt-1 font-mono text-sm font-bold text-secondary tabular-nums">
              {formatA16Integer(telemetry.wonDeals, content.locale)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function DeskLightTelemetryGrid({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
          {content.metricValueLabel}
        </span>
        <p className="mt-2 truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA16UsdFromCents(telemetry.totalEstimatedValueCents, content.locale)}
        </p>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {telemetry.totalDeals > 0
            ? content.metricValueDetailActive
            : content.metricValueDetailEmpty}
        </p>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
          {content.metricDealsLabel}
        </span>
        <p className="mt-2 font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA16Integer(telemetry.totalDeals, content.locale)}
        </p>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {telemetry.totalDeals > 0
            ? `${content.metricDealsWonPrefix} ${formatA16Integer(telemetry.wonDeals, content.locale)}`
            : content.metricDealsDetailEmpty}
        </p>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
          {content.metricHotLabel}
        </span>
        <p className="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
          {formatA16Integer(telemetry.hotDeals, content.locale)}
        </p>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {telemetry.hotDeals > 0 || telemetry.warmDeals > 0
            ? `${content.metricHotWarmPrefix} ${formatA16Integer(telemetry.warmDeals, content.locale)}`
            : content.metricHotDetailEmpty}
        </p>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
          {content.metricScoreLabel}
        </span>
        <p className="mt-2 font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA16Integer(telemetry.avgBantScore, content.locale)}/100
        </p>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {telemetry.totalDeals > 0
            ? content.metricScoreDetailActive
            : content.metricScoreDetailEmpty}
        </p>
      </div>
    </section>
  );
}

export function A16GoldenDeskLight({
  content,
  telemetry,
  dealsSlot,
}: A16GoldenVariantProps) {
  const status = resolveA16OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A16_DESK_LIGHT"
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

        {/* Executive Studio Ivory Governance Status Bar */}
        <div
          className={
            status.isError
              ? 'w-full rounded-2xl bg-error-container text-on-error-container px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 border-error shadow-sm'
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
              {status.isError ? 'gpp_bad' : 'shield_lock'}
            </span>
            <div>
              <p className="font-headline text-sm font-bold text-on-surface">
                {status.isError ? content.loadErrorTitle : content.policyBannerTitle}
              </p>
              <p className="font-body text-xs text-on-surface-variant">
                {status.isError ? content.loadErrorDescription : content.policyBannerDescription}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs text-on-surface border border-outline-variant/25">
              {content.adminScopeLabel}: {telemetry.adminId}
            </span>
          </div>
        </div>

        {/* 2-Card Operational Readiness Split (A16 Desk Light Topology) */}
        <DeskLightReadinessRow content={content} telemetry={telemetry} />

        {/* 4-Column Executive Ivory KPI Row */}
        <DeskLightTelemetryGrid content={content} telemetry={telemetry} />

        {/* Full-Width Primary Interactive Enterprise Deals Workspace */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.workspaceSectionEyebrow}
            </span>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {content.workspaceSectionTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.workspaceSectionSubtitle}
            </p>
          </div>
          <div>{dealsSlot}</div>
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
