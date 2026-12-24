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

function MobLightStatusGrid({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const readinessPct = formatA27Percent(
    telemetry.totalChecksPassed,
    telemetry.totalChecksRequired,
    content.locale,
  );

  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            domain
          </span>
          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
            {content.metricDomainsActiveSuffix}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricDomainsLabel}
          </p>
          <p className="mt-0.5 font-headline text-sm font-bold text-primary tabular-nums lining-nums">
            {formatA27Integer(telemetry.activeDomainsCount, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            pending_actions
          </span>
          <span className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant">
            {content.metricDomainsPendingSuffix}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricReadinessLabel}
          </p>
          <p className="mt-0.5 font-headline text-sm font-bold text-on-surface tabular-nums lining-nums">
            {readinessPct}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          dns
        </span>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.workerNodeHostsLabel}
          </p>
          <p className="mt-0.5 font-headline text-sm font-bold text-on-surface-variant tabular-nums lining-nums">
            {formatA27Integer(telemetry.staticAllowedHostsCount, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          history
        </span>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricAuditLabel}
          </p>
          <p className="mt-0.5 font-headline text-sm font-bold text-on-surface-variant tabular-nums lining-nums">
            {formatA27Integer(telemetry.auditEventsCount, content.locale)}
          </p>
        </div>
      </div>
    </section>
  );
}

export function A27GoldenMobLight({
  content,
  telemetry,
  consoleSlot,
}: A27GoldenVariantProps) {
  const status = resolveA27OverallStatus(content, telemetry);
  const envLabel = resolveA27EnvironmentLabel(content, telemetry.environment);
  const shortSha = formatA27ShortSha(telemetry.deploymentSha, content.localShaFallback);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A27_MOB_LIGHT"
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

        {/* Workers Edge Target Card */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                public
              </span>
            </div>
            <div className="min-w-0">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.workerNodeEyebrow}
              </span>
              <p className="break-all font-mono text-xs font-bold text-on-surface">
                {telemetry.technicalOrigin}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/20 pt-3">
            <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-headline text-[11px] font-semibold text-on-surface">
              {envLabel}
            </span>
            <span className="font-mono text-[11px] text-on-surface-variant">
              {content.workerNodeShaLabel}: {shortSha}
            </span>
          </div>
        </section>

        {/* Executive Ivory Policy Notice */}
        {!telemetry.hasLoadError && (
          <div className="rounded-2xl bg-secondary-fixed/60 text-on-secondary-fixed p-4 border border-outline-variant/25 shadow-sm flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
              verified_user
            </span>
            <div className="min-w-0 flex flex-col gap-0.5">
              <span className="font-headline text-xs font-bold">{content.noticeEyebrow}</span>
              <span className="font-body text-xs text-on-secondary-fixed-variant">
                {status.hasPending ? content.noticePendingTitle : content.noticeHealthyTitle}
              </span>
            </div>
          </div>
        )}

        {/* Conditional Real Registry Load Error Alert */}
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
        <MobLightStatusGrid content={content} telemetry={telemetry} />

        {/* Primary Interactive Brand Domains Console Slot */}
        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm"
        >
          {consoleSlot}
        </section>

        {/* Safeguards Card */}
        <section
          aria-label={content.guaranteesTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
        >
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.guaranteesTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Admin Quick Nav */}
        <nav aria-label={content.quickNavTitle} className="grid grid-cols-2 gap-2.5">
          {content.quickNavItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-lowest px-3.5 py-2.5 border border-outline-variant/25 shadow-sm text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                {nav.icon}
              </span>
              <span className="truncate">{nav.shortLabel}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
