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
import { A01SignupsList, resolveA01HealthQuiescence } from './a01-health-signups';

const SIDEBAR_NAV_IDS = [
  'growth-analytics',
  'audit-vault',
  'affiliate-payouts',
  'white-label',
  'monitoring',
] as const;

function DeskLightSidebar({ content }: { content: A01Content }) {
  const sidebarItems = SIDEBAR_NAV_IDS.map((id) =>
    content.navItems.find((item) => item.id === id),
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <aside
      aria-label={content.navSectionTitle}
      className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/20"
    >
      <div className="px-6 mb-8 flex items-center justify-between">
        <span className="font-headline text-lg font-semibold text-primary">Sophia AI</span>
      </div>

      <nav className="flex-1 px-4 space-y-1 flex flex-col">
        <Link
          href="/admin"
          aria-current="page"
          className="flex min-h-[44px] items-center px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-bold text-sm transition-all"
        >
          <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
            home
          </span>
          <span>{content.overviewNavLabel}</span>
        </Link>

        {sidebarItems.map((nav) => (
          <Link
            key={nav.id}
            href={nav.href}
            className="flex min-h-[44px] items-center px-4 py-2.5 rounded-xl text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all"
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {nav.icon}
            </span>
            <span className="truncate">{nav.label}</span>
          </Link>
        ))}
      </nav>

      <div className="px-4 pt-4">
        <Link
          href="/dashboard"
          className="flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_back
          </span>
          <span className="truncate">{content.backToDashboardLabel}</span>
        </Link>
      </div>
    </aside>
  );
}

