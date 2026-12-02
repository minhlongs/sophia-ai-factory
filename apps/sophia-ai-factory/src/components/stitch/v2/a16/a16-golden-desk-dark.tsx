'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA16Integer,
  formatA16UsdFromCents,
  resolveA16OverallStatus,
  type A16Content,
  type A16Telemetry,
} from './a16-contract';

export interface A16GoldenVariantProps {
  content: A16Content;
  telemetry: A16Telemetry;
  dealsSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkReadinessRow({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container border border-outline-variant/15 text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                hub
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.readinessPipelineTitle}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {content.readinessPipelineSubtitle}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary/10 border border-secondary/20 px-3 py-1 font-mono text-xs text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
            <span>{formatA16Integer(telemetry.totalDeals, content.locale)}</span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15">
          <div className="flex flex-col">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.tierHotLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-bold text-tertiary tabular-nums">
              {formatA16Integer(telemetry.hotDeals, content.locale)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.tierWarmLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-bold text-secondary tabular-nums">
              {formatA16Integer(telemetry.warmDeals, content.locale)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.tierColdLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-bold text-on-surface tabular-nums">
              {formatA16Integer(telemetry.coldDeals, content.locale)}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container-low border border-outline-variant/15 text-secondary">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                handshake
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.readinessEnablementTitle}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {content.readinessEnablementSubtitle}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-container border border-outline-variant/20 px-3 py-1 font-mono text-xs text-on-primary-container">
            <span>{content.wonDealsLabel}: {formatA16Integer(telemetry.wonDeals, content.locale)}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15">
          <div className="flex flex-col">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.proposalsReadyLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-bold text-on-surface tabular-nums">
              {formatA16Integer(telemetry.proposalsReadyCount, content.locale)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.activeSandboxesLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-bold text-secondary tabular-nums">
              {formatA16Integer(telemetry.activeSandboxCount, content.locale)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function DeskDarkTelemetryGrid({
  content,
  telemetry,
}: {
  content: A16Content;
  telemetry: A16Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricValueLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            payments
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA16UsdFromCents(telemetry.totalEstimatedValueCents, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalDeals > 0
              ? content.metricValueDetailActive
              : content.metricValueDetailEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricDealsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            business_center
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA16Integer(telemetry.totalDeals, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalDeals > 0
              ? `${content.metricDealsWonPrefix} ${formatA16Integer(telemetry.wonDeals, content.locale)}`
              : content.metricDealsDetailEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricHotLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            local_fire_department
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-tertiary tabular-nums">
            {formatA16Integer(telemetry.hotDeals, content.locale)}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.hotDeals > 0 || telemetry.warmDeals > 0
              ? `${content.metricHotWarmPrefix} ${formatA16Integer(telemetry.warmDeals, content.locale)}`
              : content.metricHotDetailEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricScoreLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            analytics
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-secondary tabular-nums">
            {formatA16Integer(telemetry.avgBantScore, content.locale)}/100
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalDeals > 0
              ? content.metricScoreDetailActive
              : content.metricScoreDetailEmpty}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkBottomSection({ content }: { content: A16Content }) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
      <section
        aria-label={content.safeguardsTitle}
        className="xl:col-span-2 flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.safeguardsTitle}
            </h2>
            <p className="mt-1 font-body text-xs text-on-surface-variant">
              {content.safeguardsSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {content.safeguards.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-2.5 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <div>
                <p className="font-headline text-sm font-semibold text-on-surface">{item.title}</p>
                <p className="mt-1 font-body text-xs text-on-surface-variant">{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <nav
        aria-label={content.quickNavTitle}
        className="flex flex-col gap-3 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
      >
        <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
          {content.quickNavTitle}
        </h2>
        <div className="flex flex-col gap-2">
          {content.quickNavItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                  {nav.icon}
                </span>
                <span>{nav.label}</span>
              </span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          ))}
        </div>
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
      </nav>
    </div>
  );
}

export function A16GoldenDeskDark({
  content,
  telemetry,
  dealsSlot,
}: A16GoldenVariantProps) {
  const status = resolveA16OverallStatus(content, telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A16_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
        {/* Cinema Dark Room Hero Header */}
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
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={
                    status.isError
                      ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3.5 py-1.5 border border-error/30 font-mono text-xs font-semibold text-on-error-container'
                      : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary'
                  }
                >
                  <span
                    className={
                      status.isError
                        ? 'h-2 w-2 rounded-full bg-on-error-container'
                        : 'h-2 w-2 rounded-full bg-secondary'
                    }
                    aria-hidden="true"
                  />
                  <span>{status.truthLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                    verified_user
                  </span>
                  <span>{status.label}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Governance Boundary Banner */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-tertiary/30 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-tertiary/10 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tertiary/15 border border-tertiary/30 text-tertiary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                gavel
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-tertiary">
                  {content.policyBannerEyebrow}
                </span>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">
                  {content.policyBadge}
                </span>
              </div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.policyBannerTitle}
              </h2>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.policyBannerDescription}
              </p>
            </div>
          </div>
          <div className="relative z-10 shrink-0 rounded-2xl bg-surface-container-lowest px-4 py-2.5 border border-outline-variant/20">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              {content.adminScopeLabel}
            </span>
            <span className="mt-0.5 block max-w-[200px] truncate font-mono text-xs font-semibold text-on-surface">
              {telemetry.adminId}
            </span>
          </div>
        </section>

        {/* Conditional Real Load Error Alert */}
        {telemetry.hasLoadError && (
          <div
            role="alert"
            className="rounded-[28px] bg-surface-container-low border border-error/35 p-6 flex items-start gap-4"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-error-container text-on-error-container">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                warning
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="inline-flex w-fit items-center rounded-full bg-error-container px-2.5 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-on-error-container">
                {content.loadErrorEyebrow}
              </span>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.loadErrorTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.loadErrorDescription}
              </p>
            </div>
          </div>
        )}

        {/* 2-Card Operational Readiness Row (A16 Desk Dark Topology) */}
        <DeskDarkReadinessRow content={content} telemetry={telemetry} />

        {/* 4-Card Cinema Dark Telemetry Grid */}
        <DeskDarkTelemetryGrid content={content} telemetry={telemetry} />

        {/* Primary Interactive Enterprise Deals Slot */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-secondary">
              {content.workspaceSectionEyebrow}
            </span>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {content.workspaceSectionTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.workspaceSectionSubtitle}
            </p>
          </div>
          <div>{dealsSlot}</div>
        </section>

        {/* Bottom Governance Safeguards & Admin Quick Navigation */}
        <DeskDarkBottomSection content={content} />
      </div>
    </div>
  );
}
