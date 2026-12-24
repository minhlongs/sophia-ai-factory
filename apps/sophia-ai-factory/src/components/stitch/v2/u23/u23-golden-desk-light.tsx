'use client';

import { ArrowLeft, CalendarClock, Plus } from 'lucide-react';
import { Link } from '@/navigation';
import type { U23KpiCard } from './u23-contract';
import type { U23GoldenVariantProps } from './u23-golden-desk-dark';

const LIGHT_KPI_ICON_TONE: Record<U23KpiCard['accent'], string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
};

const LIGHT_KPI_BAR_TONE: Record<U23KpiCard['accent'], string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  error: 'bg-error',
};

const LIGHT_KPI_DELTA_TONE: Record<U23KpiCard['accent'], string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
};

function U23DeskLightKpiGrid({
  eyebrow,
  kpis,
}: {
  eyebrow: string;
  kpis: readonly U23KpiCard[];
}) {
  return (
    <section
      aria-label={eyebrow}
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
    >
      {kpis.map((kpi) => (
        <article
          key={kpi.id}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {kpi.label}
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full ${LIGHT_KPI_ICON_TONE[kpi.accent]}`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {kpi.icon}
              </span>
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {kpi.value}
            </span>
            <span
              className={`text-xs font-semibold tabular-nums ${LIGHT_KPI_DELTA_TONE[kpi.accent]}`}
            >
              {kpi.delta}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className={`h-full rounded-full transition-all ${LIGHT_KPI_BAR_TONE[kpi.accent]}`}
                style={{ width: `${kpi.progressPercent}%` }}
              />
            </div>
            <span className="text-xs text-on-surface-variant">{kpi.footnote}</span>
          </div>
        </article>
      ))}
    </section>
  );
}

function U23DeskLightSidebar({ content }: { content: U23GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed top-0 left-0 bottom-0 w-64 bg-surface-container-lowest border-r border-surface-variant z-50 flex flex-col justify-between py-6 px-4">
      <div className="flex flex-col gap-6">
        <Link href="/dashboard" className="flex items-center gap-3 px-2">
          <span className="material-symbols-outlined text-primary text-2xl" aria-hidden="true">
            hub
          </span>
          <span className="text-base font-bold text-on-surface">
            {content.studioNavigatorTitle}
          </span>
        </Link>

        <nav className="flex flex-col gap-1" aria-label="Workspace navigation">
          {content.deskLightNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'text-sm bg-primary-container text-on-primary-container font-bold rounded-lg px-3 py-2.5 flex items-center gap-3 transition-colors'
                  : 'text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors px-3 py-2.5 rounded-lg flex items-center gap-3'
              }
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="px-2 text-xs text-on-surface-variant">
        <span>{content.brandName}</span>
      </div>
    </aside>
  );
}

function U23DeskLightTopbar({ content }: { content: U23GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 right-0 left-64 z-40 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
      <div className="h-16 px-6 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="text-lg font-bold text-primary tracking-tight">
            {content.executiveStudioTitle}
          </span>
          <nav className="hidden md:flex items-center gap-4" aria-label="Publishing shortcuts">
            <Link
              href="/dashboard/publish/schedule"
              className="text-sm text-on-surface-variant hover:text-on-surface transition-colors"
            >
              {content.scheduleLinkLabel}
            </Link>
            <Link
              href="/dashboard/publish/queue"
              aria-current="page"
              className="text-sm font-medium text-primary"
            >
              {content.breadcrumbCurrent}
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-surface-container-high rounded-full p-1 font-mono text-xs uppercase">
            <span
              className={
                content.locale === 'en'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              EN
            </span>
            <span
              className={
                content.locale === 'vi'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              VI
            </span>
          </div>
          <Link
            href="/dashboard/settings"
            className="bg-primary text-on-primary px-4 py-2 rounded-full font-mono text-xs font-medium hover:bg-primary/90 transition-all"
          >
            {content.accountLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U23GoldenDeskLight({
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
      data-stitch-variant="U23_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar (USER_U23_DESK_LIGHT.html — w-64, 6 nav items) */}
      {!embeddedInShell && <U23DeskLightSidebar content={content} />}

      {/* Fixed 64px Topbar (left-64) */}
      {!embeddedInShell && <U23DeskLightTopbar content={content} />}

      <BodyTag
        className={
          embeddedInShell ? 'w-full bg-surface' : 'w-full pl-64 pt-16 bg-surface min-h-screen'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-[1600px] flex-col gap-7'
              : 'mx-auto flex w-full max-w-[1600px] flex-col gap-7 px-6 py-7 lg:px-8'
          }
        >
        {/* Executive Studio Ivory Header */}
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs text-on-surface-variant">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {content.breadcrumbParent}
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-primary">
                {content.breadcrumbCurrent}
              </span>
            </div>
            <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface lg:text-3xl">
              {content.title}
            </h1>
            <p className="max-w-2xl text-sm text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-full bg-surface-container-high px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono text-on-surface-variant tabular-nums">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  schedule
                </span>
                {content.syncedTimeLabel}
              </span>
              <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 font-medium text-on-surface tabular-nums">
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  hub
                </span>
                {content.channelCapacityLabel}
              </span>
            </div>

            <Link
              href="/dashboard/publish/schedule"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
            >
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{content.scheduleLinkLabel}</span>
            </Link>

            <Link
              href="/video-studio"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary shadow-sm hover:opacity-95 transition-opacity"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{content.createVideoLinkLabel}</span>
            </Link>
          </div>
        </header>

        {/* Tonal Safety Gate Banner */}
        <section
          aria-label={content.gateTitle}
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-outline-variant/30 bg-tertiary-container/35 p-5 shadow-sm md:flex-row md:items-center"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {content.gateState === 'attention_needed'
                  ? 'warning'
                  : content.gateState === 'approval_required'
                    ? 'shield'
                    : 'verified'}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.gateTitle}
                </h2>
                <span className="rounded-full bg-surface-container-lowest px-3 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  {content.gateBadge}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant">
                {content.gateDescription}
              </p>
            </div>
          </div>

          <a
            href="#live-publish-queue"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-semibold text-on-surface shadow-sm hover:bg-surface-container transition-colors"
          >
            {content.gateActionLabel}
          </a>
        </section>

        {/* 4-Column Light KPI Cards with Progress Bars */}
        <U23DeskLightKpiGrid eyebrow={content.eyebrow} kpis={content.kpis} />

        {/* Conditional Failed Jobs Alert Card */}
        {content.failedCount > 0 && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-error-container p-5 text-on-error-container shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-error text-on-error">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  wifi_off
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-headline text-base font-semibold">
                  {content.failedAlertTitle}
                </span>
                <p className="text-xs opacity-90">{content.failedAlertDescription}</p>
              </div>
            </div>
            <a
              href="#live-publish-queue"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-lowest px-5 py-2 text-xs font-semibold text-error shadow-sm hover:opacity-90 transition-opacity"
            >
              {content.failedAlertActionLabel}
            </a>
          </div>
        )}

        {/* Active Distribution Queue Container */}
        <section
          id="live-publish-queue"
          className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-lowest shadow-sm"
        >
          <div className="flex flex-col items-start justify-between gap-3 border-b border-outline-variant/20 px-6 py-5 md:flex-row md:items-center">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.queueSectionTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.queueSectionSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-surface-container px-3.5 py-1.5 font-mono text-xs font-medium text-on-surface tabular-nums">
              {content.queueCountBadge}
            </span>
          </div>

          <div className="p-2 sm:p-4">{queueSlot}</div>
        </section>
        </div>
      </BodyTag>
    </div>
  );
}
