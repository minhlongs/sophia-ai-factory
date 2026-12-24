'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U16GoldenVariantProps } from './u16-golden-desk-dark';

export function U16GoldenMobLight({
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
      className={
        embeddedInShell
          ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full'
          : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'
      }
      data-stitch-variant="U16_MOB_LIGHT"
    >
      {/* Fixed 64px Mobile Light Header (USER_U16_MOB_LIGHT.html) */}
      {!embeddedInShell && (
        <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/15">
          <div className="h-16 px-6 flex items-center justify-between">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
                  smart_toy
                </span>
              </div>
              <span className="text-lg font-medium text-on-surface">{content.brandName}</span>
            </Link>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant tabular-nums">
                <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                  bolt
                </span>
                <span>{metrics.totalScripts}</span>
              </div>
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
      )}

      <BodyTag
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-grow'
            : 'flex flex-col relative w-full px-4 pt-20 pb-28 bg-surface flex-grow'
        }
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        {/* Executive Ivory Mobile Header (Inline Back + Compact Right CTA) */}
        <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/dashboard/youtube"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-surface-container px-3 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToYoutubeLabel}
            </Link>
            <Link
              href="/dashboard/youtube/calendar"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-on-primary shadow-sm hover:bg-primary/90 transition-colors"
            >
              <span>{content.mobilePrimaryActionLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
              {content.eyebrow}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
              {content.statusLabel}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
              {title}
            </h1>
            <p className="text-sm text-on-surface-variant">{subtitle}</p>
          </div>
        </section>

        {/* Soft Ivory Summary Pill Bar */}
        <section className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-container p-2">
          <div className="rounded-xl bg-surface-container-lowest p-3 text-center shadow-sm">
            <span className="block text-[11px] text-on-surface-variant truncate">
              {content.kpiTotalScriptsLabel}
            </span>
            <span className="mt-0.5 block font-mono text-base font-bold tabular-nums text-primary">
              {metrics.totalScripts}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-lowest p-3 text-center shadow-sm">
            <span className="block text-[11px] text-on-surface-variant truncate">
              {content.kpiWordCountLabel}
            </span>
            <span className="mt-0.5 block font-mono text-base font-bold tabular-nums text-on-surface">
              {metrics.selectedWordCount}
            </span>
          </div>
          <div className="rounded-xl bg-surface-container-lowest p-3 text-center shadow-sm">
            <span className="block text-[11px] text-on-surface-variant truncate">
              {content.kpiSectionsLabel}
            </span>
            <span className="mt-0.5 block font-mono text-base font-bold tabular-nums text-secondary">
              {metrics.selectedSectionCount}/{metrics.totalSections}
            </span>
          </div>
        </section>

        {/* Viewer-First Ivory Card (Distinct Mobile Light Flow) */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.activeScriptLabel}
            </span>
            <span className="font-mono text-xs tabular-nums text-on-surface-variant">
              {metrics.selectedDuration}
            </span>
          </div>
          {scriptViewerSlot}
        </section>

        {/* Script Library Ivory Card */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.scriptLibraryTitle}
            </h2>
            <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs tabular-nums text-on-surface-variant">
              {metrics.totalScripts}
            </span>
          </div>
          {scriptListSlot}
        </section>

        {/* Compact Telemetry Footer Card */}
        <section className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-on-surface-variant">{content.toneLabel}</span>
            <span className="font-medium text-on-surface">{metrics.selectedTone}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-on-surface-variant">{content.pacingLabel}</span>
            <span className="font-medium text-on-surface">{metrics.selectedPacing}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-on-surface-variant">{content.kpiLatestDateLabel}</span>
            <span className="font-mono tabular-nums text-on-surface">{metrics.latestScriptDate}</span>
          </div>
        </section>
        </div>
      </BodyTag>

      {/* Fixed 80px Bottom Tab Bar (USER_U16_MOB_LIGHT.html — 6 items) */}
      {!embeddedInShell && (
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/15 pb-safe"
        >
          <div className="flex justify-around items-center h-20 px-1">
            {content.mobLightNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl bg-primary-container text-on-primary-container font-medium transition-all'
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
