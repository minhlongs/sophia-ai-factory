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
  embeddedInShell?: boolean;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function U13DeskDarkSidebar({
  content,
  channelConfigsLabel,
  channelConfigsCountText,
  totalStrategies,
}: {
  content: U13Content;
  channelConfigsLabel: string;
  channelConfigsCountText: string;
  totalStrategies: number;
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
            <span className="font-mono text-[10px] uppercase tracking-wider">{channelConfigsLabel}</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              expand_more
            </span>
          </div>
          <div className="text-xs font-medium text-on-surface truncate flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-secondary shrink-0" aria-hidden="true" />
            <span className="truncate">{channelConfigsCountText}</span>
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
              <span className="font-mono text-[10px] text-on-surface-variant truncate">
                {totalStrategies} {content.kpiStrategiesLabel}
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

function U13DeskDarkTopbar({ content }: { content: U13Content }) {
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

function U13DeskDarkKpiRow({ content, metrics }: { content: U13Content; metrics: U13Metrics }) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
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

      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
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

      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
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

      <div className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20 flex flex-col justify-between gap-3">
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
  );
}

export function U13GoldenDeskDark({
  content,
  title,
  subtitle,
  channelConfigsLabel,
  channelConfigsCountText,
  metrics,
  triggerSlot,
  strategyHistorySlot,
  embeddedInShell = false,
}: U13GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-body text-on-surface antialiased w-full'
          : 'bg-surface font-body text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U13_DESK_DARK"
    >
      {/* Fixed 288px Left Sidebar (Approved USER_U13_DESK_DARK Shell) */}
      {!embeddedInShell && (
        <U13DeskDarkSidebar
          content={content}
          channelConfigsLabel={channelConfigsLabel}
          channelConfigsCountText={channelConfigsCountText}
          totalStrategies={metrics.totalStrategies}
        />
      )}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-72'}>
        {/* Fixed 64px Topbar */}
        {!embeddedInShell && <U13DeskDarkTopbar content={content} />}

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
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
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
        <U13DeskDarkKpiRow content={content} metrics={metrics} />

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
        <section className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4">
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
        <section className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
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
        </BodyTag>
      </div>
    </div>
  );
}
