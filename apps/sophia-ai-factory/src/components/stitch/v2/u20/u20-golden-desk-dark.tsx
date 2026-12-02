'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U20Content } from './u20-contract';

export interface U20GoldenVariantProps {
  content: U20Content;
  provenanceSlot: ReactNode;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

const ACCENT_BAR_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U20GoldenDeskDark({
  content,
  provenanceSlot,
}: U20GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U20_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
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
                <span className="inline-flex items-center rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* 3-Column Live Provenance Telemetry Strip */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl bg-surface-container p-5 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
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
                <p className="font-mono text-xs text-on-surface-variant">{kpi.footnote}</p>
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

        {/* Primary Interactive Provenance Tracer Slot */}
        <section
          aria-label={content.traceSectionTitle}
          className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
        >
          {provenanceSlot}
        </section>

        {/* 3-Column Recent Workspace Lineage Feed */}
        <section className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.recentTitle}
            </h2>
            <span className="rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs text-on-surface-variant">
              {content.recentCountBadge}
            </span>
          </div>

          {content.recentRecords.length === 0 ? (
            <p className="rounded-xl bg-surface-container-low px-4 py-6 text-center text-sm text-on-surface-variant">
              {content.recentEmptyMessage}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {content.recentRecords.map((rec) => (
                <article
                  key={rec.id}
                  className="flex flex-col justify-between gap-3 rounded-xl bg-surface-container-high p-4 border border-outline-variant/15"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-medium text-primary">
                      {rec.actionLabel}
                    </span>
                    <span className="font-mono text-xs text-on-surface-variant">
                      {rec.actorLabel}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="truncate font-mono text-sm font-medium text-on-surface">
                      {rec.assetId}
                    </p>
                    <p className="truncate font-mono text-xs text-on-surface-variant">
                      {rec.id}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-outline-variant/15 pt-2.5 text-xs text-on-surface-variant">
                    <span className="truncate font-mono">{rec.modelLabel}</span>
                    <span className="shrink-0 font-mono">{rec.formattedDate}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Bottom 3-Column Provenance Guarantees */}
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
                className="flex flex-col gap-2.5 rounded-xl bg-surface-container-high p-4"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[pillar.accent]}`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {pillar.icon}
                    </span>
                  </div>
                  <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs text-on-surface-variant">
                    {pillar.badge}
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
