'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA01Number,
  formatA01Timestamp,
  resolveA01QuiescenceStatus,
  type A01Content,
  type A01Telemetry,
} from './a01-contract';
import type { A01GoldenVariantProps } from './a01-golden-desk-dark';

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

function DeskLightSideColumn({ content }: { content: A01Content }) {
  return (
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

      <nav
        aria-label={content.navSectionTitle}
        className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
      >
        <h2 className="font-headline text-base font-bold text-on-surface">
          {content.navSectionTitle}
        </h2>
        <div className="flex flex-col gap-2">
          {content.navItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-between rounded-lg bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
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
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">
          {content.footerCaption}
        </p>
      </nav>
    </aside>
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
                  <span className="font-mono text-xs text-on-surface-variant shrink-0 tabular-nums">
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
  overviewSlot,
}: A01GoldenVariantProps) {
  const quiescence = resolveA01QuiescenceStatus(content, telemetry);

  return (
    <div
      className="bg-background font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A01_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-6 pb-24">
        {/* Executive Studio Ivory Top Status Strip */}
        <div className="w-full rounded-2xl bg-surface-container-low px-5 py-3 border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-on-surface-variant">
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
          <div className="flex max-w-2xl flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 shadow-sm hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
            </div>
            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
            className="rounded-2xl bg-surface-container-high border-l-4 border-error px-5 py-4 shadow-sm flex items-start gap-3"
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

        {/* 4-Card Elevated Ivory Metric Row */}
        <DeskLightMetricGrid
          content={content}
          telemetry={telemetry}
          quiescenceLabel={quiescence.label}
          quiescenceCaption={quiescence.caption}
        />

        {/* Quick Actions Toolbar (A01_DESK_LIGHT Distinct Topology) */}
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

        {/* 12-Column Asymmetric Split: 7-col Event Stream + Overview Slot / 5-col Posture & Modules */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <DeskLightAuditPanel content={content} telemetry={telemetry} />

            <section
              aria-label={content.overviewSectionTitle}
              className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
            >
              <div className="border-b border-outline-variant/20 pb-3">
                <span className="font-mono text-xs uppercase tracking-wider text-primary">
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

          <DeskLightSideColumn content={content} />
        </div>
      </div>
    </div>
  );
}
