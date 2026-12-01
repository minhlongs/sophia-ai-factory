'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
} from './a01-contract';
import type { A01GoldenVariantProps } from './a01-golden-desk-dark';

function MobDarkAuditAndNav({
  content,
  telemetry,
  overviewSlot,
}: A01GoldenVariantProps) {
  return (
    <>
      <section
        aria-label={content.auditSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.auditSectionTitle}
          </h2>
          <Link
            href="/admin/audit-vault"
            className="inline-flex min-h-[44px] items-center font-mono text-xs font-semibold text-secondary"
          >
            {content.auditViewAllLabel}
          </Link>
        </div>
        {telemetry.recentAuditEvents.length === 0 ? (
          <p className="font-body text-xs text-on-surface-variant">
            {content.auditEmptyTitle}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {telemetry.recentAuditEvents.map((event) => (
              <div
                key={event.id}
                className="rounded-xl bg-surface-container-low p-3 border border-outline-variant/15"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-secondary truncate">
                    {event.actionType}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                    {formatA01Timestamp(event.createdAtEpoch, content.locale)}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-on-surface-variant truncate">
                  {event.actorUserId}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        aria-label={content.overviewSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20"
      >
        {overviewSlot}
      </section>

      <nav
        aria-label={content.navSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3"
      >
        <div className="grid grid-cols-2 gap-2">
          {content.navItems.slice(0, 4).map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                {nav.icon}
              </span>
              <span className="truncate">{nav.shortLabel}</span>
            </Link>
          ))}
        </div>
        <p className="text-center font-mono text-[11px] text-on-surface-variant">
          {content.footerCaption}
        </p>
      </nav>
    </>
  );
}

export function A01GoldenMobDark({
  content,
  telemetry,
  overviewSlot,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A01_MOB_DARK"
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
                  quiescence.isAlert
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-error-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                    : 'inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-tertiary'
                }
              >
                <span
                  className={quiescence.isAlert ? 'h-2 w-2 rounded-full bg-error' : 'h-2 w-2 rounded-full bg-tertiary'}
                  aria-hidden="true"
                />
                <span>{quiescence.label}</span>
              </span>
            </div>

            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToDashboardLabel}
            </Link>

            <div>
              <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="mt-1 font-body text-xs text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Quiescence Posture Banner (A01_MOB_DARK Signature Element) */}
        <section
          aria-label={content.quiescenceBannerEyebrow}
          className={
            quiescence.isAlert
              ? 'rounded-2xl bg-surface-container p-4 border border-error/30 flex items-center justify-between gap-3'
              : 'rounded-2xl bg-surface-container p-4 border border-primary/25 flex items-center justify-between gap-3'
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={
                quiescence.isAlert
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container'
              }
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {quiescence.isAlert ? 'gpp_maybe' : 'verified_user'}
              </span>
            </div>
            <div className="min-w-0">
              <span
                className={
                  quiescence.isAlert
                    ? 'block font-mono text-[11px] uppercase tracking-wider text-error'
                    : 'block font-mono text-[11px] uppercase tracking-wider text-secondary'
                }
              >
                {content.quiescenceBannerEyebrow}
              </span>
              <p className="font-headline text-sm font-semibold text-on-surface">
                {quiescence.isAlert
                  ? content.quiescenceBannerActiveTitle
                  : content.quiescenceBannerNormalTitle}
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/admin/monitoring"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-surface-bright px-3.5 py-2 font-mono text-xs font-semibold text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            {content.quiescenceBannerActionLabel}
          </Link>
        </section>

        {telemetry.dataLoadFailed && (
          <div
            role="alert"
            className="rounded-2xl bg-surface-container-low border border-error/35 p-4 flex flex-col gap-1"
          >
            <p className="font-headline text-sm font-bold text-error">{content.dataWarningTitle}</p>
            <p className="font-body text-xs text-on-surface-variant">
              {content.dataWarningDescription}
            </p>
          </div>
        )}

        {/* Compact 3-Metric Telemetry Summary Card */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.deployShaLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-secondary">
              {telemetry.deploySha ?? content.deployShaUnavailable}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-surface-container-low p-3">
              <span className="block font-body text-[11px] text-on-surface-variant">
                {content.metricUsersLabel}
              </span>
              <span className="mt-1 block font-mono text-base font-bold text-on-surface tabular-nums">
                {formatA01Number(telemetry.totalUsersCount, content.locale)}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <span className="block font-body text-[11px] text-on-surface-variant">
                {content.metricSubscriptionsLabel}
              </span>
              <span className="mt-1 block font-mono text-base font-bold text-tertiary tabular-nums">
                {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <span className="block font-body text-[11px] text-on-surface-variant">
                {content.metricPayoutsLabel}
              </span>
              <span className="mt-1 block font-mono text-base font-bold text-secondary tabular-nums">
                {formatA01Number(telemetry.pendingPayoutsCount, content.locale)}
              </span>
            </div>
          </div>
        </section>

        {/* Actionable Admin Modules Stack */}
        <section aria-label={content.governanceActionsTitle} className="flex flex-col gap-3">
          <h2 className="font-headline text-sm font-bold text-on-surface px-1">
            {content.governanceActionsTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.navItems.slice(0, 4).map((nav) => (
              <Link
                key={nav.id}
                href={nav.href}
                className="flex min-h-[44px] items-center justify-between rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 hover:bg-surface-container-low transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-secondary">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {nav.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-headline text-sm font-semibold text-on-surface truncate">
                      {nav.label}
                    </p>
                    <p className="font-body text-xs text-on-surface-variant truncate">
                      {nav.description}
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            ))}
          </div>
        </section>

        <MobDarkAuditAndNav
          content={content}
          telemetry={telemetry}
          overviewSlot={overviewSlot}
        />
      </div>
    </div>
  );
}
