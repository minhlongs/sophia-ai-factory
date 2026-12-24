'use client';

import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
  type A01Content,
  type A01Telemetry,
} from './a01-contract';
import type { A01GoldenVariantProps } from './a01-golden-desk-dark';
import { A01SignupsList } from './a01-health-signups';

function MobDarkAuditSection({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <section
      aria-label={content.auditSectionTitle}
      className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3"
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
              className="rounded-xl bg-surface-container p-3 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-secondary truncate">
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
          ))}
        </div>
      )}
    </section>
  );
}

function MobDarkBottomNav({ content }: { content: A01Content }) {
  const bottomTabs = [
    { id: 'hub', href: '/admin', icon: 'dashboard', label: content.overviewNavLabel, active: true },
    {
      id: 'growth',
      href: '/admin/growth-analytics',
      icon: 'monitoring',
      label: content.navItems[0]?.shortLabel ?? 'Growth',
      active: false,
    },
    {
      id: 'audit',
      href: '/admin/audit-vault',
      icon: 'shield_lock',
      label: content.navItems[1]?.shortLabel ?? 'Audit',
      active: false,
    },
    {
      id: 'monitor',
      href: '/dashboard/admin/monitoring',
      icon: 'hub',
      label: content.navItems[5]?.shortLabel ?? 'Monitor',
      active: false,
    },
  ];

  return (
    <nav
      aria-label={content.navSectionTitle}
      className="fixed bottom-0 inset-x-0 z-50 bg-surface-container-low/95 backdrop-blur-xl border-t border-outline-variant/15 pb-safe"
    >
      <div className="flex justify-around items-center gap-1 h-20 px-2">
        {bottomTabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={tab.active ? 'page' : undefined}
            className={
              tab.active
                ? 'flex-1 min-w-[72px] max-w-[100px] flex flex-col items-center justify-center gap-1 h-16 px-1.5 rounded-2xl bg-surface-container-high text-primary transition-all'
                : 'flex-1 min-w-[72px] max-w-[100px] flex flex-col items-center justify-center gap-1 h-16 px-1.5 rounded-2xl text-on-surface-variant hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {tab.icon}
            </span>
            <span className="font-sans text-[11px] font-medium leading-tight whitespace-nowrap">{tab.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

function MobDarkHeader({
  content,
  quiescence,
}: {
  content: A01GoldenVariantProps['content'];
  quiescence: ReturnType<typeof resolveA01QuiescenceStatus>;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface-container-low/90 backdrop-blur-xl border-b border-outline-variant/15">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
          <h1 className="font-headline text-sm font-semibold tracking-tight uppercase text-on-surface truncate">
            {content.topbarBreadcrumb}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={
              quiescence.isAlert
                ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container font-mono text-[10px] font-semibold text-on-error-container'
                : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container font-mono text-[10px] font-medium text-primary'
            }
          >
            <span
              className={quiescence.isAlert ? 'w-1.5 h-1.5 rounded-full bg-error' : 'w-1.5 h-1.5 rounded-full bg-primary'}
              aria-hidden="true"
            />
            <span>{quiescence.label}</span>
          </span>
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
      </div>
    </header>
  );
}

export function A01GoldenMobDark({
  content,
  telemetry,
  recentSignups,
  signupsLoadFailed,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A01_MOB_DARK"
    >
      {/* Fixed Mobile Top Header */}
      <MobDarkHeader content={content} quiescence={quiescence} />

      <main id="main-content" className="flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-1">
        <div className="flex flex-col w-full gap-5">
          {/* Quiescence Posture Banner */}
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
              className="rounded-2xl bg-surface-container border border-error/35 p-4 flex flex-col gap-1"
            >
              <p className="font-headline text-sm font-bold text-error">{content.dataWarningTitle}</p>
              <p className="font-body text-xs text-on-surface-variant">
                {content.dataWarningDescription}
              </p>
            </div>
          )}

          {/* Compact 3-Metric Telemetry Summary Card */}
          <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.deployShaLabel}
              </span>
              <span className="font-mono text-xs font-semibold text-secondary">
                {telemetry.deploySha ?? content.deployShaUnavailable}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-surface-container p-3 flex flex-col justify-between">
                <span className="block font-sans text-[11px] text-on-surface-variant leading-tight">
                  {content.metricUsersLabel}
                </span>
                <span className="mt-1.5 block font-headline text-lg font-bold text-on-surface tabular-nums">
                  {formatA01Number(telemetry.totalUsersCount, content.locale)}
                </span>
              </div>
              <div className="rounded-xl bg-surface-container p-3 flex flex-col justify-between">
                <span className="block font-sans text-[11px] text-on-surface-variant leading-tight">
                  {content.metricSubscriptionsLabel}
                </span>
                <span className="mt-1.5 block font-headline text-lg font-bold text-tertiary tabular-nums">
                  {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
                </span>
              </div>
              <div className="rounded-xl bg-surface-container p-3 flex flex-col justify-between">
                <span className="block font-sans text-[11px] text-on-surface-variant leading-tight">
                  {content.metricPayoutsLabel}
                </span>
                <span className="mt-1.5 block font-headline text-lg font-bold text-secondary tabular-nums">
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
                  className="flex min-h-[44px] items-center justify-between rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 hover:bg-surface-container transition-colors"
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

          {/* Recent Admin Audit Log */}
          <MobDarkAuditSection content={content} telemetry={telemetry} />

          {/* Recent User Signups */}
          <section
            aria-label={content.signupsHeading}
            className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3"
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
      <MobDarkBottomNav content={content} />
    </div>
  );
}
