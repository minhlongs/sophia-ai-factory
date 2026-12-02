'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
  type A01Content,
  type A01RecentSignup,
  type A01Telemetry,
} from './a01-contract';
import { A01HealthSignupsBand } from './a01-health-signups';

export interface A01GoldenVariantProps {
  content: A01Content;
  telemetry: A01Telemetry;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
  overviewSlot?: ReactNode;
}

const SIDEBAR_NAV_IDS = [
  'growth-analytics',
  'audit-vault',
  'affiliate-payouts',
  'white-label',
  'monitoring',
] as const;

function DeskDarkSidebar({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  const sidebarItems = SIDEBAR_NAV_IDS.map((id) =>
    content.navItems.find((item) => item.id === id),
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <aside
      aria-label={content.navSectionTitle}
      className="fixed left-0 top-0 h-full w-72 bg-surface-container-low z-50 flex flex-col pt-10 pb-10 border-r border-outline-variant/15"
    >
      <div className="px-6 mb-10 flex items-center gap-2.5">
        <div
          className="w-3 h-3 rounded-full bg-primary animate-pulse shadow-[0_0_12px_rgba(192,193,255,0.4)]"
          aria-hidden="true"
        />
        <span className="font-headline text-lg font-semibold text-on-surface tracking-tight">
          Sophia AI Factory
        </span>
      </div>

      <nav className="flex-1 px-4 space-y-1 flex flex-col">
        <Link
          href="/admin"
          aria-current="page"
          className="flex min-h-[44px] items-center px-4 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-semibold text-sm transition-all"
        >
          <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
            grid_view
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

      <div className="px-6 pt-4 space-y-3">
        <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/30 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant truncate">
            {telemetry.deploySha ? `SHA: ${telemetry.deploySha}` : content.deployShaUnavailable}
          </span>
          <span
            className={
              telemetry.dataLoadFailed
                ? 'w-2 h-2 rounded-full bg-error shrink-0'
                : 'w-2 h-2 rounded-full bg-tertiary shrink-0'
            }
            aria-hidden="true"
          />
        </div>
        <Link
          href="/dashboard"
          className="flex min-h-[44px] items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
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

function DeskDarkTopbar({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <header className="fixed top-0 left-72 right-0 h-20 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-10 border-b border-outline-variant/15">
      <div className="flex items-center gap-4 min-w-0">
        <span className="font-mono text-xs font-medium tracking-wider uppercase text-outline truncate">
          {content.topbarBreadcrumb}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <Link
          href="/admin/audit-vault"
          aria-label={content.primaryCtaLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            search
          </span>
        </Link>
        <Link
          href="/dashboard/admin/monitoring"
          aria-label={content.quiescenceBannerActionLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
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

function DeskDarkTelemetryGrid({
  content,
  telemetry,
  quiescenceLabel,
  quiescenceCaption,
  isAlert,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
  quiescenceLabel: string;
  quiescenceCaption: string;
  isAlert: boolean;
}) {
  return (
    <section
      aria-label={content.eyebrow}
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
    >
      <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-outline">
            {content.metricUsersLabel}
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-tertiary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.totalUsersCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricUsersCaption}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-outline">
            {content.metricSubscriptionsLabel}
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricSubscriptionsCaption}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-outline">
            {content.metricPayoutsLabel}
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-secondary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.pendingPayoutsCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricPayoutsCaption}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-outline">
            {content.metricQuiescenceLabel}
          </span>
          <span
            className={isAlert ? 'w-2.5 h-2.5 rounded-full bg-error' : 'w-2.5 h-2.5 rounded-full bg-tertiary'}
            aria-hidden="true"
          />
        </div>
        <div>
          <p className="font-headline text-xl font-bold text-on-surface">{quiescenceLabel}</p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">{quiescenceCaption}</p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkAuditTable({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <section
      aria-label={content.auditSectionTitle}
      className="rounded-2xl bg-surface-container p-10 border border-outline-variant/15 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-semibold text-on-surface">
            {content.auditSectionTitle}
          </h2>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.auditSectionSubtitle}
          </p>
        </div>
        <Link
          href="/admin/audit-vault"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-high px-4 py-2 font-headline text-xs font-semibold text-on-surface hover:bg-surface-bright transition-colors"
        >
          <span>{content.auditViewAllLabel}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {telemetry.recentAuditEvents.length === 0 ? (
        <div className="rounded-xl bg-surface-container-low p-6 border border-outline-variant/15 text-center">
          <p className="font-headline text-sm font-semibold text-on-surface">
            {content.auditEmptyTitle}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.auditEmptyDescription}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/20 font-mono text-[11px] uppercase tracking-wider text-outline">
                <th scope="col" className="py-3.5 px-4">
                  {content.auditColAction}
                </th>
                <th scope="col" className="py-3.5 px-4">
                  {content.auditColActor}
                </th>
                <th scope="col" className="py-3.5 px-4">
                  {content.auditColTime}
                </th>
                <th scope="col" className="py-3.5 px-4 text-right">
                  {content.inspectLabel}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10 font-body text-sm text-on-surface">
              {telemetry.recentAuditEvents.map((event) => (
                <tr key={event.id} className="hover:bg-surface-container-high/50 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-secondary">
                    {event.actionType}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-on-surface-variant">
                    {event.actorUserId}
                  </td>
                  <td className="py-3.5 px-4 font-body text-xs text-on-surface-variant tabular-nums">
                    {formatA01Timestamp(event.createdAtEpoch, content.locale)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Link
                      href="/admin/audit-vault"
                      className="inline-flex min-h-[36px] items-center rounded-lg bg-surface-container-high px-3 py-1.5 font-mono text-xs text-on-surface hover:bg-surface-bright transition-colors"
                    >
                      {content.inspectLabel}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function A01GoldenDeskDark({
  content,
  telemetry,
  recentSignups,
  signupsLoadFailed,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A01_DESK_DARK"
    >
      <DeskDarkSidebar content={content} telemetry={telemetry} />

      <div className="pl-72">
        <DeskDarkTopbar content={content} telemetry={telemetry} />

        <main id="main-content" className="relative pt-20 bg-surface min-h-screen">
          <div className="flex flex-col w-full p-10 space-y-10">
            {/* Band 1: Founder Command Banner */}
            <section className="relative overflow-hidden rounded-2xl bg-surface-container p-10 border border-outline-variant/15">
              <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
                      {content.eyebrow}
                    </span>
                    <span
                      className={
                        quiescence.isAlert
                          ? 'inline-flex items-center gap-1.5 rounded-full bg-error-container px-3 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                          : 'inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-outline'
                      }
                    >
                      <span
                        className={quiescence.isAlert ? 'h-2 w-2 rounded-full bg-error' : 'h-2 w-2 rounded-full bg-tertiary'}
                        aria-hidden="true"
                      />
                      <span>{quiescence.label}</span>
                    </span>
                  </div>
                  <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                    {content.title}
                  </h1>
                  <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href="/admin/audit-vault"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-headline text-sm font-semibold text-on-primary hover:bg-primary-container transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      shield_lock
                    </span>
                    <span>{content.primaryCtaLabel}</span>
                  </Link>
                  <Link
                    href="/admin/growth-analytics"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-high px-5 py-2.5 font-headline text-sm font-semibold text-on-surface hover:bg-surface-bright transition-all"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      monitoring
                    </span>
                    <span>{content.secondaryCtaLabel}</span>
                  </Link>
                </div>
              </div>
            </section>

            {telemetry.dataLoadFailed && (
              <div
                role="alert"
                className="rounded-2xl bg-surface-container border border-error/40 p-4 flex items-start gap-3"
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

            {/* Band 2: 4-Column Core D1 Telemetry Grid */}
            <DeskDarkTelemetryGrid
              content={content}
              telemetry={telemetry}
              quiescenceLabel={quiescence.label}
              quiescenceCaption={quiescence.caption}
              isAlert={quiescence.isAlert}
            />

            {/* Band 3: 3-Column Security & Financial Gateways Row */}
            <section
              aria-label={content.postureSectionTitle}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              {content.postureCards.map((card, index) => (
                <div
                  key={card.id}
                  className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-outline">
                      {card.eyebrow}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        card.accent === 'tertiary' ? 'text-tertiary' : 'text-primary'
                      }`}
                      aria-hidden="true"
                    >
                      {card.icon}
                    </span>
                  </div>
                  <div>
                    <h2 className="font-headline text-lg font-semibold text-on-surface">
                      {card.title}
                    </h2>
                    <p className="mt-1 font-body text-xs text-on-surface-variant">
                      {card.description}
                    </p>
                  </div>
                  {index === 0 ? (
                    <div className="flex items-center gap-3 pt-2">
                      <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                        <div className="w-full h-full bg-primary rounded-full" />
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        {card.statusLabel}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between border-t border-outline-variant/15 pt-3">
                      <span className="font-mono text-[11px] uppercase text-outline">
                        {card.eyebrow}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          card.accent === 'tertiary' ? 'text-tertiary' : 'text-primary'
                        }`}
                      >
                        {card.statusLabel}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </section>

            {/* Band 4: Full-width Recent Admin Audit Log Table */}
            <DeskDarkAuditTable content={content} telemetry={telemetry} />

            {/* Band 5: Full-width 3-Column Operational Health & Signups Row */}
            <A01HealthSignupsBand
              content={content}
              telemetry={telemetry}
              recentSignups={recentSignups}
              signupsLoadFailed={signupsLoadFailed}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
