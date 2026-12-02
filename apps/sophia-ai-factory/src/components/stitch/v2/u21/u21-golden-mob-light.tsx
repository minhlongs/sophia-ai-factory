'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U21RecentActivityItem } from './u21-contract';
import type { U21GoldenVariantProps } from './u21-golden-desk-dark';

const ACCENT_TEXT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'text-primary',
  tertiary: 'text-tertiary',
  secondary: 'text-secondary',
};

const STATUS_PILL_CLASSES: Record<U21RecentActivityItem['statusTone'], string> = {
  completed: 'bg-tertiary-container text-on-tertiary-container',
  active: 'bg-primary-container text-on-primary-container',
  failed: 'bg-error-container text-on-error-container',
  pending: 'bg-secondary-container text-on-secondary-container',
};

export function U21GoldenMobLight({
  content,
  workflowSlot,
}: U21GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U21_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Executive Studio Ivory Mobile Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToDashboardLabel}
            </Link>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.pageTitle}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.pageSubtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact 2x2 Ivory Telemetry Grid */}
        <section
          aria-label={content.pageTitle}
          className="grid grid-cols-2 gap-3"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col gap-2 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="truncate text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-headline text-xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className={`font-mono text-[11px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                  {kpi.delta}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Repurpose Workflow Slot */}
        <section
          aria-label={content.workflowSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          {workflowSlot}
        </section>

        {/* 2-Column Output Format Tiles (Mob Light Grid Topology) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.formatsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.formatsBadge}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {content.formats.map((fmt) => (
              <div
                key={fmt.id}
                className="flex flex-col gap-2 rounded-2xl bg-surface-container-lowest p-3.5 border border-outline-variant/30 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {fmt.icon}
                    </span>
                  </div>
                  <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                    {fmt.ratio}
                  </span>
                </div>
                <span className="text-sm font-semibold text-on-surface">{fmt.title}</span>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {fmt.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activity Ivory Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.recentTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.recentItems.length}
            </span>
          </div>
          {content.recentItems.length === 0 ? (
            <p className="rounded-2xl bg-surface-container-lowest p-4 text-xs text-on-surface-variant border border-outline-variant/30 shadow-sm">
              {content.recentEmptyLabel}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {content.recentItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_PILL_CLASSES[item.statusTone]}`}
                    >
                      {item.statusLabel}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {item.shortId}
                    </span>
                  </div>
                  <span className="truncate font-mono text-xs text-on-surface">
                    {item.sourceVideoId}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant">
                    {item.formattedDate}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
