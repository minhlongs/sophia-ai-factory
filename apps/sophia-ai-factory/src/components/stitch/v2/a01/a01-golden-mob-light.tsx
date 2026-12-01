'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
} from './a01-contract';
import type { A01GoldenVariantProps } from './a01-golden-desk-dark';

function MobLightAuditAndNav({
  content,
  telemetry,
  overviewSlot,
}: A01GoldenVariantProps) {
  return (
    <>
      <section
        aria-label={content.auditSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.auditSectionTitle}
          </h2>
          <Link
            href="/admin/audit-vault"
            className="inline-flex min-h-[44px] items-center font-mono text-xs font-semibold text-primary"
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
                className="rounded-xl bg-surface-container-low p-3 flex items-start gap-2.5"
              >
                <span className="material-symbols-outlined text-[16px] text-primary mt-0.5 shrink-0" aria-hidden="true">
                  bolt
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-on-surface truncate">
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
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        aria-label={content.overviewSectionTitle}
        className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/35 shadow-sm"
      >
        {overviewSlot}
      </section>

      <nav
        aria-label={content.navSectionTitle}
        className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
      >
        <div className="grid grid-cols-3 gap-2">
          {content.mobileNavItems.map((nav, index) => (
            <Link
              key={nav.id}
              href={nav.href}
              aria-current={index === 0 ? 'page' : undefined}
              className={
                index === 0
                  ? 'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl bg-primary-container px-2 py-2 text-xs font-semibold text-on-primary-container'
                  : 'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl bg-surface-container-low px-2 py-2 text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors'
              }
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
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

export function A01GoldenMobLight({
  content,
  telemetry,
  overviewSlot,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A01_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Executive Ivory Mobile Header Card */}
        <section className="relative overflow-hidden rounded-[24px] bg-surface-container-low p-5 border border-outline-variant/35 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span
                className={
                  quiescence.isAlert
                    ? 'inline-flex items-center rounded-full bg-error/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-error'
                    : 'inline-flex items-center rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-primary'
                }
              >
                {quiescence.label}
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

        {/* Worker Deploy SHA Strip (A01_MOB_LIGHT Signature Element) */}
        <div className="flex items-center justify-between rounded-xl bg-surface-container-low p-4 border border-outline-variant/25 shadow-sm">
          <div className="flex items-center gap-2">
            <span
              className={quiescence.isAlert ? 'h-2.5 w-2.5 rounded-full bg-error' : 'h-2.5 w-2.5 rounded-full bg-primary'}
              aria-hidden="true"
            />
            <span className="font-body text-xs text-on-surface-variant">
              {content.deployShaLabel}
            </span>
          </div>
          <span className="rounded bg-surface-container-high px-2.5 py-1 font-mono text-xs font-semibold text-on-surface">
            {telemetry.deploySha ?? content.deployShaUnavailable}
          </span>
        </div>

        {telemetry.dataLoadFailed && (
          <div
            role="alert"
            className="rounded-2xl bg-error/10 border border-error/30 p-4 flex flex-col gap-1"
          >
            <p className="font-headline text-sm font-bold text-error">{content.dataWarningTitle}</p>
            <p className="font-body text-xs text-on-surface-variant">
              {content.dataWarningDescription}
            </p>
          </div>
        )}

        {/* Executive Ivory 2x2 Shadowed Metric Grid */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase text-on-surface-variant">
                {content.metricUsersLabel}
              </span>
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                group
              </span>
            </div>
            <p className="font-headline text-xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.totalUsersCount, content.locale)}
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase text-on-surface-variant">
                {content.metricSubscriptionsLabel}
              </span>
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                grid_view
              </span>
            </div>
            <p className="font-headline text-xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase text-on-surface-variant">
                {content.metricPayoutsLabel}
              </span>
              <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                payments
              </span>
            </div>
            <p className="font-headline text-xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.pendingPayoutsCount, content.locale)}
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase text-on-surface-variant">
                {content.metricQuiescenceLabel}
              </span>
              <span
                className={quiescence.isAlert ? 'h-2 w-2 rounded-full bg-error' : 'h-2 w-2 rounded-full bg-primary'}
                aria-hidden="true"
              />
            </div>
            <p className="font-headline text-sm font-bold text-on-surface">{quiescence.label}</p>
          </div>
        </section>

        {/* Governance Actions Stack */}
        <section aria-label={content.governanceActionsTitle} className="flex flex-col gap-3">
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.governanceActionsTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.navItems.slice(0, 3).map((nav, index) => (
              <Link
                key={nav.id}
                href={nav.href}
                className={
                  index === 0
                    ? 'flex min-h-[44px] items-center justify-between rounded-xl bg-primary-container p-4 text-on-primary-container shadow-sm hover:opacity-95 transition-opacity'
                    : 'flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm hover:bg-surface-container-low transition-colors'
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={
                      index === 0
                        ? 'material-symbols-outlined shrink-0'
                        : 'material-symbols-outlined shrink-0 text-primary'
                    }
                    aria-hidden="true"
                  >
                    {nav.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="font-headline text-sm font-semibold truncate">{nav.label}</p>
                    <p
                      className={
                        index === 0
                          ? 'font-body text-xs text-on-primary-container truncate'
                          : 'font-body text-xs text-on-surface-variant truncate'
                      }
                    >
                      {nav.description}
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined shrink-0" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            ))}
          </div>
        </section>

        <MobLightAuditAndNav
          content={content}
          telemetry={telemetry}
          overviewSlot={overviewSlot}
        />
      </div>
    </div>
  );
}
