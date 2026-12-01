'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
  type A01Content,
  type A01Telemetry,
} from './a01-contract';

export interface A01GoldenVariantProps {
  content: A01Content;
  telemetry: A01Telemetry;
  overviewSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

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
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricUsersLabel}
          </span>
          <span className="h-2.5 w-2.5 rounded-full bg-tertiary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.totalUsersCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricUsersCaption}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricSubscriptionsLabel}
          </span>
          <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.activeSubscriptionsCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricSubscriptionsCaption}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricPayoutsLabel}
          </span>
          <span className="h-2.5 w-2.5 rounded-full bg-secondary" aria-hidden="true" />
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA01Number(telemetry.pendingPayoutsCount, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {content.metricPayoutsCaption}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricQuiescenceLabel}
          </span>
          <span
            className={isAlert ? 'h-2.5 w-2.5 rounded-full bg-error' : 'h-2.5 w-2.5 rounded-full bg-tertiary'}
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

function DeskDarkAuditPanel({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <section
      aria-label={content.auditSectionTitle}
      className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/15 pb-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-secondary">
            {content.auditSectionEyebrow}
          </span>
          <h2 className="mt-1 font-headline text-lg font-bold text-on-surface">
            {content.auditSectionTitle}
          </h2>
          <p className="font-body text-xs text-on-surface-variant">{content.auditSectionSubtitle}</p>
        </div>
        <Link
          href="/admin/audit-vault"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-xs font-semibold text-secondary hover:bg-surface-container-high transition-colors"
        >
          <span>{content.auditViewAllLabel}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {telemetry.recentAuditEvents.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/15 text-center">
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
              <tr className="border-b border-outline-variant/20 font-mono text-xs uppercase text-on-surface-variant">
                <th scope="col" className="py-3 pr-4">
                  {content.auditColAction}
                </th>
                <th scope="col" className="py-3 px-4">
                  {content.auditColActor}
                </th>
                <th scope="col" className="py-3 pl-4 text-right">
                  {content.auditColTime}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10 font-body text-sm text-on-surface">
              {telemetry.recentAuditEvents.map((event) => (
                <tr key={event.id} className="hover:bg-surface-container-low transition-colors">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-secondary">
                    {event.actionType}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-on-surface-variant">
                    {event.actorUserId}
                  </td>
                  <td className="py-3 pl-4 text-right font-mono text-xs text-on-surface-variant tabular-nums">
                    {formatA01Timestamp(event.createdAtEpoch, content.locale)}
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

function DeskDarkNavRail({
  content,
  telemetry,
}: {
  content: A01Content;
  telemetry: A01Telemetry;
}) {
  return (
    <aside aria-label={content.navSectionTitle} className="flex flex-col gap-6">
      <nav
        aria-label={content.navSectionTitle}
        className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20 flex flex-col gap-3"
      >
        <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
          {content.navSectionTitle}
        </h2>
        <div className="flex flex-col gap-2">
          {content.navItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-4 py-3 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="material-symbols-outlined text-[18px] text-secondary shrink-0" aria-hidden="true">
                  {nav.icon}
                </span>
                <span className="truncate">{nav.label}</span>
              </span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-2 border-t border-outline-variant/15 pt-3 flex flex-col gap-1 font-mono text-[11px] text-on-surface-variant">
          <span>
            {content.deployShaLabel}: {telemetry.deploySha ?? content.deployShaUnavailable}
          </span>
          {telemetry.operatorEmail && (
            <span className="truncate">
              {content.operatorLabel}: {telemetry.operatorEmail}
            </span>
          )}
          <span>{content.footerCaption}</span>
        </div>
      </nav>
    </aside>
  );
}

export function A01GoldenDeskDark({
  content,
  telemetry,
  overviewSlot,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A01_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
        {/* Cinema Dark Room Command Hero */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
                <span
                  className={
                    quiescence.isAlert
                      ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3 py-1 border border-error/30 font-mono text-xs font-semibold text-on-error-container'
                      : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3 py-1 border border-outline-variant/25 font-mono text-xs text-tertiary'
                  }
                >
                  <span
                    className={quiescence.isAlert ? 'h-2 w-2 rounded-full bg-error' : 'h-2 w-2 rounded-full bg-tertiary'}
                    aria-hidden="true"
                  />
                  <span>{quiescence.label}</span>
                </span>
              </div>
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/admin/audit-vault"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 font-headline text-sm font-semibold text-on-primary-container hover:brightness-110 transition-all"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  shield_lock
                </span>
                <span>{content.primaryCtaLabel}</span>
              </Link>
              <Link
                href="/admin/growth-analytics"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 font-headline text-sm font-semibold text-on-surface hover:bg-surface-bright transition-colors"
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
            className="rounded-2xl bg-surface-container-low border border-error/35 p-4 flex items-start gap-3"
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

        {/* 4-Card Live Telemetry Grid */}
        <DeskDarkTelemetryGrid
          content={content}
          telemetry={telemetry}
          quiescenceLabel={quiescence.label}
          quiescenceCaption={quiescence.caption}
          isAlert={quiescence.isAlert}
        />

        {/* 3-Column Platform Posture Row */}
        <section aria-label={content.postureSectionTitle} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {content.postureCards.map((card) => (
            <div
              key={card.id}
              className="rounded-[28px] bg-surface-container-lowest p-5 border border-outline-variant/20 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                  {card.eyebrow}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENT_CLASSES[card.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {card.icon}
                  </span>
                </div>
              </div>
              <div>
                <h2 className="font-headline text-base font-bold text-on-surface">{card.title}</h2>
                <p className="mt-1 font-body text-xs text-on-surface-variant">{card.description}</p>
              </div>
              <div className="flex items-center justify-between border-t border-outline-variant/15 pt-3">
                <span className="font-mono text-xs text-on-surface-variant">{content.deployShaLabel}</span>
                <span className="font-mono text-xs font-semibold text-secondary">{card.statusLabel}</span>
              </div>
            </div>
          ))}
        </section>

        {/* 2/3 Primary Overview & Audit Stream + 1/3 Admin Navigation Rail */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 flex flex-col gap-6">
            <DeskDarkAuditPanel content={content} telemetry={telemetry} />

            <section
              aria-label={content.overviewSectionTitle}
              className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20 flex flex-col gap-4"
            >
              <div className="border-b border-outline-variant/15 pb-4">
                <span className="font-mono text-xs uppercase tracking-wider text-secondary">
                  {content.overviewSectionEyebrow}
                </span>
                <h2 className="mt-1 font-headline text-lg font-bold text-on-surface">
                  {content.overviewSectionTitle}
                </h2>
                <p className="font-body text-xs text-on-surface-variant">
                  {content.overviewSectionSubtitle}
                </p>
              </div>
              <div>{overviewSlot}</div>
            </section>
          </div>

          <DeskDarkNavRail content={content} telemetry={telemetry} />
        </div>
      </div>
    </div>
  );
}
