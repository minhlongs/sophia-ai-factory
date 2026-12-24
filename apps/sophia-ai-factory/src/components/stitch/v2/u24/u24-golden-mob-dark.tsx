'use client';

import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U24ChannelSummary, U24KpiCard } from './u24-contract';
import type { U24GoldenVariantProps } from './u24-golden-desk-dark';

const KPI_TEXT_CLASSES: Record<U24KpiCard['accent'], string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
};

const CHANNEL_STATUS_TEXT: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
  neutral: 'text-on-surface-variant',
};

export function U24GoldenMobDark({
  content,
  publisherSlot,
}: U24GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U24_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Dark Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-secondary">
                <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                <span>{content.meshBannerBadge}</span>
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
                href="/dashboard/publish/schedule"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary-container px-3.5 py-2 text-xs font-medium text-on-primary-container hover:bg-primary-container/90 transition-colors"
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                {content.scheduleLinkLabel}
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

        {/* Live Relay Status Strip (U24_MOB_DARK topology) */}
        <section className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-4 border border-outline-variant/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container/30 text-tertiary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                hub
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate font-headline text-sm font-semibold text-on-surface">
                {content.meshBannerTitle}
              </p>
              <p className="truncate text-xs text-on-surface-variant">
                {content.statusLabel} • {content.quotaMetricValue}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-tertiary">
            {content.draftMetricValue}
          </span>
        </section>

        {/* Compact 2x2 Telemetry Grid */}
        <section aria-label={content.title} className="grid grid-cols-2 gap-3">
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col gap-2 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="truncate text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${KPI_TEXT_CLASSES[kpi.accent]}`}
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
                  className={`truncate font-mono text-[11px] ${KPI_TEXT_CLASSES[kpi.accent]}`}
                >
                  {kpi.delta}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Stacked Channel Status Cards (U24_MOB_DARK topology) */}
        <section aria-label={content.channelsSectionTitle} className="flex flex-col gap-3">
          <h2 className="px-1 font-headline text-sm font-semibold text-on-surface">
            {content.channelsSectionTitle}
          </h2>
          {content.channels.map((channel) => (
            <div
              key={channel.id}
              className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/15"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {channel.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-headline text-sm font-semibold text-on-surface">
                      {channel.platformLabel}
                    </p>
                    <p className="truncate text-xs text-on-surface-variant">
                      {channel.channelName}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] tabular-nums text-on-surface">
                  {channel.quotaLabel}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-outline-variant/15 pt-3 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${CHANNEL_STATUS_TEXT[channel.statusTone]}`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {channel.connected ? 'verified' : 'link_off'}
                  </span>
                  {channel.statusLabel}
                </span>
                <span className="font-mono text-[11px] text-on-surface-variant">
                  {channel.expiryLabel}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Publisher Slot */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
        >
          {publisherSlot}
        </section>
      </div>
    </div>
  );
}
