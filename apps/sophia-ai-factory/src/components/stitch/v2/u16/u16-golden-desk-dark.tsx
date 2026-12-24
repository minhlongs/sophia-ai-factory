'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U16Content, U16Metrics } from './u16-contract';

export interface U16GoldenVariantProps {
  content: U16Content;
  title: string;
  subtitle: string;
  scriptListSlot: ReactNode;
  scriptViewerSlot: ReactNode;
  metrics: U16Metrics;
  embeddedInShell?: boolean;
}

function DeskDarkTelemetryAside({
  content,
  metrics,
}: {
  content: U16Content;
  metrics: U16Metrics;
}) {
  return (
    <div className="flex flex-col justify-between gap-6 bg-surface-container-low p-5 lg:col-span-3">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.telemetryTitle}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container p-3.5">
              <span className="block font-mono text-[11px] uppercase text-on-surface-variant">
                {content.kpiWordCountLabel}
              </span>
              <span className="mt-1 block font-headline text-xl font-bold tabular-nums text-on-surface">
                {metrics.selectedWordCount}
              </span>
            </div>
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container p-3.5">
              <span className="block font-mono text-[11px] uppercase text-on-surface-variant">
                {content.kpiSectionsLabel}
              </span>
              <span className="mt-1 block font-headline text-xl font-bold tabular-nums text-primary">
                {metrics.selectedSectionCount}/{metrics.totalSections}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant/20 bg-surface-container p-4 flex flex-col gap-2.5">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.deliverySpecsTitle}
          </span>
          <dl className="flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between border-b border-outline-variant/15 pb-2">
              <dt className="text-on-surface-variant">{content.durationLabel}</dt>
              <dd className="font-mono font-medium text-on-surface">{metrics.selectedDuration}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-outline-variant/15 pb-2">
              <dt className="text-on-surface-variant">{content.toneLabel}</dt>
              <dd className="font-medium text-on-surface">{metrics.selectedTone}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-outline-variant/15 pb-2">
              <dt className="text-on-surface-variant">{content.pacingLabel}</dt>
              <dd className="font-medium text-on-surface">{metrics.selectedPacing}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-on-surface-variant">{content.kpiLatestDateLabel}</dt>
              <dd className="font-mono tabular-nums text-on-surface">{metrics.latestScriptDate}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-outline-variant/20 bg-surface-container p-4 flex flex-col gap-2.5">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.scriptOutlineTitle}
          </span>
          <ul className="flex flex-col gap-2">
            {metrics.sectionBreakdown.map((sec) => (
              <li
                key={sec.id}
                className="flex items-center justify-between rounded-xl bg-surface-container-high/70 px-3 py-2 text-xs"
              >
                <span className="font-medium text-on-surface">{sec.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    sec.hasContent ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {sec.hasContent ? `${sec.wordCount} ${content.wordsUnit}` : content.emptySectionLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function U16DeskDarkShellSidebar({ content }: { content: U16GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/15">
      <div className="px-6 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary-container text-[20px]" aria-hidden="true">
              neurology
            </span>
          </div>
          <span className="text-lg font-semibold text-on-surface tracking-tight">
            {content.brandName}
          </span>
        </Link>
      </div>

      <div className="px-4 mb-6">
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
              dns
            </span>
            <span className="text-sm font-medium truncate">{content.workspaceLabel}</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant text-[16px]" aria-hidden="true">
            unfold_more
          </span>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1" aria-label="Workspace navigation">
        {content.deskDarkNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex items-center px-3 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-semibold transition-all'
                : 'flex items-center px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-sm">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="px-4 pt-4 border-t border-outline-variant/20">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-on-surface truncate">{content.defaultUserName}</p>
            <p className="font-mono text-[11px] text-on-surface-variant truncate uppercase">
              {content.defaultTierLabel}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function U16DeskDarkTopbar({ content }: { content: U16GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-8 border-b border-outline-variant/15">
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/youtube/strategy"
          className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            search
          </span>
          <span className="text-sm">{content.searchPlaceholder}</span>
        </Link>
      </div>
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/settings"
          aria-label={content.notificationsLabel}
          className="w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant transition-colors relative"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard/settings"
          aria-label={content.defaultUserName}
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

export function U16GoldenDeskDark({
  content,
  title,
  subtitle,
  scriptListSlot,
  scriptViewerSlot,
  metrics,
  embeddedInShell = false,
}: U16GoldenVariantProps) {
  const coveragePct =
    metrics.totalSections > 0
      ? Math.round((metrics.selectedSectionCount / metrics.totalSections) * 100)
      : 0;
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans text-on-surface antialiased w-full'
          : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U16_DESK_DARK"
    >
      {/* Fixed 256px Left Sidebar (USER_U16_DESK_DARK.html) */}
      {!embeddedInShell && <U16DeskDarkShellSidebar content={content} />}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-64'}>
        {/* Fixed 64px Topbar */}
        {!embeddedInShell && <U16DeskDarkTopbar content={content} />}

        <BodyTag className={embeddedInShell ? 'relative bg-surface' : 'relative pt-16 bg-surface min-h-screen'}>
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-7xl flex-col gap-6'
                : 'mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24'
            }
          >
            {/* Cinema Dark Top Studio Bar */}
            <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard/youtube"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToYoutubeLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs font-medium tracking-wider text-secondary uppercase border border-outline-variant/20">
                  {content.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  {content.statusLabel}
                </span>
              </div>
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href="/dashboard/youtube/strategy"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-high border border-outline-variant/20 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  campaign
                </span>
                {content.linkStrategyLabel}
              </Link>
              <Link
                href="/dashboard/youtube/calendar"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary/90 transition-colors"
              >
                <span>{content.primaryActionLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* 3-Column 12-Grid Studio Workspace (U16_DESK_DARK Topology) */}
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-low lg:grid-cols-12">
          {/* Left Rail: Script Library + Quick Links + Coverage */}
          <div className="flex flex-col justify-between gap-6 bg-surface-container-low p-5 lg:col-span-3">
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between px-1">
                  <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                    {content.scriptLibraryTitle}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-primary">
                    {metrics.totalScripts}
                  </span>
                </div>
                {scriptListSlot}
              </div>

              <div className="border-t border-outline-variant/20 pt-5">
                <span className="mb-3 block px-1 font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                  {content.quickLinksTitle}
                </span>
                <nav className="flex flex-col gap-1.5" aria-label={content.quickLinksTitle}>
                  <Link
                    href="/dashboard/youtube/strategy"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      campaign
                    </span>
                    <span>{content.linkStrategyLabel}</span>
                  </Link>
                  <Link
                    href="/dashboard/youtube/calendar"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      calendar_month
                    </span>
                    <span>{content.linkCalendarLabel}</span>
                  </Link>
                  <Link
                    href="/dashboard/youtube/analytics"
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      analytics
                    </span>
                    <span>{content.linkAnalyticsLabel}</span>
                  </Link>
                </nav>
              </div>
            </div>

            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-primary">{content.coverageLabel}</span>
                <span className="font-mono tabular-nums text-on-surface-variant">
                  {metrics.selectedSectionCount} / {metrics.totalSections}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${coveragePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Center Pane: Active Script Workspace */}
          <section className="flex flex-col border-y border-outline-variant/20 bg-surface lg:col-span-6 lg:border-x lg:border-y-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/20 bg-surface-container-low/60 px-6 py-5">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-medium text-primary">
                    {content.activeScriptLabel}
                  </span>
                  {metrics.hasSelectedScript ? (
                    <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                      {content.updatedLabel}: {metrics.selectedCreatedAt}
                    </span>
                  ) : null}
                </div>
                <h2 className="font-headline text-lg font-semibold text-on-surface truncate">
                  {metrics.hasSelectedScript ? metrics.selectedTitle : title}
                </h2>
              </div>
              {metrics.hasSelectedScript ? (
                <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs font-medium text-secondary border border-outline-variant/20">
                  {metrics.selectedStatus}
                </span>
              ) : null}
            </div>

            <div className="flex-1 p-6">{scriptViewerSlot}</div>
          </section>

          <DeskDarkTelemetryAside content={content} metrics={metrics} />
        </div>
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
