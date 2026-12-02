'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U25Content } from './u25-contract';

export interface U25GoldenVariantProps {
  content: U25Content;
  enrollmentSlot: ReactNode;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

const ACCENT_BADGE_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkPolicySection({ content }: { content: U25Content }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/15 pb-5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary/10 text-secondary">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              verified_user
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-xs uppercase tracking-wider text-secondary">
              {content.policyBadge}
            </span>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {content.policyTitle}
            </h2>
            <p className="text-xs text-on-surface-variant">{content.policySubtitle}</p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3.5 py-2 font-mono text-xs text-on-surface border border-outline-variant/15">
          <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
          <span>{content.policyNoticeBadge}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {content.policyPillars.map((pillar) => (
          <div
            key={pillar.id}
            className="flex flex-col gap-2.5 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[pillar.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {pillar.icon}
                </span>
              </div>
              <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-on-surface-variant">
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
  );
}

export function U25GoldenDeskDark({
  content,
  enrollmentSlot,
}: U25GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U25_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={content.backHref}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span>{content.statusLabel}</span>
                </div>
                <Link
                  href={content.secondaryCtaHref}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                >
                  <span>{content.secondaryCtaLabel}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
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

        {/* 4-Column Partner Program Telemetry Strip */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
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
              <div className="flex items-baseline gap-2">
                <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className={`font-mono text-xs ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                  {kpi.delta}
                </span>
              </div>
              <div className="border-t border-outline-variant/15 pt-3 text-xs text-on-surface-variant">
                {kpi.footnote}
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Affiliate Invitation Enrollment Slot */}
        <section
          aria-label={content.enrollmentSectionTitle}
          className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/15 pb-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.enrollmentSectionTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.enrollmentSectionSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs text-on-primary-container">
              {content.enrollmentStatusBadge}
            </span>
          </div>
          <div className="w-full">{enrollmentSlot}</div>
        </section>

        {/* 3-Column Partner Program Highlights */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.highlightsTitle}
            </h2>
            <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant">
              {content.highlightsBadge}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {content.highlights.map((item) => (
              <article
                key={item.id}
                className="relative flex flex-col justify-between gap-5 overflow-hidden rounded-[28px] bg-surface-container p-6 border border-outline-variant/15"
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-medium uppercase tracking-wider text-secondary">
                        {item.category}
                      </span>
                      <h3 className="font-headline text-base font-semibold text-on-surface">
                        {item.title}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium uppercase ${ACCENT_BADGE_CLASSES[item.accent]}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-surface-container-high px-3.5 py-2.5 text-xs text-on-surface border border-outline-variant/15">
                    <span
                      className={`material-symbols-outlined text-[16px] shrink-0 ${ACCENT_TEXT_CLASSES[item.accent]}`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-medium">{item.rateLabel}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-on-surface-variant">
                    {item.description}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-outline-variant/15 pt-4 text-xs text-on-surface-variant">
                  <span>{item.metaLabel}</span>
                  <span className="font-mono font-medium text-on-surface">
                    {item.metaValue}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Compliance & No Synthetic Revenue Policy Section */}
        <DeskDarkPolicySection content={content} />

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/15 pt-4 text-xs text-on-surface-variant">
          <span>{content.footerNote}</span>
          <span className="font-mono text-secondary">{content.policyNoticeBadge}</span>
        </footer>
      </div>
    </div>
  );
}
