'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U16GoldenVariantProps } from './u16-golden-desk-dark';

function U16MobDarkHeader({
  content,
  totalScripts,
}: {
  content: U16GoldenVariantProps['content'];
  totalScripts: number;
}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
      <div className="h-16 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="text-lg font-bold text-primary tracking-tight">
            {content.brandShortName}
          </Link>
          <div className="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-full font-mono text-[11px] text-tertiary tabular-nums">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              bolt
            </span>
            <span>{totalScripts}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg font-mono text-xs uppercase">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              language
            </span>
            <span>{content.locale}</span>
          </span>
          <Link
            href="/dashboard/settings"
            aria-label={content.defaultUserName}
            className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U16GoldenMobDark({
  content,
  title,
  subtitle,
  scriptListSlot,
  scriptViewerSlot,
  metrics,
  embeddedInShell = false,
}: U16GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full' : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'}
      data-stitch-variant="U16_MOB_DARK"
    >
      {/* Fixed 64px Mobile Dark Header (USER_U16_MOB_DARK.html) */}
      {!embeddedInShell && <U16MobDarkHeader content={content} totalScripts={metrics.totalScripts} />}

      <BodyTag
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-1'
            : 'flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-1'
        }
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        {/* Mobile Dark Studio Header */}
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

            <Link
              href="/dashboard/youtube/calendar"
              className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-4 py-3 text-sm font-semibold text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors"
            >
              <span>{content.primaryActionLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Compact 3-Metric Dark Strip */}
        <section className="rounded-2xl bg-surface-container p-4 border border-outline-variant/15 flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant truncate">
                {content.kpiTotalScriptsLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-primary">
                {metrics.totalScripts}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant truncate">
                {content.kpiWordCountLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-tertiary">
                {metrics.selectedWordCount}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant truncate">
                {content.kpiSectionsLabel}
              </span>
              <span className="font-sans text-base font-bold tabular-nums text-secondary">
                {metrics.selectedSectionCount}/{metrics.totalSections}
              </span>
            </div>
          </div>
        </section>

        {/* Script Library Card */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.scriptLibraryTitle}
            </h2>
            <span className="font-mono text-xs tabular-nums text-primary">
              {metrics.totalScripts}
            </span>
          </div>
          {scriptListSlot}
        </section>

        {/* Active Script Viewer Card */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.activeScriptLabel}
            </span>
            {metrics.hasSelectedScript ? (
              <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">
                {metrics.selectedStatus}
              </span>
            ) : null}
          </div>
          {scriptViewerSlot}
        </section>

        {/* Bottom Studio Telemetry Strip */}
        <section className="rounded-2xl bg-surface-container-high p-4 border border-outline-variant/20 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2.5 text-xs">
            <span className="font-mono text-on-surface">
              {metrics.selectedWordCount} {content.wordsUnit}
            </span>
            <span className="font-mono text-on-surface-variant">
              {content.durationLabel}: {metrics.selectedDuration}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>
              {content.toneLabel}: <strong className="text-on-surface">{metrics.selectedTone}</strong>
            </span>
            <span>
              {content.pacingLabel}: <strong className="text-on-surface">{metrics.selectedPacing}</strong>
            </span>
          </div>
        </section>
        </div>
      </BodyTag>

      {/* Fixed 80px Bottom Tab Bar (USER_U16_MOB_DARK.html — 7 items) */}
      {!embeddedInShell && (
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)] border-t border-outline-variant/15 overflow-x-auto pb-safe"
        >
          <div className="flex justify-around items-center h-20 px-4 min-w-max gap-2">
            {content.mobDarkNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl bg-primary-container/20 text-primary font-bold transition-all'
                    : 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all'
                }
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-mono text-[11px] truncate max-w-[54px]">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
