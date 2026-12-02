'use client';

import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U25GoldenVariantProps } from './u25-golden-desk-dark';

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

export function U25GoldenMobLight({
  content,
  enrollmentSlot,
}: U25GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U25_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-24">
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
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-on-primary hover:bg-primary/90 transition-colors"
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

        {/* Signature Primary-Container Summary Banner (Mob Light topology) */}
        <section
          aria-label={content.summaryBannerTitle}
          className="flex items-center justify-between gap-3 rounded-2xl bg-primary-container p-4 text-on-primary-container shadow-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                trending_up
              </span>
            </div>
            <div className="min-w-0">
              <div className="truncate font-headline text-sm font-semibold">
                {content.summaryBannerTitle}
              </div>
              <div className="truncate text-xs opacity-85">
                {content.summaryBannerSubtitle}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-[11px] opacity-85">
              {content.summaryBannerMetricLabel}
            </div>
            <div className="font-headline text-base font-semibold tabular-nums">
              {content.summaryBannerMetricValue}
            </div>
          </div>
        </section>

        {/* Primary Interactive Affiliate Invitation Enrollment Slot */}
        <section
          aria-label={content.enrollmentSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant/25 pb-3">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.enrollmentSectionTitle}
            </h2>
            <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-primary-container">
              {content.enrollmentStatusBadge}
            </span>
          </div>
          <div className="w-full text-on-surface">{enrollmentSlot}</div>
        </section>

        {/* Compact Executive Ivory Program Cards */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.highlightsTitle}
            </h2>
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] text-on-primary-container">
              {content.highlightsBadge}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {content.highlights.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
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
                  <span
                    className={`shrink-0 font-mono text-xs font-medium ${ACCENT_TEXT_CLASSES[item.accent]}`}
                  >
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {item.description}
                </p>
                <div className="flex items-center justify-between gap-2 border-t border-surface-container pt-2.5 text-xs">
                  <span className="rounded-md bg-surface-container px-2.5 py-1 text-on-surface-variant">
                    {item.metaLabel}
                  </span>
                  <span className="font-mono font-medium text-on-surface">
                    {item.metaValue}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Compact Ivory Compliance Policy Stack */}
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