function DeskLightTopbar({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl shadow-sm z-40 flex items-center justify-between px-8 border-b border-outline-variant/20">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-lg text-xs font-medium text-on-surface">
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
            admin_panel_settings
          </span>
          <span className="truncate">{content.topbarBreadcrumb}</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-lg font-mono text-xs text-primary">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            terminal
          </span>
          <span>{telemetry.deploySha ?? content.deployShaUnavailable}</span>
        </div>
        <Link
          href="/dashboard/admin/monitoring"
          aria-label={content.quiescenceBannerActionLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-container transition-colors text-on-surface-variant"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
        </Link>
        <div
          title={telemetry.operatorEmail ?? content.operatorLabel}
          className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0"
        >
          <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
            person
          </span>
        </div>
      </div>
    </header>
  );
}

function DeskLightMetricGrid({
  content,
  telemetry,
  quiescenceLabel,
  quiescenceCaption,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
  quiescenceLabel: string;
  quiescenceCaption: string;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {content.metricUsersLabel}
            </p>
            <p className="mt-1 font-headline text-2xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.totalUsersCount, content.locale)}
            </p>
          </div>
          <span className="material-symbols-outlined text-2xl text-primary/40" aria-hidden="true">
            group
          </span>
        </div>
        <p className="border-t border-outline-variant/20 pt-3 font-body text-xs text-on-surface-variant">
          {content.metricUsersCaption}
        </p>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {content.metricSubscriptionsLabel}
            </p>
            <p className="mt-1 font-headline text-2xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
            </p>
          </div>
          <span className="material-symbols-outlined text-2xl text-primary/40" aria-hidden="true">
            workspace_premium
          </span>
        </div>
        <p className="border-t border-outline-variant/20 pt-3 font-body text-xs text-on-surface-variant">
          {content.metricSubscriptionsCaption}
        </p>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {content.metricPayoutsLabel}
            </p>
            <p className="mt-1 font-headline text-2xl font-bold text-on-surface tabular-nums">
              {formatA01Number(telemetry.pendingPayoutsCount, content.locale)}
            </p>
          </div>
          <span className="material-symbols-outlined text-2xl text-primary/40" aria-hidden="true">
            payments
          </span>
        </div>
        <p className="border-t border-outline-variant/20 pt-3 font-body text-xs text-on-surface-variant">
          {content.metricPayoutsCaption}
        </p>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {content.metricQuiescenceLabel}
            </p>
            <p className="mt-1 font-headline text-xl font-bold text-on-surface">
              {quiescenceLabel}
            </p>
          </div>
          <span className="material-symbols-outlined text-2xl text-primary/40" aria-hidden="true">
            shield
          </span>
        </div>
        <p className="border-t border-outline-variant/20 pt-3 font-body text-xs text-on-surface-variant">
          {quiescenceCaption}
        </p>
      </div>
    </section>
  );
}

function DeskLightAuditPanel({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <section
      aria-label={content.auditSectionTitle}
      className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-lg font-bold text-on-surface">
            {content.auditSectionTitle}
          </h2>
          <p className="font-body text-xs text-on-surface-variant">
            {content.auditSectionSubtitle}
          </p>
        </div>
        <Link
          href="/admin/audit-vault"
          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span>{content.auditViewAllLabel}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {telemetry.recentAuditEvents.length === 0 ? (
        <div className="rounded-lg bg-surface-container-low p-5 text-center">
          <p className="font-headline text-sm font-semibold text-on-surface">
            {content.auditEmptyTitle}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.auditEmptyDescription}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {telemetry.recentAuditEvents.map((event) => (
            <div
              key={event.id}
              className="rounded-lg bg-surface-container-low p-4 flex items-start gap-3"
            >
              <div className="rounded-lg bg-primary-container p-2 text-on-primary-container shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  history
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-on-surface truncate">
                    {event.actionType}
                  </span>
                  <span className="font-body text-xs text-on-surface-variant shrink-0 tabular-nums">
                    {formatA01Timestamp(event.createdAtEpoch, content.locale)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-on-surface-variant truncate">
                  {content.auditColActor}: {event.actorUserId}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function A01GoldenDeskLight({
  content,
  telemetry,
  recentSignups,
  signupsLoadFailed,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);
  const qHealth = resolveA01HealthQuiescence(content, telemetry);

  return (
    <div
      className="bg-background font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A01_DESK_LIGHT"
    >
      <DeskLightSidebar content={content} />

      <div className="pl-64">
        <DeskLightTopbar content={content} telemetry={telemetry} />

        <main id="main-content" className="relative pt-16 bg-background min-h-screen p-8">
          <div className="flex flex-col w-full gap-6 pb-16">
            {/* Light Status Strip */}
            <div className="w-full rounded-xl bg-surface-container-low px-5 py-3 border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-on-surface-variant">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-2">
                  <span
                    className={quiescence.isAlert ? 'h-2 w-2 rounded-full bg-error' : 'h-2 w-2 rounded-full bg-primary'}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-on-surface">{content.metricQuiescenceLabel}:</span>
                  <span className={quiescence.isAlert ? 'font-bold text-error' : 'font-bold text-primary'}>
                    {quiescence.label}
                  </span>
                </span>
                {telemetry.operatorEmail && (
                  <span className="hidden md:inline-flex items-center gap-1.5 border-l border-outline-variant/40 pl-4">
                    <span>{content.operatorLabel}:</span>
                    <span className="text-on-surface font-semibold">{telemetry.operatorEmail}</span>
                  </span>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  terminal
                </span>
                <span>
                  {content.statusStripClusterLabel}: {telemetry.deploySha ?? content.deployShaUnavailable}
                </span>
              </div>
            </div>

            {/* Editorial Header */}
            <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex max-w-2xl flex-col gap-2">
                <span className="inline-flex w-fit items-center rounded bg-primary-container px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-on-primary-container">
                  {content.eyebrow}
                </span>
                <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                  {content.title}
                </h1>
                <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/admin/audit-vault"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container px-4 py-2.5 font-headline text-sm font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    verified_user
                  </span>
                  <span>{content.primaryCtaLabel}</span>
                </Link>
                <Link
                  href="/admin/growth-analytics"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 font-headline text-sm font-semibold text-on-primary-container shadow-sm hover:bg-primary hover:text-on-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    monitoring
                  </span>
                  <span>{content.secondaryCtaLabel}</span>
                </Link>
              </div>
            </section>

            {telemetry.dataLoadFailed && (
              <div
                role="alert"
                className="rounded-xl bg-surface-container-high border-l-4 border-error px-5 py-4 shadow-sm flex items-start gap-3"
              >
                <span className="material-symbols-outlined text-[20px] text-error shrink-0" aria-hidden="true">
                  warning
                </span>
                <div>
                  <p className="font-headline text-sm font-bold text-on-surface">
                    {content.dataWarningTitle}
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">
                    {content.dataWarningDescription}
                  </p>
                </div>
              </div>
            )}

            {/* 4-Column Metric Grid */}
            <DeskLightMetricGrid
              content={content}
              telemetry={telemetry}
              quiescenceLabel={quiescence.label}
              quiescenceCaption={quiescence.caption}
            />

            {/* Quick Actions Toolbar */}
            <nav
              aria-label={content.quickActionsTitle}
              className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-2 font-headline text-sm font-bold text-on-surface">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  bolt
                </span>
                <span>{content.quickActionsTitle}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {content.navItems.slice(0, 4).map((nav) => (
                  <Link
                    key={nav.id}
                    href={nav.href}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-surface-container px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                      {nav.icon}
                    </span>
                    <span>{nav.label}</span>
                  </Link>
                ))}
              </div>
            </nav>

            {/* 12-Column Asymmetric Split: 7-col Audit + Signups / 5-col Posture + Health */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 flex flex-col gap-6">
                <DeskLightAuditPanel content={content} telemetry={telemetry} />

                <section
                  aria-label={content.signupsHeading}
                  className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
                >
                  <div>
                    <h2 className="font-headline text-lg font-bold text-on-surface">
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
                  />
                </section>
              </div>

              <aside className="lg:col-span-5 flex flex-col gap-6">
                <section
                  aria-label={content.postureSectionTitle}
                  className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
                >
                  <h2 className="font-headline text-base font-bold text-on-surface">
                    {content.postureSectionTitle}
                  </h2>
                  <div className="flex flex-col gap-3">
                    {content.postureCards.map((card) => (
                      <div
                        key={card.id}
                        className="rounded-lg bg-surface-container-low p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">
                            {card.icon}
                          </span>
                          <div className="min-w-0">
                            <p className="font-headline text-sm font-semibold text-on-surface">
                              {card.title}
                            </p>
                            <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                              {card.description}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-primary shrink-0">
                          {card.statusLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section
                  aria-label={content.overviewSectionTitle}
                  className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
                >
                  <h2 className="font-headline text-base font-bold text-on-surface">
                    {content.overviewSectionTitle}
                  </h2>
                  <div
                    role={telemetry.dataLoadFailed ? 'alert' : undefined}
                    className="rounded-lg bg-surface-container-low p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-headline text-sm font-semibold text-on-surface">
                        {content.d1Heading}
                      </p>
                      <p className="font-body text-xs text-on-surface-variant">
                        {telemetry.dataLoadFailed ? content.d1FailedDesc : content.d1ConnectedDesc}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-semibold ${
                        telemetry.dataLoadFailed ? 'text-error' : 'text-primary'
                      }`}
                    >
                      {telemetry.dataLoadFailed ? content.d1FailedBadge : content.d1ConnectedBadge}
                    </span>
                  </div>

                  <div
                    role={!telemetry.quiescenceKnown ? 'alert' : undefined}
                    className="rounded-lg bg-surface-container-low p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-headline text-sm font-semibold text-on-surface">
                        {content.metricQuiescenceLabel}
                      </p>
                      <p className="font-body text-xs text-on-surface-variant">{qHealth.desc}</p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-semibold ${
                        qHealth.isError ? 'text-error' : 'text-primary'
                      }`}
                    >
                      {qHealth.badge}
                    </span>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
