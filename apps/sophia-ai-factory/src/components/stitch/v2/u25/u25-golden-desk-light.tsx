'use client';

import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link } from '@/navigation';
import type { U25GoldenVariantProps } from './u25-golden-desk-dark';

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

function DeskLightPolicySection({
  content,
}: {
  content: U25GoldenVariantProps['content'];
}) {
  return (
    <section className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              verified_user
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.policyBadge}
            </span>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {content.policyTitle}
            </h2>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-4 py-2 font-mono text-xs text-on-surface-variant">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          <span>{content.statusLabel}</span>
        </div>
      </div>
      <p className="max-w-4xl text-sm text-on-surface-variant">
        {content.policySubtitle}
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {content.policyPillars.map((pillar) => (
          <div
            key={pillar.id}
            className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-4"
          >
            <span
              className={`material-symbols-outlined text-[20px] mt-0.5 shrink-0 ${ACCENT_TEXT_CLASSES[pillar.accent]}`}
              aria-hidden="true"
            >
              {pillar.icon}
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-on-surface">{pillar.title}</h3>
              <p className="text-xs leading-relaxed text-on-surface-variant">
                {pillar.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function DeskLightHighlightsSection({
  content,
}: {
  content: U25GoldenVariantProps['content'];
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-base font-semibold text-on-surface">
          {content.highlightsTitle}
        </h2>
        <span className="rounded-full bg-surface-container-low px-3 py-1 font-mono text-xs text-on-surface-variant border border-outline-variant/25">
          {content.highlightsBadge}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {content.highlights.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${ACCENT_ICON_CLASSES[item.accent]}`}
                >
                  {item.category}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-primary">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    verified
                  </span>
                  {item.badge}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  {item.description}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-4">
              <div className="min-w-0">
                <div className="font-mono text-[11px] uppercase text-on-surface-variant">
                  {item.metaLabel}
                </div>
                <div className={`text-sm font-semibold ${ACCENT_TEXT_CLASSES[item.accent]}`}>
                  {item.metaValue}
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-[20px] shrink-0 ${ACCENT_TEXT_CLASSES[item.accent]}`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function U25GoldenDeskLight({
  content,
  enrollmentSlot,
}: U25GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U25_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24">
        {/* Executive Studio Ivory Breadcrumb & Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={content.backHref}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backLabel}
                </Link>
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 font-mono text-xs text-on-surface-variant"
                >
                  <span>{content.breadcrumbRoot}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-primary">
                    {content.breadcrumbCurrent}
                  </span>
                </nav>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1.5 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
                <Link
                  href={content.secondaryCtaHref}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary/90 transition-colors"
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

        {/* 4-Column Executive Ivory KPI Strip */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${ACCENT_ICON_CLASSES[kpi.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                  {kpi.value}
                </span>
                <span className={`font-mono text-xs font-medium ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                  {kpi.delta}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">{kpi.footnote}</p>
            </div>
          ))}
        </section>

        {/* Integrity Policy Notice Bar (Desk Light signature strip) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-r-xl border-l-4 border-tertiary bg-tertiary-container/30 px-5 py-3.5 text-sm text-on-surface">
          <div className="flex items-center gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-tertiary shrink-0"
              aria-hidden="true"
            >
              verified_user
            </span>
            <p className="text-xs sm:text-sm">
              <strong className="font-semibold">{content.policyNoticeLabel}</strong>{' '}
              {content.policyNoticeBody}
            </p>
          </div>
          <span className="rounded-full bg-surface-container-lowest px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-wider text-tertiary border border-outline-variant/30">
            {content.policyNoticeBadge}
          </span>
        </div>

        {/* Primary Interactive Affiliate Invitation Enrollment Slot */}
        <section
          aria-label={content.enrollmentSectionTitle}
          className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/25 pb-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.enrollmentSectionTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.enrollmentSectionSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium text-on-primary-container">
              {content.enrollmentStatusBadge}
            </span>
          </div>
          <div className="w-full text-on-surface">{enrollmentSlot}</div>
        </section>

        {/* 3-Column Executive Ivory Program Highlights */}
        <DeskLightHighlightsSection content={content} />

        {/* Executive Ivory Governance & Trust Section */}
        <DeskLightPolicySection content={content} />

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/25 pt-4 text-xs text-on-surface-variant">
          <span>{content.footerNote}</span>
          <span className="font-mono text-primary">{content.policyNoticeBadge}</span>
        </footer>
      </div>
    </div>
  );
}
