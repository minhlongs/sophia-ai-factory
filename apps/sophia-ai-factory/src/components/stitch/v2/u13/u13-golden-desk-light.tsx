'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U13GoldenVariantProps } from './u13-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
};

function U13DeskLightSidebar({ content }: { content: U13GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed top-0 left-0 bottom-0 w-64 bg-surface-container-lowest border-r border-outline-variant/25 z-50 flex flex-col justify-between py-6 px-4">
      <div className="flex flex-col gap-6">
        <Link href="/dashboard" className="flex items-center gap-3 px-2">
          <span className="material-symbols-outlined text-primary text-2xl" aria-hidden="true">
            hub
          </span>
          <span className="text-base font-bold text-on-surface">{content.studioNavigatorTitle}</span>
        </Link>
        <nav className="flex flex-col gap-1" aria-label={content.navAriaLabel}>
          {content.deskLightNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'text-sm bg-primary-container text-on-primary-container font-bold rounded-lg px-3 py-2.5 flex items-center gap-3 transition-colors'
                  : 'text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors px-3 py-2.5 rounded-lg flex items-center gap-3'
              }
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
      <div className="px-2 font-mono text-xs text-on-surface-variant">
        <span>{content.brandName}</span>
      </div>
    </aside>
  );
}

function U13DeskLightHeader({ content }: { content: U13GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 right-0 left-64 z-40 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/20 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 px-6 flex items-center justify-between">
        <span className="text-base font-bold text-primary tracking-tight">{content.brandExecutive}</span>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-surface-container-high rounded-full p-1 text-xs font-mono">
            <span
              className={
                content.locale === 'en'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              EN
            </span>
            <span
              className={
                content.locale === 'vi'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              VI
            </span>
          </div>
          <Link
            href="/dashboard/youtube"
            className="bg-primary text-on-primary px-4 py-2 rounded-full text-xs font-semibold hover:bg-primary/90 transition-all"
          >
            {content.backToYoutubeLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

function U13DeskLightKpiRow({
  content,
  metrics,
}: {
  content: U13GoldenVariantProps['content'];
  metrics: U13GoldenVariantProps['metrics'];
}) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.kpiChannelConfigsLabel}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-fixed/50 text-primary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              tune
            </span>
          </span>
        </div>
        <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
          {metrics.channelConfigCount}
        </div>
      </div>

      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.kpiStrategiesLabel}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-secondary-fixed/50 text-secondary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              campaign
            </span>
          </span>
        </div>
        <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
          {metrics.totalStrategies}
        </div>
      </div>

      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.kpiContentTypesLabel}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-tertiary-fixed/50 text-tertiary">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              donut_large
            </span>
          </span>
        </div>
        <div className="font-headline text-3xl font-bold tabular-nums text-on-surface">
          {metrics.uniqueContentTypes}
        </div>
      </div>

      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.kpiLatestRunLabel}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-fixed/50 text-primary">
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

export function U13GoldenDeskLight({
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
      data-stitch-variant="U13_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar (Approved USER_U13_DESK_LIGHT Shell) */}
      {!embeddedInShell && <U13DeskLightSidebar content={content} />}

      {/* Fixed 64px Top Header */}
      {!embeddedInShell && <U13DeskLightHeader content={content} />}

      <BodyTag
        id={embeddedInShell ? undefined : 'main-content'}
        className={
          embeddedInShell ? 'w-full bg-surface' : 'w-full pl-64 pt-16 bg-surface min-h-screen'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-6xl flex-col gap-6'
              : 'mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-8 pb-24'
          }
        >
        {/* Executive Ivory Hero Header */}
        <section className="relative overflow-hidden rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/5 blur-3xl" />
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
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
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
        <U13DeskLightKpiRow content={content} metrics={metrics} />

        {/* Channel Config Status Strip */}
        <section className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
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
        <section className="rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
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
        <section className="rounded-3xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.pillarsTitle}
            </h2>
            <span className="rounded-full bg-surface-container px-2.5 py-1 font-mono text-xs text-on-surface-variant">
              {content.pillarsBadge}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="flex flex-col gap-2.5 rounded-2xl bg-surface-container-low p-4"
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
  );
}
