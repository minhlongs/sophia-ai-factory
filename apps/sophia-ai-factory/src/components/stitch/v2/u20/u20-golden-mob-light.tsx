'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U20GoldenVariantProps } from './u20-golden-desk-dark';

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U20GoldenMobLight({
  content,
  provenanceSlot,
}: U20GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U20_MOB_LIGHT"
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
              <span className="font-mono text-[11px] text-on-surface-variant">
                {content.policyNoticeBadge}
              </span>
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
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact Executive Ivory Telemetry Cards */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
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
              <div className="flex items-baseline gap-2">
                <span className="font-headline text-xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className="font-mono text-[11px] text-primary">{kpi.delta}</span>
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Provenance Tracer Slot */}
        <section
          aria-label={content.traceSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          {provenanceSlot}
        </section>

        {/* Mobile Ivory Recent Lineage Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.recentTitle}
            </h2>
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] text-on-primary-container">
              {content.recentCountBadge}
            </span>
          </div>

          {content.recentRecords.length === 0 ? (
            <p className="rounded-2xl bg-surface-container-lowest p-4 text-center text-xs text-on-surface-variant border border-outline-variant/30 shadow-sm">
              {content.recentEmptyMessage}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {content.recentRecords.map((rec) => (
                <article
                  key={rec.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl bg-surface-container-lowest p-3.5 border border-outline-variant/30 shadow-sm"
                >
                  <span className="w-fit rounded-full bg-primary-container px-2 py-0.5 font-mono text-[11px] text-on-primary-container">
                    {rec.actionLabel}
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-on-surface">
                      {rec.assetId}
                    </p>
                    <p className="truncate font-mono text-[11px] text-on-surface-variant">
                      {rec.actorLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-surface-container px-2 py-1 font-mono text-[10px] text-on-surface-variant truncate">
                    <span className="material-symbols-outlined text-[12px] text-primary shrink-0" aria-hidden="true">
                      verified
                    </span>
                    <span className="truncate">{rec.formattedDate}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Compact Provenance Guarantees Stack */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.pillarsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.pillarsBadge}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {pillar.icon}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-on-surface">
                      {pillar.title}
                    </span>
                    <span className="rounded bg-primary-container px-1.5 py-0.5 font-mono text-[11px] text-on-primary-container">
                      {pillar.badge}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">{pillar.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
