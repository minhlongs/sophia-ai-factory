'use client';

import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U24ChannelSummary, U24Content, U24KpiCard } from './u24-contract';
import type { U24GoldenVariantProps } from './u24-golden-desk-dark';

const KPI_ICON_BG: Record<U24KpiCard['accent'], string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
};

const KPI_BAR_BG: Record<U24KpiCard['accent'], string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  error: 'bg-error',
};

const CHANNEL_ICON_BG: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container text-on-surface-variant',
};

const CHANNEL_PILL_BG: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container text-on-surface-variant',
};

const CHANNEL_DOT_BG: Record<U24ChannelSummary['statusTone'], string> = {
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  error: 'bg-error',
  neutral: 'bg-outline',
};

function U24DeskLightDraftTable({ content }: { content: U24Content }) {
  return (
    <section
      aria-label={content.draftsSectionTitle}
      className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-7 border border-outline-variant/30 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            {content.draftsSectionTitle}
          </h2>
          <p className="text-xs text-on-surface-variant">
            {content.draftsSectionSubtitle}
          </p>
        </div>
        <span className="rounded-full bg-surface-container-low px-3.5 py-1.5 font-mono text-xs text-on-surface-variant">
          {content.draftMetricValue}
        </span>
      </div>

      {content.draftRows.length === 0 ? (
        <p className="rounded-2xl bg-surface-container-low p-5 text-sm text-on-surface-variant">
          {content.draftsEmptyLabel}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant/30 text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                <th className="px-4 py-3.5">{content.tableHeaders.createdAt}</th>
                <th className="px-4 py-3.5">{content.tableHeaders.platform}</th>
                <th className="px-4 py-3.5">{content.tableHeaders.title}</th>
                <th className="px-4 py-3.5">{content.tableHeaders.schedule}</th>
                <th className="px-4 py-3.5 text-right">{content.tableHeaders.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20 text-sm text-on-surface">
              {content.draftRows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-container-low/60 transition-colors">
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-on-surface-variant">
                    {row.createdAtLabel}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-medium">
                    {row.platformLabel}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3.5 text-on-surface-variant">
                    {row.title}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-primary">
                    {row.scheduleLabel}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <span className="rounded-full bg-secondary-container px-3 py-1 font-mono text-xs font-medium text-on-secondary-container">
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

export function U24GoldenDeskLight({
  content,
  publisherSlot,
}: U24GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U24_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Executive Studio Ivory Header */}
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
              <span className="font-mono font-semibold text-primary">
                {content.eyebrow}
              </span>
            </div>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="max-w-2xl text-sm text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-2 text-xs font-medium text-on-surface border border-outline-variant/30 shadow-sm">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                hub
              </span>
              <span className="font-mono">{content.statusLabel}</span>
            </div>
            <Link
              href="/dashboard/publish/schedule"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary/90 transition-colors shadow-sm"
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              {content.scheduleLinkLabel}
            </Link>
          </div>
        </section>

        {/* 4-Column Expressive KPI Cards with Progress Bars (U24_DESK_LIGHT topology) */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${KPI_ICON_BG[kpi.accent]}`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-headline text-3xl font-bold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className="text-xs font-medium text-on-surface-variant">
                  {kpi.delta}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
                <div
                  className={`h-full rounded-full ${KPI_BAR_BG[kpi.accent]}`}
                  style={{ width: `${kpi.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* 2-Column Expressive Channel Matrix (U24_DESK_LIGHT topology) */}
        <section aria-label={content.channelsSectionTitle} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {content.channelsSectionTitle}
            </h2>
            <span className="text-xs text-on-surface-variant">
              {content.channelsSectionSubtitle}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {content.channels.map((channel) => (
              <div
                key={channel.id}
                className="flex flex-col justify-between gap-5 rounded-[28px] bg-surface-container-lowest p-7 border border-outline-variant/30 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${CHANNEL_ICON_BG[channel.statusTone]}`}
                    >
                      <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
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
                    className={`shrink-0 rounded-full px-3 py-1 font-mono text-xs font-medium ${CHANNEL_PILL_BG[channel.statusTone]}`}
                  >
                    {channel.statusLabel}
                  </span>
                </div>

                <div className="flex flex-col gap-2 text-sm text-on-surface-variant">
                  <div className="flex items-center justify-between py-1">
                    <span>{content.fieldLabels.dailyQuota}</span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-on-surface">
                      {channel.quotaLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span>{content.fieldLabels.tokenExpiry}</span>
                    <span className="font-medium text-on-surface">
                      {channel.expiryLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-outline-variant/20 pt-4">
                  <span className="text-xs font-medium text-on-surface-variant">
                    {content.fieldLabels.safetyMode}:{' '}
                    <strong className="text-on-surface">
                      {channel.killSwitchActive
                        ? content.fieldLabels.safetyPaused
                        : content.fieldLabels.safetyNormal}
                    </strong>
                  </span>
                  <span
                    className={`h-3 w-3 rounded-full ${CHANNEL_DOT_BG[channel.statusTone]}`}
                    aria-hidden="true"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Primary Interactive Social Publisher Slot */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-7 border border-outline-variant/30 shadow-sm"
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
            <span className="rounded-full bg-surface-container-low px-3.5 py-1.5 font-mono text-xs text-on-surface-variant">
              {content.cockpitCountLabel}
            </span>
          </div>
          <div>{publisherSlot}</div>
        </section>

        {/* Recent Draft Queue Summary Table */}
        <U24DeskLightDraftTable content={content} />
      </div>
    </div>
  );
}
