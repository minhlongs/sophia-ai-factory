'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA27Integer,
  formatA27ShortSha,
  resolveA27EnvironmentLabel,
  resolveA27OverallStatus,
  type A27Content,
  type A27Telemetry,
} from './a27-contract';
import type { A27GoldenVariantProps } from './a27-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function MobDarkWorkerNodeCard({
  content,
  telemetry,
}: {
  content: A27Content;
  telemetry: A27Telemetry;
}) {
  const envLabel = resolveA27EnvironmentLabel(content, telemetry.environment);
  const shortSha = formatA27ShortSha(telemetry.deploymentSha, content.localShaFallback);

  return (
    <section className="relative overflow-hidden rounded-2xl bg-surface-container p-4 border border-outline-variant/20 flex flex-col gap-3">
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10 blur-2xl" />
      <div className="flex items-start justify-between gap-2">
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
            <h2 className="truncate font-mono text-sm font-bold text-on-surface">
              {telemetry.technicalHostname}
            </h2>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
          <span className="block font-body text-[11px] text-on-surface-variant">
            {content.workerNodeEnvLabel}
          </span>
          <span className="mt-0.5 block truncate font-headline text-xs font-bold text-on-surface">
            {envLabel}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container-low p-3 min-w-0">
          <span className="block font-body text-[11px] text-on-surface-variant">
            {content.workerNodeShaLabel}
          </span>
          <span className="mt-0.5 block truncate font-mono text-xs font-semibold text-secondary">
            {shortSha}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-surface-container-low p-2.5 text-center">
          <span className="block font-body text-[10px] text-on-surface-variant truncate">
            {content.metricDomainsActiveSuffix}
          </span>
          <span className="mt-0.5 block font-headline text-sm font-bold text-secondary tabular-nums lining-nums">
            {formatA27Integer(telemetry.activeDomainsCount, content.locale)}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container-low p-2.5 text-center">
          <span className="block font-body text-[10px] text-on-surface-variant truncate">
            {content.metricDomainsPendingSuffix}
          </span>
          <span className="mt-0.5 block font-headline text-sm font-bold text-secondary tabular-nums lining-nums">
            {formatA27Integer(telemetry.pendingDomainsCount, content.locale)}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container-low p-2.5 text-center">
          <span className="block font-body text-[10px] text-on-surface-variant truncate">
            {content.metricAuditEventsSuffix}
          </span>
          <span className="mt-0.5 block font-headline text-sm font-bold text-tertiary tabular-nums lining-nums">
            {formatA27Integer(telemetry.auditEventsCount, content.locale)}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A27GoldenMobDark({
  content,
  telemetry,
  consoleSlot,
}: A27GoldenVariantProps) {
  const status = resolveA27OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A27_MOB_DARK"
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

        {/* Primary Worker Node & Compact Telemetry */}
        <MobDarkWorkerNodeCard content={content} telemetry={telemetry} />

        {/* Conditional Real Registry Load Error Alert */}
        {telemetry.hasLoadError && (
          <div
            role="alert"
            className="rounded-2xl bg-surface-container-low border border-error/35 p-4 flex flex-col gap-1.5"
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

        {/* Primary Interactive Brand Domains Console Slot */}
        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20"
        >
          {consoleSlot}
        </section>

        {/* Domain Safeguards Stack */}
        <section
          aria-label={content.guaranteesTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.guaranteesTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3 border border-outline-variant/15"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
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
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-low px-3.5 py-2.5 border border-outline-variant/15 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors"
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
