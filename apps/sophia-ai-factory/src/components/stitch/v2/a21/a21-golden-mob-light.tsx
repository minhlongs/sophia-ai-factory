'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { A21GoldenVariantProps } from './a21-golden-desk-dark';

export function A21GoldenMobLight({
  content,
  telemetry,
  explorerSlot,
}: A21GoldenVariantProps) {
  const statusLabel =
    telemetry.chainValid === true
      ? content.statusVerified
      : telemetry.chainValid === false
        ? content.statusTampered
        : content.statusUnverified;

  const scopeValue = telemetry.orgId ?? content.platformScopeFallback;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A21_MOB_LIGHT"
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
              {telemetry.latestHashPrefix && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-primary">
                  <span>SHA:</span>
                  <span className="font-semibold">{telemetry.latestHashPrefix}</span>
                </span>
              )}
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

        {/* Conditional Real Integrity Alert Card */}
        {telemetry.chainValid === false && (
          <div
            role="alert"
            className="rounded-2xl bg-error/10 border border-error/30 p-4 flex flex-col gap-1.5"
          >
            <div className="flex items-center gap-2 text-error">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                warning
              </span>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                {content.integrityAlertEyebrow}
              </span>
            </div>
            <p className="font-headline text-sm font-bold text-on-surface">
              {content.integrityAlertTitle}
            </p>
            <p className="font-body text-xs text-on-surface-variant">
              {telemetry.tamperedReason ?? content.integrityAlertFallbackReason}
            </p>
          </div>
        )}

        {/* Executive Ivory 2x2 Shadowed Status Cards */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                verified_user
              </span>
              <span
                className={
                  telemetry.chainValid === false
                    ? 'rounded bg-error/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-error'
                    : 'rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary'
                }
              >
                {statusLabel}
              </span>
            </div>
            <div>
              <p className="font-headline text-xs font-bold text-on-surface">
                {content.metricChainLabel}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-on-surface-variant truncate">
                {telemetry.verifiedAt ?? content.notVerifiedYetLabel}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                receipt_long
              </span>
              <span className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant">
                D1
              </span>
            </div>
            <div>
              <p className="font-headline text-xs font-bold text-on-surface">
                {content.metricEventsLabel}
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-primary tabular-nums">
                {telemetry.totalEvents.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              database
            </span>
            <div className="min-w-0">
              <p className="font-headline text-xs font-bold text-on-surface">
                {content.metricStorageLabel}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-on-surface-variant">
                {telemetry.d1Connected
                  ? content.metricStorageValueConnected
                  : content.metricStorageValueUnavailable}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              domain
            </span>
            <div className="min-w-0">
              <p className="font-headline text-xs font-bold text-on-surface">
                {content.orgScopeLabel}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-on-surface-variant">
                {scopeValue}
              </p>
            </div>
          </div>
        </section>

        {/* Primary Interactive Audit Vault Explorer */}
        <section
          aria-label={content.explorerSectionTitle}
          className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/35 shadow-sm"
        >
          {explorerSlot}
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
