'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U21Content, U21RecentActivityItem } from './u21-contract';

export interface U21GoldenVariantProps {
  content: U21Content;
  workflowSlot: ReactNode;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

const ACCENT_BAR_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary',
  tertiary: 'bg-tertiary',
  secondary: 'bg-secondary',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'text-primary',
  tertiary: 'text-tertiary',
  secondary: 'text-secondary',
};

const STATUS_PILL_CLASSES: Record<U21RecentActivityItem['statusTone'], string> = {
  completed: 'bg-tertiary/15 text-tertiary',
  active: 'bg-primary/15 text-primary',
  failed: 'bg-error/15 text-error',
  pending: 'bg-secondary/15 text-secondary',
};

export function U21GoldenDeskDark({
  content,
  workflowSlot,
}: U21GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U21_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Studio Pipeline Hero Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.pageTitle}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">
                {content.pageSubtitle}
              </p>
            </div>
          </div>
        </section>

        {/* 4-Card Live Workspace Telemetry Strip */}
        <section
          aria-label={content.pageTitle}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-2xl bg-surface-container p-5 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[20px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                    {kpi.value}
                  </span>
                  <span className={`font-mono text-xs ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                    {kpi.delta}
                  </span>
                </div>
                <p className="truncate font-mono text-xs text-on-surface-variant">
                  {kpi.footnote}
                </p>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className={`h-full rounded-full ${ACCENT_BAR_CLASSES[kpi.accent]}`}
                  style={{ width: `${kpi.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Asymmetric 12-Column Studio Pipeline Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Rail: Target Output Formats */}
          <section className="lg:col-span-5 xl:col-span-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/15 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[20px] text-secondary"
                  aria-hidden="true"
                >
                  layers
                </span>
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.formatsTitle}
                </h2>
              </div>
              <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-on-surface-variant">
                {content.formatsBadge}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {content.formats.map((fmt) => (
                <div
                  key={fmt.id}
                  className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/10"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_ICON_CLASSES[fmt.accent]}`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {fmt.icon}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-on-surface">
                        {fmt.title}
                      </span>
                      <span className="shrink-0 rounded-full bg-surface-container-high px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                        {fmt.ratio}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-on-surface-variant">
                      {fmt.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right Workspace: Interactive Repurpose Workflow Slot + Recent Activity */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
            <section
              aria-label={content.workflowSectionTitle}
              className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.workflowSectionTitle}
                </h2>
                <span className="rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs text-on-surface-variant">
                  {content.workflowSectionBadge}
                </span>
              </div>
              {workflowSlot}
            </section>

            <section className="rounded-[28px] bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-base font-semibold text-on-surface">
                  {content.recentTitle}
                </h2>
                <span className="font-mono text-xs text-on-surface-variant">{content.recentItems.length}</span>
              </div>
              {content.recentItems.length === 0 ? (
                <p className="py-4 text-sm text-on-surface-variant">{content.recentEmptyLabel}</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {content.recentItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container-high px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_PILL_CLASSES[item.statusTone]}`}>
                          {item.statusLabel}
                        </span>
                        <span className="truncate font-mono text-xs text-on-surface">{item.sourceVideoId}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs text-on-surface-variant">
                        <span>{item.formattedDate}</span>
                        <span>{item.shortId}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
