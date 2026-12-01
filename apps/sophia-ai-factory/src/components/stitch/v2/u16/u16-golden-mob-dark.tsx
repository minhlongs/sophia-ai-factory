'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U16GoldenVariantProps } from './u16-golden-desk-dark';

export function U16GoldenMobDark({
  content,
  title,
  subtitle,
  scriptListSlot,
  scriptViewerSlot,
  metrics,
}: U16GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U16_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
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
              <span className="font-mono text-base font-semibold tabular-nums text-primary">
                {metrics.totalScripts}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant truncate">
                {content.kpiWordCountLabel}
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-tertiary">
                {metrics.selectedWordCount}
              </span>
            </div>
            <div className="rounded-xl bg-surface-container-high p-3 flex flex-col gap-0.5">
              <span className="text-[11px] text-on-surface-variant truncate">
                {content.kpiSectionsLabel}
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-secondary">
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
    </div>
  );
}
