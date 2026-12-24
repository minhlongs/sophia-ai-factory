'use client';

import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U22Content } from './u22-contract';
import type { U22GoldenVariantProps } from './u22-golden-desk-dark';

const ACCENT_ICON_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'text-primary',
  tertiary: 'text-tertiary',
  secondary: 'text-secondary',
};

function U22DeskLightChannelLanes({ content }: { content: U22Content }) {
  if (content.channelLanes.length === 0) return null;

  return (
    <section
      aria-label={content.channelSectionTitle}
      className="grid grid-cols-1 gap-6 lg:grid-cols-3"
    >
      {content.channelLanes.slice(0, 3).map((lane) => (
        <div
          key={lane.id}
          className="flex flex-col gap-4 rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/25"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${ACCENT_ICON_CLASSES[lane.accent]}`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {lane.icon}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-headline text-base font-semibold text-on-surface">
                  {lane.label}
                </h2>
                <p className="font-mono text-xs text-on-surface-variant">
                  {lane.nextReleaseLabel}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-surface-container-highest px-3 py-1 font-mono text-xs font-semibold text-on-surface">
              {lane.statusLabel}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {lane.jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-1 rounded-xl bg-surface-container-lowest p-3.5 border border-outline-variant/20 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-on-surface">
                    {job.target}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-primary">
                    {job.scheduledLabel}
                  </span>
                </div>
                <p className="line-clamp-1 text-xs text-on-surface-variant">{job.caption}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function U22GoldenDeskLight({
  content,
  scheduleSlot,
}: U22GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U22_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/30 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-on-surface-variant">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-2 text-xs font-medium normal-case tracking-normal text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors border border-outline-variant/30"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                chevron_right
              </span>
              <span className="font-mono font-semibold text-primary">{content.eyebrow}</span>
            </div>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="max-w-2xl text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-medium text-on-surface border border-outline-variant/30 shadow-sm">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                schedule
              </span>
              <span className="font-mono">{content.nextDispatchPillLabel}</span>
            </div>
            <Link
              href="/dashboard/social-publisher"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              {content.socialPublisherLabel}
            </Link>
          </div>
        </section>

        {content.retryingCount > 0 && (
          <section
            role="status"
            className="flex flex-wrap items-start justify-between gap-4 rounded-[28px] bg-tertiary-container p-6 text-on-tertiary-container shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-[24px] mt-0.5 shrink-0" aria-hidden="true">
                warning
              </span>
              <div>
                <h2 className="font-headline text-base font-semibold">
                  {content.attentionBannerTitle}
                </h2>
                <p className="mt-1 text-sm opacity-90">{content.attentionBannerBody}</p>
              </div>
            </div>
            <span className="rounded-full bg-surface-container-lowest px-3 py-1 font-mono text-xs font-semibold text-on-surface">
              {content.attentionBannerBadge}
            </span>
          </section>
        )}

        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium uppercase tracking-wider">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[20px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className={`font-mono text-xs font-medium ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                  {kpi.delta}
                </span>
                <p className="truncate text-xs text-on-surface-variant">{kpi.footnote}</p>
              </div>
            </div>
          ))}
        </section>

        <U22DeskLightChannelLanes content={content} />

        <section
          aria-label={content.queueSectionTitle}
          className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.queueSectionTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">{content.queueSectionSubtitle}</p>
            </div>
            <span className="rounded-full bg-surface-container-low px-3 py-1 font-mono text-xs text-on-surface-variant">
              {content.queueCountLabel}
            </span>
          </div>
          <div>{scheduleSlot}</div>
        </section>
      </div>
    </div>
  );
}
