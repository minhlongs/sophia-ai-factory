'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U16Content, U16Metrics } from './u16-contract';
import type { U16GoldenVariantProps } from './u16-golden-desk-dark';

function DeskLightTelemetryAside({
  content,
  metrics,
  coveragePct,
}: {
  content: U16Content;
  metrics: U16Metrics;
  coveragePct: number;
}) {
  return (
    <div className="flex flex-col gap-5 lg:col-span-3">
      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.telemetryTitle}
          </h2>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            monitoring
          </span>
        </div>

        <div className="rounded-2xl bg-surface-container-low p-3.5 flex items-center justify-between">
          <span className="text-xs text-on-surface-variant">{content.coverageLabel}</span>
          <span className="font-mono text-sm font-bold tabular-nums text-primary">
            {metrics.selectedSectionCount}/{metrics.totalSections}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${coveragePct}%` }}
          />
        </div>

        <dl className="flex flex-col gap-2 text-xs pt-1">
          <div className="flex items-center justify-between">
            <dt className="text-on-surface-variant">{content.kpiTotalScriptsLabel}</dt>
            <dd className="font-mono font-semibold tabular-nums text-on-surface">
              {metrics.totalScripts}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-on-surface-variant">{content.statusFieldLabel}</dt>
            <dd className="font-mono font-medium text-primary">{metrics.selectedStatus}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-on-surface-variant">{content.updatedLabel}</dt>
            <dd className="font-mono tabular-nums text-on-surface">{metrics.selectedCreatedAt}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
        <h2 className="font-headline text-sm font-semibold text-on-surface">
          {content.quickLinksTitle}
        </h2>
        <nav className="flex flex-col gap-2" aria-label={content.quickLinksTitle}>
          <Link
            href="/dashboard/youtube/strategy"
            className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
          >
            <span>{content.linkStrategyLabel}</span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard/youtube/calendar"
            className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
          >
            <span>{content.linkCalendarLabel}</span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard/youtube/analytics"
            className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
          >
            <span>{content.linkAnalyticsLabel}</span>
            <ArrowRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </div>
  );
}

function U16DeskLightShellSidebar({ content }: { content: U16GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/20">
      <div className="px-8 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="text-lg font-medium text-primary tracking-tight">
          {content.brandName}
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-1" aria-label="Workspace navigation">
        {content.deskLightNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex items-center px-4 py-3 rounded-xl bg-primary-container text-on-primary-container font-bold transition-all'
                : 'flex items-center px-4 py-3 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-sm">{item.label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}

function U16DeskLightTopbar({
  content,
  totalScripts,
}: {
  content: U16GoldenVariantProps['content'];
  totalScripts: number;
}) {
  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-8 border-b border-outline-variant/15">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 bg-surface-container px-3 py-1.5 rounded-lg text-sm text-on-surface">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            corporate_fare
          </span>
          <span>{content.workspaceLabel}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            expand_more
          </span>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-lg font-mono text-xs font-medium text-primary tabular-nums">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            bolt
          </span>
          <span>
            {totalScripts} {content.scriptsUnit}
          </span>
        </div>
        <Link
          href="/dashboard/settings"
          aria-label={content.notificationsLabel}
          className="relative p-2 rounded-full hover:bg-surface-container transition-colors"
        >
          <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
            notifications
          </span>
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

export function U16GoldenDeskLight({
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
          ? 'bg-background font-sans text-on-surface antialiased w-full'
          : 'bg-background font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U16_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar (USER_U16_DESK_LIGHT.html — 8 nav items, no footer user card) */}
      {!embeddedInShell && <U16DeskLightShellSidebar content={content} />}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-64'}>
        {/* Fixed 64px Topbar */}
        {!embeddedInShell && <U16DeskLightTopbar content={content} totalScripts={metrics.totalScripts} />}

        <BodyTag
          className={
            embeddedInShell ? 'relative bg-background' : 'relative pt-16 bg-background min-h-screen p-8'
          }
        >
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-7xl flex-col gap-6'
                : 'mx-auto flex w-full max-w-7xl flex-col gap-6 pb-20'
            }
          >
        {/* 3-Column Executive Studio Ivory Card-Stack Layout (U16_DESK_LIGHT Topology) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Active Draft Summary + Script Library + Structure Outline */}
          <div className="flex flex-col gap-5 lg:col-span-3">
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-primary-container px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-wider text-on-primary-container">
                  {content.activeScriptLabel}
                </span>
                <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                  {metrics.selectedDuration}
                </span>
              </div>
              <h2 className="font-headline text-base font-bold text-on-surface line-clamp-2">
                {metrics.hasSelectedScript ? metrics.selectedTitle : title}
              </h2>
              <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">{content.kpiWordCountLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">
                    {metrics.selectedWordCount} {content.wordsUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">{content.pacingLabel}</span>
                  <span className="font-medium text-on-surface">{metrics.selectedPacing}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">{content.toneLabel}</span>
                  <span className="font-medium text-on-surface">{metrics.selectedTone}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-sm font-semibold text-on-surface">
                  {content.scriptLibraryTitle}
                </h2>
                <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs tabular-nums text-on-surface-variant">
                  {metrics.totalScripts}
                </span>
              </div>
              {scriptListSlot}
            </div>

            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-sm font-semibold text-on-surface">
                  {content.scriptOutlineTitle}
                </h2>
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  account_tree
                </span>
              </div>
              <ul className="flex flex-col gap-2">
                {metrics.sectionBreakdown.map((sec) => (
                  <li
                    key={sec.id}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                      sec.hasContent
                        ? 'bg-surface-container-low border-l-4 border-primary text-on-surface'
                        : 'bg-surface-container-low/50 text-on-surface-variant'
                    }`}
                  >
                    <span className="font-medium">{sec.label}</span>
                    <span className="font-mono tabular-nums">
                      {sec.hasContent
                        ? `${sec.wordCount} ${content.wordsUnit}`
                        : content.emptySectionLabel}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Center Column: Executive Toolbar Card + Main Script Viewer Card */}
          <section className="flex flex-col gap-5 lg:col-span-6">
            <header className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/dashboard/youtube"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {content.backToYoutubeLabel}
                  </Link>
                  <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium uppercase tracking-wider text-on-primary-container">
                    {content.eyebrow}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                  {content.statusLabel}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                  {title}
                </h1>
                <p className="text-sm text-on-surface-variant">{subtitle}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/20 pt-4">
                <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                  {content.kpiLatestDateLabel}: {metrics.latestScriptDate}
                </span>
                <Link
                  href="/dashboard/youtube/calendar"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary/90 shadow-sm transition-colors"
                >
                  <span>{content.primaryActionLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </header>

            <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm">
              {scriptViewerSlot}
            </div>
          </section>

          <DeskLightTelemetryAside
            content={content}
            metrics={metrics}
            coveragePct={coveragePct}
          />
        </div>
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
