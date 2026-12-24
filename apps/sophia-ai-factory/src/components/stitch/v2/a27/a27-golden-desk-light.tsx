'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA27Integer,
  formatA27Percent,
  formatA27ShortSha,
  resolveA27EnvironmentLabel,
  resolveA27OverallStatus,
  type A27Content,
  type A27Telemetry,
} from './a27-contract';
import type { A27GoldenVariantProps } from './a27-golden-desk-dark';

function DeskLightTelemetryGrid({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const activeRatio =
    telemetry.totalDomainsCount > 0
      ? Math.round((telemetry.activeDomainsCount / telemetry.totalDomainsCount) * 100)
      : 0;
  const readinessRatio =
    telemetry.totalChecksRequired > 0
      ? Math.round((telemetry.totalChecksPassed / telemetry.totalChecksRequired) * 100)
      : 0;
  const readinessPct = formatA27Percent(
    telemetry.totalChecksPassed,
    telemetry.totalChecksRequired,
    content.locale,
  );
  const envLabel = resolveA27EnvironmentLabel(content, telemetry.environment);

  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricDomainsLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            domain
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA27Integer(telemetry.activeDomainsCount, content.locale)}
          </span>
          <span className="font-body text-xs font-semibold text-secondary">
            {formatA27Integer(telemetry.pendingDomainsCount, content.locale)}{' '}
            {content.metricDomainsPendingSuffix}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${activeRatio}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricReadinessLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            fact_check
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {readinessPct}
          </span>
          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
            {formatA27Integer(telemetry.totalChecksPassed, content.locale)}/
            {formatA27Integer(telemetry.totalChecksRequired, content.locale)}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${readinessRatio}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricRuntimeLabel}
          </span>
          <span className="material-symbols-outlined text-secondary" aria-hidden="true">
            dns
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-2xl font-bold text-on-surface">{envLabel}</p>
          <p className="mt-1 truncate font-mono text-xs text-on-surface-variant">
            {telemetry.workerName}
          </p>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className={
              telemetry.environment === 'production'
                ? 'h-full w-full rounded-full bg-primary'
                : 'h-full w-1/2 rounded-full bg-secondary'
            }
          />
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricAuditLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA27Integer(telemetry.staticAllowedHostsCount, content.locale)}
          </span>
          <span className="font-body text-xs text-on-surface-variant">
            {formatA27Integer(telemetry.auditEventsCount, content.locale)}{' '}
            {content.metricAuditEventsSuffix}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div className="h-full w-full rounded-full bg-primary" />
        </div>
      </div>
    </section>
  );
}

function DeskLightBottomGrid({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const shortSha = formatA27ShortSha(telemetry.deploymentSha, content.localShaFallback);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.workerNodeEyebrow}
            </span>
            <h2 className="mt-0.5 font-headline text-base font-bold text-on-surface">
              {telemetry.workerName}
            </h2>
          </div>
          <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-semibold text-on-primary-fixed">
            {shortSha}
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-xl bg-surface-container-low p-4 flex items-center justify-between gap-3">
            <span className="font-body text-xs text-on-surface-variant">
              {content.workerNodeOriginLabel}
            </span>
            <span className="truncate font-mono text-xs font-semibold text-primary">
              {telemetry.technicalOrigin}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-low p-4 flex flex-col gap-2">
            <span className="font-body text-xs text-on-surface-variant">
              {content.workerNodeHostsLabel}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {telemetry.staticAllowedHosts.length > 0 ? (
                telemetry.staticAllowedHosts.map((host) => (
                  <span
                    key={host}
                    className="rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/25 font-mono text-xs text-on-surface"
                  >
                    {host}
                  </span>
                ))
              ) : (
                <span className="font-body text-xs text-on-surface-variant">
                  {content.workerNodeNoHostsLabel}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-5">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <p className="mt-0.5 font-body text-xs text-on-surface-variant">
              {content.guaranteesSubtitle}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3.5"
              >
                <span
                  className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <div className="min-w-0">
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

        <nav aria-label={content.quickNavTitle} className="border-t border-outline-variant/20 pt-4">
          <div className="grid grid-cols-2 gap-2">
            {content.quickNavItems.map((nav) => (
              <Link
                key={nav.id}
                href={nav.href}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
              >
                <span
                  className="material-symbols-outlined text-[16px] text-primary"
                  aria-hidden="true"
                >
                  {nav.icon}
                </span>
                <span className="truncate">{nav.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </section>
    </div>
  );
}

function resolveDeskLightBanner(
  content: A27Content,
  status: ReturnType<typeof resolveA27OverallStatus>,
) {
  if (status.isError) {
    return {
      classes: 'bg-surface-container-high border-error',
      icon: 'gpp_maybe',
      iconColor: 'text-error',
      title: content.loadErrorTitle,
      description: content.loadErrorDescription,
    };
  }
  if (status.hasPending) {
    return {
      classes: 'bg-secondary-fixed/70 text-on-secondary-fixed border-secondary',
      icon: 'warning',
      iconColor: 'text-secondary',
      title: content.noticePendingTitle,
      description: content.noticePendingDescription,
    };
  }
  return {
    classes: 'bg-surface-container-high border-primary',
    icon: 'verified_user',
    iconColor: 'text-primary',
    title: content.noticeHealthyTitle,
    description: content.noticeHealthyDescription,
  };
}

export function A27GoldenDeskLight({
  content,
  telemetry,
  consoleSlot,
}: A27GoldenVariantProps) {
  const status = resolveA27OverallStatus(content, telemetry);
  const banner = resolveDeskLightBanner(content, status);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A27_DESK_LIGHT"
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

        {/* Executive Studio Ivory Left-Accented Status Bar */}
        <div
          role={status.isError ? 'alert' : undefined}
          className={`w-full rounded-2xl px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-l-4 shadow-sm ${banner.classes}`}
        >
          <div className="flex items-center gap-3">
            <span className={`material-symbols-outlined text-2xl ${banner.iconColor}`} aria-hidden="true">
              {banner.icon}
            </span>
            <div>
              <p className="font-headline text-sm font-bold text-on-surface">{banner.title}</p>
              <p className="font-body text-xs text-on-surface-variant">{banner.description}</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs text-on-surface border border-outline-variant/25">
            {content.adminScopeLabel}: {telemetry.adminId}
          </span>
        </div>

        {/* 4-Column Ivory Progress KPI Cards */}
        <DeskLightTelemetryGrid content={content} telemetry={telemetry} />

        {/* Full-Width Interactive Brand Domains Console */}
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
            <p className="font-body text-xs text-on-surface-variant">
              {content.consoleSectionSubtitle}
            </p>
          </div>
          {consoleSlot}
        </section>

        {/* 2-Column Bottom Grid (Technical Runtime Identity & Governance Safeguards) */}
        <DeskLightBottomGrid content={content} telemetry={telemetry} />

        <footer className="border-t border-outline-variant/20 pt-4 text-center font-mono text-xs text-on-surface-variant">
          {content.footerCaption}
        </footer>
      </div>
    </div>
  );
}
