'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U13GoldenVariantProps } from './u13-golden-desk-dark';

function U13MobDarkHeader({
  totalStrategies,
  locale,
}: {
  totalStrategies: number;
  locale: string;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl pt-safe border-b border-outline-variant/15 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/dashboard" className="text-base font-bold text-primary tracking-tight shrink-0">
            SOPHIA
          </Link>
          <div className="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-full font-mono text-[11px] text-tertiary">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              bolt
            </span>
            <span className="tabular-nums">{totalStrategies}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="flex items-center gap-1 text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg font-mono text-xs">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              language
            </span>
            <span>{locale.toUpperCase()}</span>
          </span>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

export function U13GoldenMobDark({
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
      className={embeddedInShell ? 'bg-surface font-body text-on-surface antialiased flex flex-col w-full' : 'bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full'}
      data-stitch-variant="U13_MOB_DARK"
    >
      {/* Fixed Mobile Top Header (Approved USER_U13_MOB_DARK Shell) */}
      {!embeddedInShell && <U13MobDarkHeader totalStrategies={metrics.totalStrategies} locale={content.locale} />}

      <BodyTag
        id={embeddedInShell ? undefined : 'main-content'}
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-1'
            : 'flex flex-col relative w-full pt-16 pb-24 bg-surface flex-1'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-xl flex-col gap-5'
              : 'mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8'
          }
        >
        {/* Mobile Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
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

            <div className="pt-1">{triggerSlot}</div>
          </div>
        </section>

        {/* Compact KPI Summary */}
        <section className="rounded-2xl bg-surface-container p-4 border border-outline-variant/15 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface">{channelConfigsLabel}</span>
            <span className="font-mono text-xs text-on-surface-variant">
              {channelConfigsCountText}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant leading-snug">
                {content.kpiChannelConfigsLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-primary">
                {metrics.channelConfigCount}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant leading-snug">
                {content.kpiStrategiesLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-tertiary">
                {metrics.totalStrategies}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5 col-span-2">
              <span className="text-[11px] text-on-surface-variant leading-snug">
                {content.kpiContentTypesLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-secondary">
                {metrics.uniqueContentTypes}
              </span>
            </div>
          </div>
        </section>

        {/* Strategy History Slot */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.historySectionEyebrow}
            </span>
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.historySectionTitle}
            </h2>
          </div>
          <div className="overflow-x-auto">{strategyHistorySlot}</div>
        </section>

        {/* Compact Pillars */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.pillarsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.pillarsBadge}
            </span>
          </div>
          {content.pillars.map((pillar) => (
            <div
              key={pillar.id}
              className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {pillar.icon}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-semibold text-on-surface">{pillar.title}</span>
                <p className="text-xs text-on-surface-variant">{pillar.description}</p>
              </div>
            </div>
          ))}
        </section>
        </div>
      </BodyTag>

      {/* Fixed Bottom Navigation (Approved USER_U13_MOB_DARK Shell) */}
      {!embeddedInShell && (
        <nav
          aria-label={content.mobileNavAriaLabel}
          className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl border-t border-outline-variant/15 shadow-[0_-1px_8px_rgba(0,0,0,0.04)]"
        >
          <div className="flex justify-around items-center h-20 px-2">
            {content.mobDarkNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl transition-all bg-primary-container/20 text-primary font-bold'
                    : 'flex flex-col items-center justify-center gap-1 w-12 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all'
                }
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-[10px] truncate max-w-full">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
