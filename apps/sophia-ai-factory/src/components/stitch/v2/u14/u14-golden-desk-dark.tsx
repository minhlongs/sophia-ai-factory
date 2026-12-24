'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, Calendar, Sparkles } from 'lucide-react';
import { Link } from '@/navigation';
import {
  getU14StatusLabel,
  type U14Content,
  type U14FormatBreakdownItem,
  type U14Metrics,
  type U14UpcomingItem,
} from './u14-contract';

export interface U14GoldenVariantProps {
  content: U14Content;
  title: string;
  subtitle: string;
  currentMonthLabel: string;
  metrics: U14Metrics;
  formatBreakdown: readonly U14FormatBreakdownItem[];
  upcomingEntries: readonly U14UpcomingItem[];
  calendarGridSlot: ReactNode;
  embeddedInShell?: boolean;
}

const FORMAT_DOT_CLASSES = [
  'bg-primary',
  'bg-secondary',
  'bg-tertiary',
  'bg-emerald-400',
] as const;

function DeskDarkSidebar({
  content,
  metrics,
  formatBreakdown,
  upcomingEntries,
}: Pick<U14GoldenVariantProps, 'content' | 'metrics' | 'formatBreakdown' | 'upcomingEntries'>) {
  const readyAndPublished = metrics.readyCount + metrics.publishedCount;

  return (
    <div className="xl:col-span-1 flex flex-col gap-5">
      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.readinessTitle}
          </h2>
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
            bolt
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-headline text-3xl font-bold tabular-nums text-on-surface">
            {metrics.readinessPercent}%
          </span>
          <span className="font-mono text-xs text-on-surface-variant tabular-nums">
            {readyAndPublished} / {metrics.totalScheduled}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-on-surface-variant">
          {content.readinessDescription}
        </p>
        <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/15">
          <div className="flex justify-between text-xs">
            <span className="text-on-surface-variant">{content.nextDropLabel}</span>
            <span className="font-mono font-medium text-on-surface tabular-nums">
              {metrics.nextScheduledDate}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${metrics.readinessPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.formatsTitle}
          </h2>
          <span className="font-mono text-xs text-secondary tabular-nums">
            {formatBreakdown.length}
          </span>
        </div>
        {formatBreakdown.length === 0 ? (
          <p className="text-xs text-on-surface-variant">{content.formatsEmptyText}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {formatBreakdown.map((item, idx) => (
              <div
                key={item.format}
                className="flex items-center justify-between rounded-xl bg-surface-container px-3 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${FORMAT_DOT_CLASSES[idx % FORMAT_DOT_CLASSES.length]}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-on-surface truncate">
                    {item.format}
                  </span>
                </div>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                  {item.count} {content.itemsUnit}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.upcomingQueueTitle}
          </h2>
          <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">
            schedule
          </span>
        </div>
        {upcomingEntries.length === 0 ? (
          <p className="text-xs text-on-surface-variant">{content.upcomingQueueEmptyText}</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {upcomingEntries.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 rounded-xl bg-surface-container p-3"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <div className="flex flex-col min-w-0 gap-0.5">
                  <span className="text-xs font-medium text-on-surface truncate">
                    {entry.title}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                    {entry.formattedDate} · {getU14StatusLabel(content, entry.status)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function U14DeskDarkShellSidebar({
  content,
  currentMonthLabel,
  totalScheduled,
}: {
  content: U14GoldenVariantProps['content'];
  currentMonthLabel: string;
  totalScheduled: number;
}) {
  return (
    <aside className="fixed left-0 top-0 h-full w-72 bg-surface-container-lowest z-50 flex flex-col justify-between p-4 border-r border-outline-variant/15">
      <div className="flex flex-col gap-4">
        <Link href="/dashboard" className="flex items-center gap-3 px-2 py-1">
          <div className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              deployed_code
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-base tracking-tight text-on-surface font-bold leading-none truncate">
              {content.brandName}
            </span>
            <span className="font-mono text-[10px] text-secondary uppercase tracking-wider mt-1 truncate">
              {content.brandSubtitle}
            </span>
          </div>
        </Link>

        <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-1 border border-outline-variant/15">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="font-mono text-[10px] uppercase tracking-wider">{content.calendarSectionEyebrow}</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              expand_more
            </span>
          </div>
          <div className="text-xs font-medium text-on-surface truncate flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
            <span className="truncate">{currentMonthLabel}</span>
          </div>
        </div>

        <nav className="flex flex-col gap-1" aria-label={content.navAriaLabel}>
          {content.deskDarkNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'flex items-center justify-between px-3 py-2.5 rounded-xl bg-surface-container-high text-on-surface font-medium shadow-[0_0_0_1px_rgba(192,193,255,0.2)] transition-colors'
                  : 'flex items-center justify-between px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors'
              }
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-sm truncate">{item.label}</span>
              </div>
            </Link>
          ))}
        </nav>
      </div>

      <div className="pt-4 border-t border-outline-variant/15">
        <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">
              verified_user
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-mono text-[11px] text-on-surface font-medium truncate">
                {content.statusLabel}
              </span>
              <span className="font-mono text-[10px] text-on-surface-variant truncate tabular-nums">
                {totalScheduled} {content.itemsUnit}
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

function U14DeskDarkTopbar({ content }: { content: U14GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 left-72 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-6 border-b border-outline-variant/15">
      <div className="flex items-center gap-2 font-mono text-xs text-on-surface-variant">
        <Link href="/dashboard" className="hover:text-on-surface transition-colors">
          SOPHIA
        </Link>
        <span>/</span>
        <Link href="/dashboard/youtube" className="hover:text-on-surface transition-colors">
          YOUTUBE
        </Link>
        <span>/</span>
        <span className="text-primary font-semibold">{content.eyebrow}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden xl:flex items-center gap-2 bg-surface-container-lowest px-3 py-1.5 rounded-full border border-outline-variant/20 font-mono text-[11px] text-on-surface-variant">
          <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
          <span>{content.statusLabel}</span>
        </div>
        <Link
          href="/dashboard/settings"
          aria-label="Notifications"
          className="relative w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-secondary" />
        </Link>
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
            person
          </span>
        </div>
      </div>
    </header>
  );
}

export function U14GoldenDeskDark({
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
      className={
        embeddedInShell
          ? 'bg-surface font-body text-on-surface antialiased w-full'
          : 'bg-surface font-body text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U14_DESK_DARK"
    >
      {/* Fixed 288px Left Sidebar (Approved USER_U14_DESK_DARK Shell) */}
      {!embeddedInShell && (
        <U14DeskDarkShellSidebar
          content={content}
          currentMonthLabel={currentMonthLabel}
          totalScheduled={metrics.totalScheduled}
        />
      )}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-72'}>
        {/* Fixed 64px Topbar */}
        {!embeddedInShell && <U14DeskDarkTopbar content={content} />}

        <BodyTag
          id={embeddedInShell ? undefined : 'main-content'}
          className={
            embeddedInShell
              ? 'relative bg-surface w-full'
              : 'relative pt-16 bg-surface min-h-screen w-full'
          }
        >
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-6xl flex-col gap-6'
                : 'mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-8 pb-24'
            }
          >
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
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
                <span className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase border border-outline-variant/20">
                  {content.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-secondary">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:opacity-90 transition-opacity"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {content.openStrategyLabel}
              </Link>
            </div>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant mr-1">
              {content.statusStripLabel}:
            </span>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-primary px-3.5 py-1 text-xs font-medium text-on-primary">
              <span>{content.statusAllLabel}</span>
              <span className="rounded-full bg-on-primary/20 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
                {metrics.totalScheduled}
              </span>
            </span>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1 text-xs text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>{content.statusScheduledLabel}</span>
              <span className="font-mono text-on-surface tabular-nums">
                {metrics.scheduledCount}
              </span>
            </span>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1 text-xs text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
              <span>{content.statusGeneratingLabel}</span>
              <span className="font-mono text-secondary font-semibold tabular-nums">
                {metrics.generatingCount}
              </span>
            </span>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1 text-xs text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>{content.statusReadyLabel}</span>
              <span className="font-mono text-on-surface tabular-nums">{metrics.readyCount}</span>
            </span>
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1 text-xs text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
              <span>{content.statusPublishedLabel}</span>
              <span className="font-mono text-on-surface tabular-nums">
                {metrics.publishedCount}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-on-surface-variant font-mono tabular-nums">
            <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{currentMonthLabel}</span>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-4">
          <div className="xl:col-span-3 flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-xs uppercase tracking-wider text-primary">
                  {content.calendarSectionEyebrow}
                </span>
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {content.calendarSectionTitle}
                </h2>
              </div>
              <span className="rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs text-on-surface-variant tabular-nums">
                {currentMonthLabel}
              </span>
            </div>
            <div className="overflow-x-auto">{calendarGridSlot}</div>
          </div>

          <DeskDarkSidebar
            content={content}
            metrics={metrics}
            formatBreakdown={formatBreakdown}
            upcomingEntries={upcomingEntries}
          />
        </section>
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
