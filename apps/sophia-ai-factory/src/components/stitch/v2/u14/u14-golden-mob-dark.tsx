'use client';

import { ArrowLeft, Calendar, Sparkles } from 'lucide-react';
import { Link } from '@/navigation';
import { getU14StatusLabel } from './u14-contract';
import type { U14GoldenVariantProps } from './u14-golden-desk-dark';

export function U14GoldenMobDark({
  content,
  title,
  subtitle,
  currentMonthLabel,
  metrics,
  upcomingEntries,
  calendarGridSlot,
}: U14GoldenVariantProps) {
  const readyAndPublished = metrics.readyCount + metrics.publishedCount;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U14_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Dark Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                {content.statusLabel}
              </span>
            </div>

            <Link
              href="/dashboard/youtube"
              className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToYoutubeLabel}
            </Link>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="text-sm text-on-surface-variant">{subtitle}</p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant tabular-nums">
                <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                {currentMonthLabel}
              </span>
              <Link
                href="/dashboard/youtube/strategy"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {content.openStrategyLabel}
              </Link>
            </div>
          </div>
        </section>

        {/* Compact 3-Tile Status Strip */}
        <section className="rounded-2xl bg-surface-container p-4 border border-outline-variant/15 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiTotalLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-primary">
              {metrics.totalScheduled}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiScheduledLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-tertiary">
              {metrics.scheduledCount}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiReadyLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-secondary">
              {readyAndPublished}
            </span>
          </div>
        </section>

        {/* Mobile Dark Agenda Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-tertiary" aria-hidden="true" />
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                {content.agendaTitle}
              </h2>
            </div>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
              {upcomingEntries.length} {content.agendaCountSuffix}
            </span>
          </div>

          {upcomingEntries.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 text-center">
              <p className="text-xs text-on-surface-variant">{content.upcomingQueueEmptyText}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingEntries.slice(0, 6).map((entry) => (
                <article
                  key={entry.id}
                  className="flex flex-col gap-2.5 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-secondary-container px-2 py-0.5 text-[11px] font-medium text-on-secondary-container">
                      {getU14StatusLabel(content, entry.status)}
                    </span>
                    <span className="font-mono text-xs text-tertiary tabular-nums">
                      {entry.formattedDate} · {entry.formattedTime}
                    </span>
                  </div>
                  <h3 className="font-headline text-sm font-semibold text-on-surface">
                    {entry.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-surface-container px-2 py-0.5 text-[11px] text-on-surface-variant">
                      {entry.contentType ?? content.defaultFormatLabel}
                    </span>
                    {entry.topic ? (
                      <span className="rounded-md bg-surface-container px-2 py-0.5 text-[11px] text-on-surface-variant truncate max-w-full">
                        {entry.topic}
                      </span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Full Calendar Grid Slot */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.calendarSectionEyebrow}
            </span>
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.calendarSectionTitle}
            </h2>
          </div>
          <div className="overflow-x-auto">{calendarGridSlot}</div>
        </section>
      </div>
    </div>
  );
}
