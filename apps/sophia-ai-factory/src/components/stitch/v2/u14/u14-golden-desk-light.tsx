'use client';

import { ArrowLeft, Calendar, Sparkles } from 'lucide-react';
import { Link } from '@/navigation';
import { getU14StatusLabel } from './u14-contract';
import type { U14GoldenVariantProps } from './u14-golden-desk-dark';

const FORMAT_BADGE_CLASSES = [
  'bg-primary-container text-on-primary-container',
  'bg-secondary-container text-on-secondary-container',
  'bg-tertiary-container text-on-tertiary-container',
  'bg-surface-container-high text-on-surface',
] as const;

function DeskLightSidebar({
  content,
  metrics,
  formatBreakdown,
  upcomingEntries,
}: Pick<U14GoldenVariantProps, 'content' | 'metrics' | 'formatBreakdown' | 'upcomingEntries'>) {
  const readyAndPublished = metrics.readyCount + metrics.publishedCount;

  return (
    <div className="xl:col-span-1 flex flex-col gap-5">
      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.readinessTitle}
          </h2>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            speed
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {metrics.readinessPercent}%
            </span>
            <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
              {readyAndPublished}/{metrics.totalScheduled}
            </span>
          </div>
          <div className="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all"
              style={{ width: `${metrics.readinessPercent}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {content.readinessDescription}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant/25">
          <div>
            <span className="text-[11px] text-on-surface-variant block">
              {content.nextDropLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {metrics.nextScheduledDate}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-on-surface-variant block">
              {content.queueTotalLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {metrics.totalScheduled} {content.itemsUnit}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
        <h2 className="font-headline text-sm font-semibold text-on-surface">
          {content.formatsTitle}
        </h2>
        {formatBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant">{content.formatsEmptyText}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {formatBreakdown.map((item, idx) => (
              <div key={item.format} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold uppercase ${FORMAT_BADGE_CLASSES[idx % FORMAT_BADGE_CLASSES.length]}`}
                    aria-hidden="true"
                  >
                    {item.format.slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface truncate">
                      {item.format}
                    </p>
                    <span className="text-[11px] text-on-surface-variant tabular-nums">
                      {item.count} {content.itemsUnit}
                    </span>
                  </div>
                </div>
                <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs text-on-surface tabular-nums shrink-0">
                  {item.percent}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.upcomingQueueTitle}
          </h2>
          <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
            event_upcoming
          </span>
        </div>
        {upcomingEntries.length === 0 ? (
          <p className="text-xs text-on-surface-variant">{content.upcomingQueueEmptyText}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {upcomingEntries.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low p-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface truncate">
                    {entry.title}
                  </p>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                    {entry.formattedDate}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-surface-container-high px-2 py-0.5 text-[10px] font-medium text-on-surface-variant">
                  {getU14StatusLabel(content, entry.status)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function U14DeskLightShellSidebar({ content }: { content: U14GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed top-0 left-0 bottom-0 w-64 bg-surface-container-lowest border-r border-outline-variant/25 z-50 flex flex-col justify-between py-6 px-4">
      <div className="flex flex-col gap-6">
        <Link href="/dashboard" className="flex items-center gap-3 px-2">
          <span className="material-symbols-outlined text-primary text-2xl" aria-hidden="true">
            hub
          </span>
          <span className="text-base font-bold text-on-surface">{content.studioNavigatorTitle}</span>
        </Link>
        <nav className="flex flex-col gap-1" aria-label={content.navAriaLabel}>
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
      <div className="px-2 font-mono text-xs text-on-surface-variant">
        <span>{content.brandName}</span>
      </div>
    </aside>
  );
}

export function U14GoldenDeskLight({
  content,
  title,
  subtitle,
  currentMonthLabel,
  metrics,
  formatBreakdown,
  upcomingEntries,
  calendarGridSlot,
  embeddedInShell = false,
}: U14GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-body text-on-surface antialiased w-full' : 'bg-surface font-body text-on-surface antialiased w-full min-h-screen'}
      data-stitch-variant="U14_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar (Approved USER_U14_DESK_LIGHT Shell) */}
      {!embeddedInShell && <U14DeskLightShellSidebar content={content} />}

      {/* Fixed 64px Top Header */}
      {!embeddedInShell && (
        <header className="fixed top-0 right-0 left-64 z-40 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/20 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
          <div className="h-16 px-6 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <span className="text-base font-bold text-primary tracking-tight">{content.brandExecutive}</span>
              <span className="hidden md:inline text-sm text-on-surface-variant">{title}</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center bg-surface-container-high rounded-full p-1 text-xs font-mono">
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
                href="/dashboard/youtube/strategy"
                className="bg-primary text-on-primary px-4 py-2 rounded-full text-xs font-semibold hover:bg-primary/90 transition-all"
              >
                {content.openStrategyLabel}
              </Link>
            </div>
          </div>
        </header>
      )}

      <BodyTag
        id={embeddedInShell ? undefined : 'main-content'}
        className={
          embeddedInShell ? 'w-full bg-surface' : 'w-full pl-64 pt-16 bg-surface min-h-screen'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-6xl flex-col gap-6'
              : 'mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-8 pb-24'
          }
        >
        <section className="relative overflow-hidden rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard/youtube"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToYoutubeLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                  {content.statusLabel}
                </span>
              </div>
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-2xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/dashboard/youtube/strategy"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container shadow-sm hover:opacity-90 transition-opacity"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {content.openStrategyLabel}
              </Link>
            </div>
          </div>
        </section>

        <section className="flex items-center gap-3 overflow-x-auto pb-1">
          <span className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-sm">
            <span>{content.statusAllLabel}</span>
            <span className="rounded-full bg-primary-container px-2 py-0.5 font-mono text-[11px] text-on-primary-container tabular-nums">
              {metrics.totalScheduled}
            </span>
          </span>
          <span className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-surface-container-highest px-4 py-2 text-xs font-medium text-on-surface-variant">
            <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
            <span>{content.statusScheduledLabel}</span>
            <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-mono text-[11px] text-on-surface tabular-nums">
              {metrics.scheduledCount}
            </span>
          </span>
          <span className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-surface-container-highest px-4 py-2 text-xs font-medium text-on-surface-variant">
            <span className="h-2 w-2 rounded-full bg-amber-600" aria-hidden="true" />
            <span>{content.statusGeneratingLabel}</span>
            <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-mono text-[11px] text-on-surface tabular-nums">
              {metrics.generatingCount}
            </span>
          </span>
          <span className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-surface-container-highest px-4 py-2 text-xs font-medium text-on-surface-variant">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>{content.statusReadyLabel}</span>
            <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-mono text-[11px] text-on-surface tabular-nums">
              {metrics.readyCount}
            </span>
          </span>
          <span className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-surface-container-highest px-4 py-2 text-xs font-medium text-on-surface-variant">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span>{content.statusPublishedLabel}</span>
            <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-mono text-[11px] text-on-surface tabular-nums">
              {metrics.publishedCount}
            </span>
          </span>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-4">
          <div className="xl:col-span-3 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container-lowest px-5 py-4 border border-outline-variant/30 shadow-sm">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-headline text-base font-bold text-on-surface">
                  {currentMonthLabel}
                </h2>
              </div>
              <span className="rounded-full bg-secondary-container px-3 py-1 font-mono text-xs font-medium text-on-secondary-container tabular-nums">
                {metrics.totalScheduled} {content.itemsUnit}
              </span>
            </div>

            <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm overflow-x-auto">
              {calendarGridSlot}
            </div>
          </div>

          <DeskLightSidebar
            content={content}
            metrics={metrics}
            formatBreakdown={formatBreakdown}
            upcomingEntries={upcomingEntries}
          />
        </section>
        </div>
      </BodyTag>
    </div>
  );
}
