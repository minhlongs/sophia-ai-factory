'use client';

import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U25GoldenVariantProps } from './u25-golden-desk-dark';

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U25GoldenMobDark({
  content,
  enrollmentSlot,
}: U25GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U25_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-24">
        {/* Mobile Dark Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-tertiary">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  verified
                </span>
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Link
                href={content.backHref}
                className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backLabel}
              </Link>
              <Link
                href={content.secondaryCtaHref}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-surface-container px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <span>{content.secondaryCtaLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact 2x2 Mobile KPI Grid */}
        <section
          aria-label={content.title}
          className="grid grid-cols-2 gap-3"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col gap-2 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between gap-1 text-on-surface-variant">
                <span className="truncate text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <span className="font-headline text-lg font-semibold tabular-nums text-on-surface">
                {kpi.value}
              </span>
              <span className={`truncate font-mono text-[11px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                {kpi.delta}
              </span>
            </div>
          ))}
        </section>

        {/* Primary Interactive Affiliate Invitation Enrollment Slot */}
        <section
          aria-label={content.enrollmentSectionTitle}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant/15 pb-3">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.enrollmentSectionTitle}
            </h2>
            <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] text-on-primary-container">
              {content.enrollmentStatusBadge}
            </span>
          </div>
          <div className="w-full">{enrollmentSlot}</div>
        </section>

        {/* Stacked Mobile Program Benefit Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.highlightsTitle}
            </h2>
            <span className="font-mono text-xs text-tertiary">
              {content.highlightsBadge}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {content.highlights.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-headline text-sm font-semibold text-on-surface">
                        {item.title}
                      </h3>
                      <p className="truncate text-xs text-on-surface-variant">
                        {item.category}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary-container/30 px-2.5 py-1 font-mono text-[11px] text-on-secondary-container">
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {item.description}
                </p>
                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/15 pt-2.5 text-[11px]">
                  <span className="rounded bg-surface-container-high px-2 py-0.5 text-on-surface-variant">
                    {item.metaLabel}
                  </span>
                  <span className="font-mono font-medium text-tertiary">
                    {item.metaValue}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Compact Compliance Policy Stack */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.policyTitle}
            </h2>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.policyPillars.map((pillar) => (
              <div
                key={pillar.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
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
