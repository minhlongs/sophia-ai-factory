'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, CalendarClock, Plus } from 'lucide-react';
import { Link } from '@/navigation';
import type { U23Content, U23KpiCard } from './u23-contract';

export interface U23GoldenVariantProps {
  content: U23Content;
  queueSlot: ReactNode;
  embeddedInShell?: boolean;
}

const KPI_ICON_TONE: Record<U23KpiCard['accent'], string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-surface-container-low text-secondary',
  tertiary: 'bg-surface-container-low text-tertiary',
  error: 'bg-error-container/60 text-error',
};

const KPI_DELTA_TONE: Record<U23KpiCard['accent'], string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
};

function U23DeskDarkSidebar({ content }: { content: U23Content }) {
  return (
    <aside className="fixed left-0 top-0 h-full w-72 bg-surface-container-lowest z-50 flex flex-col justify-between p-4 border-r border-outline-variant/15">
      <div className="flex flex-col gap-4">
        <Link href="/dashboard" className="flex items-center gap-2 px-1 py-1">
          <div className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              deployed_code
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-base tracking-tight text-on-surface font-bold leading-none">
              {content.brandName}
            </span>
            <span className="font-mono text-[11px] text-secondary uppercase tracking-wider mt-1">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <div className="bg-surface-container-low rounded-2xl p-3 flex flex-col gap-1">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="font-mono text-[11px] uppercase tracking-wider">
              {content.workspaceLabel}
            </span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              expand_more
            </span>
          </div>
          <div className="font-mono text-xs text-on-surface truncate flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
            <span className="truncate">{content.channelCapacityLabel}</span>
          </div>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Workspace navigation">
          {content.deskDarkNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'flex items-center justify-between px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-medium transition-colors'
                  : 'flex items-center justify-between px-4 py-2 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors'
              }
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-sm truncate">{item.label}</span>
              </div>
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-2 pt-4">
        <div className="p-3 rounded-2xl bg-surface-container-low flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">
              verified_user
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-[11px] text-on-surface font-medium truncate">
                {content.gateBadge}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant truncate tabular-nums">
                {content.syncedTimeLabel}
              </span>
            </div>
          </div>
          <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
            lock
          </span>
        </div>
      </div>
    </aside>
  );
}

function U23DeskDarkTopbar({ content }: { content: U23Content }) {
  return (
    <header className="fixed top-0 left-72 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-6 border-b border-outline-variant/15">
      <div className="flex items-center gap-2 font-mono text-xs text-on-surface-variant">
        <span>{content.breadcrumbParent}</span>
        <span aria-hidden="true">/</span>
        <span className="text-primary font-semibold">{content.breadcrumbCurrent}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 bg-surface-container-low px-3.5 py-1.5 rounded-full font-mono text-xs text-secondary tabular-nums">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            toll
          </span>
          <span className="font-bold tracking-wide">{content.queueCountBadge}</span>
        </div>
        <Link
          href="/dashboard/settings"
          aria-label={content.helpLabel}
          className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            help_outline
          </span>
        </Link>
        <Link
          href="/dashboard/settings"
          aria-label={content.notificationsLabel}
          className="relative w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/settings"
          aria-label={content.accountLabel}
          className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
            person
          </span>
        </Link>
      </div>
    </header>
  );
}

function U23DeskDarkKpiGrid({
  eyebrow,
  kpis,
}: {
  eyebrow: string;
  kpis: readonly U23KpiCard[];
}) {
  return (
    <section aria-label={eyebrow} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {kpis.map((kpi) => (
        <article
          key={kpi.id}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/15 bg-surface-container-lowest p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {kpi.label}
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full ${KPI_ICON_TONE[kpi.accent]}`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {kpi.icon}
              </span>
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-headline text-3xl font-bold tracking-tight tabular-nums text-on-surface">
              {kpi.value}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className={`font-semibold tabular-nums ${KPI_DELTA_TONE[kpi.accent]}`}>
                {kpi.delta}
              </span>
              <span className="text-on-surface-variant">{kpi.footnote}</span>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}

export function U23GoldenDeskDark({
  content,
  queueSlot,
  embeddedInShell = false,
}: U23GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans text-on-surface antialiased w-full'
          : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U23_DESK_DARK"
    >
      {/* Fixed 288px Left Sidebar (USER_U23_DESK_DARK.html — w-72) */}
      {!embeddedInShell && <U23DeskDarkSidebar content={content} />}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-72'}>
        {/* Fixed 64px Topbar (left-72) */}
        {!embeddedInShell && <U23DeskDarkTopbar content={content} />}

        <BodyTag
          className={
            embeddedInShell
              ? 'relative bg-surface w-full'
              : 'relative pt-16 bg-surface min-h-screen w-full'
          }
        >
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-[1600px] flex-col gap-6'
                : 'mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-6 py-6 lg:px-8'
            }
          >
        {/* Header Bar */}
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-3.5 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
                {content.eyebrow}
              </span>
            </div>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface lg:text-3xl">
              {content.title}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/publish/schedule"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
            >
              <CalendarClock className="h-4 w-4 text-secondary" aria-hidden="true" />
              <span>{content.scheduleLinkLabel}</span>
            </Link>
            <Link
              href="/video-studio"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container hover:opacity-95 transition-opacity"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{content.createVideoLinkLabel}</span>
            </Link>
          </div>
        </header>

        {/* Publishing Safety / Quiescence Gate Banner */}
        <section
          aria-label={content.gateTitle}
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-5 md:flex-row md:items-center"
        >
          <div className="flex items-start gap-4 md:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-secondary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {content.gateState === 'attention_needed'
                  ? 'warning'
                  : content.gateState === 'approval_required'
                    ? 'shield_locked'
                    : 'verified_user'}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.gateTitle}
                </h2>
                <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-on-secondary-container">
                  {content.gateBadge}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {content.gateDescription}
              </p>
            </div>
          </div>

          <a
            href="#live-publish-queue"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            {content.gateActionLabel}
          </a>
        </section>

        {/* 4-Column Telemetry KPI Grid */}
        <U23DeskDarkKpiGrid eyebrow={content.eyebrow} kpis={content.kpis} />

        {/* Conditional Failed Jobs Inline Alert */}
        {content.failedCount > 0 && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-error/30 bg-surface-container-low p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  sync_problem
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-semibold text-on-surface">
                  {content.failedAlertTitle}
                </span>
                <span className="text-xs text-on-surface-variant">
                  {content.failedAlertDescription}
                </span>
              </div>
            </div>
            <a
              href="#live-publish-queue"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container hover:opacity-90 transition-opacity"
            >
              {content.failedAlertActionLabel}
            </a>
          </div>
        )}

        {/* Active Distribution Queue Slot */}
        <section
          id="live-publish-queue"
          className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest"
        >
          <div className="flex flex-col items-start justify-between gap-3 border-b border-outline-variant/15 bg-surface-container-low px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-3">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.queueSectionTitle}
                </h2>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-on-surface-variant tabular-nums">
                  {content.queueCountBadge}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">
                {content.queueSectionSubtitle}
              </p>
            </div>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
              {content.syncedTimeLabel}
            </span>
          </div>

          <div className="p-2 sm:p-4">{queueSlot}</div>
        </section>
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
