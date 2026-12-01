'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U24ChannelSummary, U24Content, U24KpiCard } from './u24-contract';

export interface U24GoldenVariantProps {
  content: U24Content;
  publisherSlot: ReactNode;
}

const KPI_ICON_CLASSES: Record<U24KpiCard['accent'], string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  error: 'bg-error/10 text-error',
};

const KPI_TEXT_CLASSES: Record<U24KpiCard['accent'], string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
};

const CHANNEL_BADGE_CLASSES: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-surface-container-high text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  error: 'bg-error/10 text-error',
  neutral: 'bg-surface-container-high text-on-surface-variant',
};

const CHANNEL_DOT_CLASSES: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  error: 'bg-error',
  neutral: 'bg-on-surface-variant',
};

const CHANNEL_BORDER_CLASSES: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'border-outline-variant/20',
  tertiary: 'border-tertiary/30',
  error: 'border-error/30',
  neutral: 'border-outline-variant/15',
};

function U24DeskDarkDraftTable({ content }: { content: U24Content }) {
  return (
    <section
      aria-label={content.draftsSectionTitle}
      className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/20"
    >
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            {content.draftsSectionTitle}
          </h2>
          <p className="text-xs text-on-surface-variant">
            {content.draftsSectionSubtitle}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xs text-on-surface-variant">
          <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
          <span>{content.draftMetricValue}</span>
        </div>
      </div>

      {content.draftRows.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low p-5 text-sm text-on-surface-variant">
          {content.draftsEmptyLabel}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-surface-container-high text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                <th className="px-4 py-3">{content.tableHeaders.createdAt}</th>
                <th className="px-4 py-3">{content.tableHeaders.platform}</th>
                <th className="px-4 py-3">{content.tableHeaders.title}</th>
                <th className="px-4 py-3">{content.tableHeaders.schedule}</th>
                <th className="px-4 py-3 text-right">{content.tableHeaders.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high text-sm text-on-surface">
              {content.draftRows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-container-low/60 transition-colors">
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-on-surface-variant">
                    {row.createdAtLabel}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-semibold">
                    {row.platformLabel}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3.5 text-on-surface-variant">
                    {row.title}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-secondary">
                    {row.scheduleLabel}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <span className="rounded-full bg-secondary/10 px-2.5 py-1 font-mono text-xs font-semibold text-secondary">
                      {row.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function U24DeskDarkChannelGrid({ content }: { content: U24Content }) {
  return (
    <section aria-label={content.channelsSectionTitle} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-lg font-semibold text-on-surface">
          {content.channelsSectionTitle}
        </h2>
        <span className="text-xs text-on-surface-variant">
          {content.channelsSectionSubtitle}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {content.channels.map((channel) => (
          <div
            key={channel.id}
            className={`flex flex-col justify-between gap-5 rounded-2xl bg-surface-container-lowest p-6 border ${CHANNEL_BORDER_CLASSES[channel.statusTone]}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    {channel.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="truncate font-headline text-base font-semibold text-on-surface">
                    {channel.platformLabel}
                  </h3>
                  <p className="truncate text-xs text-on-surface-variant">
                    {channel.channelName}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold ${CHANNEL_BADGE_CLASSES[channel.statusTone]}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${CHANNEL_DOT_CLASSES[channel.statusTone]}`}
                  aria-hidden="true"
                />
                {channel.statusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-xl bg-surface-container-low p-4">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                  {content.fieldLabels.connectionStatus}
                </span>
                <p className="mt-0.5 text-sm font-medium text-on-surface">
                  {channel.statusLabel}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                  {content.fieldLabels.dailyQuota}
                </span>
                <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-secondary">
                  {channel.quotaLabel}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                  {content.fieldLabels.tokenExpiry}
                </span>
                <p className="mt-0.5 text-sm text-on-surface">
                  {channel.expiryLabel}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                  {content.fieldLabels.safetyMode}
                </span>
                <p className="mt-0.5 text-sm text-on-surface">
                  {channel.killSwitchActive
                    ? content.fieldLabels.safetyPaused
                    : content.fieldLabels.safetyNormal}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function U24GoldenDeskDark({
  content,
  publisherSlot,
}: U24GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U24_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span>{content.statusLabel}</span>
                </div>
                <Link
                  href="/dashboard/publish/schedule"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-4 py-2 text-sm font-medium text-on-primary-container hover:bg-primary-container/90 transition-colors"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {content.scheduleLinkLabel}
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Distribution Status Strip (U24_DESK_DARK topology) */}
        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/20 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-secondary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                hub
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-headline text-sm font-semibold text-on-surface">
                  {content.meshBannerTitle}
                </span>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-secondary">
                  {content.meshBannerBadge}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                {content.meshBannerDescription}
              </p>
            </div>
          </div>

          <div className="flex w-full items-center justify-between gap-6 border-t border-surface-container-high pt-3 md:w-auto md:justify-end md:border-t-0 md:pt-0">
            <div className="flex flex-col">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.quotaMetricLabel}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-on-surface">
                {content.quotaMetricValue}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.draftMetricLabel}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-secondary">
                {content.draftMetricValue}
              </span>
            </div>
          </div>
        </section>

        {/* 4-Column KPI Grid */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${KPI_ICON_CLASSES[kpi.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`font-headline text-3xl font-bold tabular-nums ${KPI_TEXT_CLASSES[kpi.accent]}`}
                  >
                    {kpi.value}
                  </span>
                  <span className="font-mono text-xs text-on-surface-variant">
                    {kpi.delta}
                  </span>
                </div>
                <p className="truncate text-xs text-on-surface-variant">
                  {kpi.footnote}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* 2-Column Channel Cards (U24_DESK_DARK topology) */}
        <U24DeskDarkChannelGrid content={content} />

        {/* Primary Interactive Social Publisher Slot */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.cockpitSectionTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.cockpitSectionSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant">
              {content.cockpitCountLabel}
            </span>
          </div>
          <div>{publisherSlot}</div>
        </section>

        {/* Recent Draft Queue Summary Table */}
        <U24DeskDarkDraftTable content={content} />
      </div>
    </div>
  );
}
