'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { A21GoldenVariantProps } from './a21-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

export function A21GoldenMobDark({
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
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A21_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Cinema Dark Mobile Secure Node Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
                {content.eyebrow}
              </span>
              <span
                className={
                  telemetry.chainValid === false
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-error/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-error'
                    : 'inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-secondary'
                }
              >
                <span
                  className={
                    telemetry.chainValid === false
                      ? 'h-2 w-2 rounded-full bg-error'
                      : 'h-2 w-2 rounded-full bg-secondary'
                  }
                  aria-hidden="true"
                />
                <span>{statusLabel}</span>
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

        {/* Conditional Real Integrity Alert Card */}
        {telemetry.chainValid === false && (
          <div
            role="alert"
            className="rounded-2xl bg-surface-container-low border border-error/35 p-4 flex flex-col gap-1.5"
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
            {telemetry.tamperedEventId && (
              <p className="font-mono text-xs text-error">
                {content.integrityAlertEventLabel}: {telemetry.tamperedEventId}
              </p>
            )}
          </div>
        )}

        {/* Compact 2x2 Dark Telemetry Grid */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/15 flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              verified_user
            </span>
            <div>
              <p className="font-body text-xs text-on-surface-variant">
                {content.metricChainLabel}
              </p>
              <p className="font-mono text-sm font-bold text-on-surface">{statusLabel}</p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/15 flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
              receipt_long
            </span>
            <div>
              <p className="font-body text-xs text-on-surface-variant">
                {content.metricEventsLabel}
              </p>
              <p className="font-mono text-sm font-bold text-on-surface tabular-nums">
                {telemetry.totalEvents.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/15 flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              fingerprint
            </span>
            <div className="min-w-0">
              <p className="font-body text-xs text-on-surface-variant">
                {content.metricDigestLabel}
              </p>
              <p className="truncate font-mono text-xs font-semibold text-secondary">
                {telemetry.latestHashPrefix ?? content.metricDigestEmpty}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/15 flex flex-col justify-between gap-2">
            <span className="material-symbols-outlined text-[20px] text-tertiary" aria-hidden="true">
              database
            </span>
            <div className="min-w-0">
              <p className="font-body text-xs text-on-surface-variant">{content.orgScopeLabel}</p>
              <p className="truncate font-mono text-xs font-semibold text-on-surface">
                {scopeValue}
              </p>
            </div>
          </div>
        </section>

        {/* Primary Interactive Audit Vault Explorer */}
        <section
          aria-label={content.explorerSectionTitle}
          className="rounded-2xl bg-surface-container p-4 border border-outline-variant/20"
        >
          {explorerSlot}
        </section>

        {/* Compact Cryptographic Guarantees Stack */}
        <section aria-label={content.guaranteesTitle} className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              shield_lock
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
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
                  <p className="font-headline text-sm font-medium text-on-surface">{item.title}</p>
                  <p className="mt-0.5 break-all font-mono text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
