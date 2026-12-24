'use client';

import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U24ChannelSummary, U24KpiCard } from './u24-contract';
import type { U24GoldenVariantProps } from './u24-golden-desk-dark';

const KPI_TEXT_CLASSES: Record<U24KpiCard['accent'], string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
};

const CHANNEL_BADGE_CLASSES: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container text-on-surface-variant',
};

const CHANNEL_ICON_CLASSES: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container text-on-surface-variant',
};

export function U24GoldenMobLight({
  content,
  publisherSlot,
}: U24GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U24_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Executive Studio Ivory Mobile Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/40 shadow-sm">
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] text-on-surface">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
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

        {/* Ivory Status Summary Card (U24_MOB_LIGHT topology) */}
        <section className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-4 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                hub
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate font-headline text-sm font-semibold text-on-surface">
                {content.statusLabel}
              </p>
              <p className="truncate text-xs text-on-surface-variant">
                {content.quotaMetricLabel}: {content.quotaMetricValue}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-lowest px-2.5 py-1 font-mono text-[11px] text-primary shadow-sm">
            {content.draftMetricValue}
          </span>
        </section>

        {/* Compact 2x2 Ivory KPI Cards */}
        <section aria-label={content.title} className="grid grid-cols-2 gap-3">
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col gap-2 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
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

        {/* Stacked Ivory Channel Cards (U24_MOB_LIGHT topology) */}
        <section aria-label={content.channelsSectionTitle} className="flex flex-col gap-3">
          <h2 className="px-1 font-headline text-sm font-semibold text-on-surface">
            {content.channelsSectionTitle}
          </h2>
          {content.channels.map((channel) => (
            <div
              key={channel.id}
              className="flex flex-col gap-3 rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm ${CHANNEL_ICON_CLASSES[channel.statusTone]}`}
                  >
                    <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                      {channel.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-headline text-sm font-semibold text-on-surface">
                        {channel.platformLabel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${CHANNEL_BADGE_CLASSES[channel.statusTone]}`}
                      >
                        {channel.statusLabel}
                      </span>
                    </div>
                    <p className="truncate text-xs text-on-surface-variant">
                      {channel.channelName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-outline-variant/20 pt-2.5 text-xs text-on-surface-variant">
                <span className="font-mono tabular-nums">
                  {content.fieldLabels.dailyQuota}: {channel.quotaLabel}
                </span>
                <span className="font-mono text-[11px]">{channel.expiryLabel}</span>
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Publisher Slot */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          {publisherSlot}
        </section>
      </div>
    </div>
  );
}
