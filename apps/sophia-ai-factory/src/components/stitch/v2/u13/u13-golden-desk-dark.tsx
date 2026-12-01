'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U13Content, U13Metrics } from './u13-contract';

export interface U13GoldenVariantProps {
  content: U13Content;
  title: string;
  subtitle: string;
  channelConfigsLabel: string;
  channelConfigsCountText: string;
  metrics: U13Metrics;
  triggerSlot: ReactNode;
  strategyHistorySlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

export function U13GoldenDeskDark({
  content,
  title,
  subtitle,
  channelConfigsLabel,
  channelConfigsCountText,
  metrics,
  triggerSlot,
  strategyHistorySlot,
}: U13GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U13_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard/youtube"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToYoutubeLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs font-medium tracking-wider text-secondary uppercase border border-outline-variant/20">
                  {content.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  {content.statusLabel}
                </span>
              </div>
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>
            <div className="shrink-0">{triggerSlot}</div>
          </div>
        </section>

        {/* 4-Card KPI Row (Real D1 Metrics) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[28px] bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                {content.kpiChannelConfigsLabel}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  tune
                </span>
              </span>
            </div>
            <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {metrics.channelConfigCount}
            </div>
          </div>

          <div className="rounded-[28px] bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                {content.kpiStrategiesLabel}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-secondary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  campaign
                </span>
              </span>
            </div>
            <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {metrics.totalStrategies}
            </div>
          </div>

          <div className="rounded-[28px] bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                {content.kpiContentTypesLabel}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-tertiary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  donut_large
                </span>
              </span>
            </div>
            <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
              {metrics.uniqueContentTypes}
            </div>
          </div>

          <div className="rounded-[28px] bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                {content.kpiLatestRunLabel}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  history
                </span>
              </span>
            </div>
            <div className="font-mono text-lg font-semibold tabular-nums text-on-surface">
              {metrics.latestStrategyDate}
            </div>
          </div>
        </section>

        {/* Channel Config Status Strip */}
        <section className="rounded-2xl bg-surface-container p-5 border border-outline-variant/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {channelConfigsLabel}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {channelConfigsCountText} · {content.channelSectionSubtitle}
            </p>
          </div>
        </section>

        {/* Strategy History Table Slot */}
        <section className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.historySectionEyebrow}
            </span>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {content.historySectionTitle}
            </h2>
          </div>
          {strategyHistorySlot}
        </section>

        {/* Strategy Execution Pillars */}
        <section className="rounded-[28px] bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.pillarsTitle}
            </h2>
            <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs text-on-surface-variant">
              {content.pillarsBadge}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="flex flex-col gap-2.5 rounded-2xl bg-surface-container-high p-4"
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENT_CLASSES[pillar.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {pillar.icon}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-on-surface">{pillar.title}</h3>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
