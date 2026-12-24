'use client';

import type { ReactNode } from 'react';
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

export interface A27GoldenVariantProps {
  content: A27Content;
  telemetry: A27Telemetry;
  consoleSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkTelemetryGrid({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const envLabel = resolveA27EnvironmentLabel(content, telemetry.environment);
  const readinessPct = formatA27Percent(
    telemetry.totalChecksPassed,
    telemetry.totalChecksRequired,
    content.locale,
  );

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricDomainsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            domain
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA27Integer(telemetry.activeDomainsCount, content.locale)}{' '}
            <span className="font-body text-sm font-medium text-on-surface-variant">
              {content.metricDomainsActiveSuffix}
            </span>
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalDomainsCount > 0
              ? `${formatA27Integer(telemetry.pendingDomainsCount, content.locale)} ${content.metricDomainsPendingSuffix} • ${formatA27Integer(telemetry.totalDomainsCount, content.locale)} ${content.metricDomainsTotalSuffix}`
              : content.metricDomainsEmptyDetail}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricReadinessLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            fact_check
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {telemetry.totalChecksRequired > 0
              ? `${formatA27Integer(telemetry.totalChecksPassed, content.locale)}/${formatA27Integer(telemetry.totalChecksRequired, content.locale)}`
              : readinessPct}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalChecksRequired > 0
              ? `${content.metricReadinessDetailPrefix} ${readinessPct}`
              : content.metricReadinessEmptyDetail}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricRuntimeLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            dns
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-2xl font-bold text-on-surface">
            {envLabel}
          </p>
          <p className="mt-1 truncate font-mono text-xs text-on-surface-variant">
            {content.metricRuntimeWorkerPrefix} {telemetry.workerName}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricAuditLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums lining-nums">
            {formatA27Integer(telemetry.staticAllowedHostsCount, content.locale)}{' '}
            <span className="font-body text-sm font-medium text-on-surface-variant">
              {content.metricAuditHostsSuffix}
            </span>
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {formatA27Integer(telemetry.auditEventsCount, content.locale)}{' '}
            {content.metricAuditEventsSuffix}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkSideRail({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const shortSha = formatA27ShortSha(telemetry.deploymentSha, content.localShaFallback);

  return (
    <aside aria-label={content.guaranteesTitle} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-wider text-secondary">
            {content.workerNodeEyebrow}
          </span>
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            hub
          </span>
        </div>
        <dl className="flex flex-col gap-3 text-xs">
          <div className="rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15">
            <dt className="font-body text-on-surface-variant">{content.workerNodeOriginLabel}</dt>
            <dd className="mt-1 break-all font-mono text-xs font-semibold text-secondary">
              {telemetry.technicalOrigin}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-surface-container-low p-3 border border-outline-variant/15">
              <dt className="font-body text-on-surface-variant">{content.workerNodeEnvLabel}</dt>
              <dd className="mt-1 font-headline text-xs font-bold text-on-surface">
                {resolveA27EnvironmentLabel(content, telemetry.environment)}
              </dd>
            </div>
            <div className="rounded-2xl bg-surface-container-low p-3 border border-outline-variant/15">
              <dt className="font-body text-on-surface-variant">{content.workerNodeShaLabel}</dt>
              <dd className="mt-1 truncate font-mono text-xs font-semibold text-on-surface">
                {shortSha}
              </dd>
            </div>
          </div>
          <div className="rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15">
            <dt className="font-body text-on-surface-variant">{content.workerNodeHostsLabel}</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {telemetry.staticAllowedHosts.length > 0 ? (
                telemetry.staticAllowedHosts.map((host) => (
                  <span
                    key={host}
                    className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface"
                  >
                    {host}
                  </span>
                ))
              ) : (
                <span className="font-body text-xs text-on-surface-variant">
                  {content.workerNodeNoHostsLabel}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <p className="mt-1 font-body text-xs text-on-surface-variant">
              {content.guaranteesSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.guarantees.map((item) => (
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
      </nav>
    </aside>
  );
}

export function A27GoldenDeskDark({
  content,
  telemetry,
  consoleSlot,
}: A27GoldenVariantProps) {
  const status = resolveA27OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A27_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        {/* Cinema Dark Room Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 md:p-8 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="flex max-w-2xl flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium uppercase tracking-wider text-on-primary-container">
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
                    ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3.5 py-1.5 font-mono text-xs font-semibold text-on-error-container'
                    : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary'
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
                {status.truthLabel}
              </span>
              <span className="inline-flex items-center rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                {status.label}
              </span>
            </div>
          </div>
        </section>

        {/* Governance Notice Banner */}
        <div
          role={status.isError ? 'alert' : undefined}
          className={
            status.isError
              ? 'w-full rounded-[24px] bg-surface-container-low border border-error/40 p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between'
              : 'w-full rounded-[24px] bg-surface-container-low border border-outline-variant/20 p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between'
          }
        >
          <div className="flex items-start gap-4">
            <div
              className={
                status.isError
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container/20 text-secondary'
              }
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {status.isError ? 'gpp_maybe' : status.hasPending ? 'warning' : 'verified_user'}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
                {status.isError ? content.loadErrorEyebrow : content.noticeEyebrow}
              </p>
              <h2 className="mt-0.5 font-headline text-sm font-bold text-on-surface">
                {status.isError
                  ? content.loadErrorTitle
                  : status.hasPending
                    ? content.noticePendingTitle
                    : content.noticeHealthyTitle}
              </h2>
              <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                {status.isError
                  ? content.loadErrorDescription
                  : status.hasPending
                    ? content.noticePendingDescription
                    : content.noticeHealthyDescription}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-high px-3.5 py-1.5 font-mono text-xs text-on-surface">
            {content.adminScopeLabel}: {telemetry.adminId}
          </span>
        </div>

        {/* 4-Column Telemetry Grid */}
        <DeskDarkTelemetryGrid content={content} telemetry={telemetry} />

        {/* Asymmetric 8/4 Split Workspace */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section
            aria-label={content.consoleSectionTitle}
            className="xl:col-span-8 flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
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

          <div className="xl:col-span-4">
            <DeskDarkSideRail content={content} telemetry={telemetry} />
          </div>
        </div>

        <footer className="border-t border-outline-variant/15 pt-4 text-center font-mono text-xs text-on-surface-variant">
          {content.footerCaption}
        </footer>
      </div>
    </div>
  );
}
