'use client';

import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
} from './a01-contract';
import type { A01GoldenVariantProps } from './a01-golden-desk-dark';
import { A01SignupsList } from './a01-health-signups';

export function A01GoldenMobLight({
  content,
  telemetry,
  recentSignups,
  signupsLoadFailed,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A01_MOB_LIGHT"
    >
      {/* Fixed Mobile Top Header */}
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/20">
        <div className="h-16 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-headline text-sm font-semibold uppercase tracking-tight text-on-surface whitespace-nowrap">
              {content.locale === 'vi' ? 'Trung Tâm Điều Hành' : 'Command Center'}
            </h1>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-mono text-[10px] font-semibold">
              {quiescence.label}
            </span>
          </div>
          <Link
            href="/dashboard"
            aria-label={content.backToDashboardLabel}
            className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-1">
        <div className="flex flex-col w-full gap-5">
          {/* Worker Deploy SHA Strip */}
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
              className="rounded-xl bg-error/10 border border-error/30 p-4 flex flex-col gap-1"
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

          {/* Recent Admin Activity */}
          <section
            aria-label={content.auditSectionTitle}
            className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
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
                        <span className="font-body text-[11px] text-on-surface-variant shrink-0 tabular-nums">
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

          {/* Recent User Signups */}
          <section
            aria-label={content.signupsHeading}
            className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
          >
            <div>
              <h2 className="font-headline text-sm font-bold text-on-surface">
                {content.signupsHeading}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {content.signupsSubtitle}
              </p>
            </div>
            <A01SignupsList
              content={content}
              recentSignups={recentSignups}
              signupsLoadFailed={signupsLoadFailed}
              compact
            />
          </section>
        </div>
      </main>

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label={content.navSectionTitle}
        className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/20 pb-safe"
      >
        <div className="flex justify-around items-center gap-1 h-20 px-3">
          {content.mobileNavItems.map((nav, index) => (
            <Link
              key={nav.id}
              href={nav.href}
              aria-current={index === 0 ? 'page' : undefined}
              className={
                index === 0
                  ? 'flex-1 min-w-[72px] max-w-[116px] flex flex-col items-center justify-center gap-1 h-16 px-2 rounded-xl bg-primary-container text-on-primary-container transition-all'
                  : 'flex-1 min-w-[72px] max-w-[116px] flex flex-col items-center justify-center gap-1 h-16 px-2 rounded-xl text-on-surface-variant hover:text-on-surface transition-all'
              }
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {nav.icon}
              </span>
              <span className="font-sans text-[11px] font-medium leading-tight whitespace-nowrap">{nav.shortLabel}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
