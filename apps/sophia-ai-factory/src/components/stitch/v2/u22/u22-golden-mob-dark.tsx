'use client';

import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U22GoldenVariantProps } from './u22-golden-desk-dark';

const ACCENT_TEXT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'text-primary',
  tertiary: 'text-tertiary',
  secondary: 'text-secondary',
};

export function U22GoldenMobDark({
  content,
  scheduleSlot,
}: U22GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U22_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Dark Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-tertiary">
                <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <Link
                href="/dashboard/social-publisher"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-on-primary hover:bg-primary/90 transition-colors"
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                {content.socialPublisherLabel}
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Horizontal 7-Day Schedule Strip (U22_MOB_DARK topology) */}
        <section aria-label={content.monthYearLabel} className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
              {content.monthYearLabel}
            </span>
            <span className="font-mono text-xs text-primary">
              {content.queueCountLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto py-1">
            {content.calendarDays.map((day) => (
              <div
                key={day.key}
                className={`flex min-w-[54px] flex-1 flex-col items-center justify-center rounded-xl py-2.5 px-2 transition-colors ${
                  day.isToday
                    ? 'bg-secondary-container text-on-secondary-container shadow-sm'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                <span className="text-[10px] font-medium uppercase">
                  {day.weekday}
                </span>
                <span className="font-headline text-base font-semibold tabular-nums">
                  {day.dayNumber}
                </span>
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    day.jobCount > 0 ? 'bg-tertiary' : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Compact 2x2 Telemetry Grid */}
        <section
          aria-label={content.title}
          className="grid grid-cols-2 gap-3"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col gap-2 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="truncate text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="truncate font-headline text-lg font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span
                  className={`truncate font-mono text-[11px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                >
                  {kpi.delta}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Schedule Slot */}
        <section
          aria-label={content.queueSectionTitle}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
        >
          {scheduleSlot}
        </section>

        {/* Compact Channel Summary Stack */}
        {content.channelLanes.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="px-1 font-headline text-sm font-semibold text-on-surface">
              {content.channelSectionTitle}
            </h2>
            {content.channelLanes.map((lane) => (
              <div
                key={lane.id}
                className="flex items-center justify-between rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                    <span
                      className="material-symbols-outlined text-[18px]"
                      aria-hidden="true"
                    >
                      {lane.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-on-surface">
                      {lane.label}
                    </p>
                    <p className="truncate font-mono text-xs text-on-surface-variant">
                      {lane.nextReleaseLabel}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-tertiary">
                  {lane.count}
                </span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
