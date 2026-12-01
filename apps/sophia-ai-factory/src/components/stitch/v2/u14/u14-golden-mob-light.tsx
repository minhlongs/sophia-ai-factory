'use client';

import { ArrowLeft, Calendar, Sparkles } from 'lucide-react';
import { Link } from '@/navigation';
import { getU14StatusLabel } from './u14-contract';
import type { U14GoldenVariantProps } from './u14-golden-desk-dark';

export function U14GoldenMobLight({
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
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U14_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Light Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1.5 font-mono text-xs text-on-surface tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {currentMonthLabel}
              </span>
              <Link
                href="/dashboard/youtube/strategy"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary-container shadow-sm"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {content.openStrategyLabel}
              </Link>
            </div>
          </div>
        </section>

        {/* Compact KPI Summary */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 shadow-sm grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-container-lowest p-3 border border-outline-variant/20 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiTotalLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-primary">
              {metrics.totalScheduled}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-lowest p-3 border border-outline-variant/20 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiScheduledLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-tertiary">
              {metrics.scheduledCount}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-lowest p-3 border border-outline-variant/20 flex flex-col gap-0.5">
            <span className="text-[11px] text-on-surface-variant truncate">
              {content.kpiReadyLabel}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-secondary">
              {readyAndPublished}
            </span>
          </div>
        </section>

        {/* Ivory Agenda List */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.agendaTitle}
              </h2>
              <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-on-surface-variant tabular-nums">
                {upcomingEntries.length} {content.agendaCountSuffix}
              </span>
            </div>
          </div>

          {upcomingEntries.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm text-center">
              <p className="text-xs text-on-surface-variant">{content.upcomingQueueEmptyText}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingEntries.slice(0, 6).map((entry) => (
                <article
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-secondary-container px-2.5 py-0.5 text-[11px] font-medium text-on-secondary-container">
                      {entry.contentType ?? content.defaultFormatLabel}
                    </span>
                    <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant">
                      {getU14StatusLabel(content, entry.status)}
                    </span>
                  </div>
                  <h3 className="font-headline text-sm font-semibold text-on-surface">
                    {entry.title}
                  </h3>
                  <div className="flex items-center justify-between pt-2 border-t border-outline-variant/20 text-xs text-on-surface-variant">
                    <span className="font-mono tabular-nums">
                      {entry.formattedDate} · {entry.formattedTime}
                    </span>
                    {entry.topic ? (
                      <span className="truncate max-w-[140px]">{entry.topic}</span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Full Calendar Grid Slot */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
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

        {/* Editorial Cadence Tip Banner */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/25 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              auto_awesome
            </span>
          </div>
          <div className="flex flex-col min-w-0 gap-0.5">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              {content.tipTitle}
            </h3>
            <p className="text-xs leading-relaxed text-on-surface-variant">
              {content.tipDescription}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
