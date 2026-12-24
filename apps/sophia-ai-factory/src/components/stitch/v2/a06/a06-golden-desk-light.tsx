'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA06AgeDays,
  formatA06Date,
  formatA06Integer,
  type A06Content,
  type A06Telemetry,
} from './a06-contract';
import type { A06GoldenVariantProps } from './a06-golden-desk-dark';

function DeskLightTelemetryGrid({
  content,
  telemetry,
}: {
  content: A06Content;
  telemetry: A06Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricActiveVersionLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-xl" aria-hidden="true">
            vpn_key
          </span>
        </div>
        <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
          {telemetry.activeVersionNumber !== null
            ? `v${formatA06Integer(telemetry.activeVersionNumber, content.locale)}`
            : '—'}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant/20 pt-4">
          <span className="truncate font-body text-xs text-on-surface-variant">
            {telemetry.activeKeyType
              ? `${content.metricActiveKeyTypePrefix} ${telemetry.activeKeyType}`
              : content.metricActiveVersionEmpty}
          </span>
          <span className="shrink-0 font-mono text-xs font-semibold text-primary">
            {formatA06AgeDays(telemetry.activeKeyAgeDays, content.locale)}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.encryptionLabel}
          </span>
          <span className="material-symbols-outlined text-secondary text-xl" aria-hidden="true">
            shield_locked
          </span>
        </div>
        <p className="font-headline text-2xl font-bold text-secondary">
          {content.encryptionValue}
        </p>
        <div className="mt-4 flex items-center gap-2 border-t border-outline-variant/20 pt-4">
          <span className="rounded-full bg-secondary-fixed px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-secondary-fixed">
            {content.policyBadge}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricVersionsLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-xl" aria-hidden="true">
            layers
          </span>
        </div>
        <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA06Integer(telemetry.totalVersionsCount, content.locale)}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant/20 pt-4">
          <span className="truncate font-body text-xs text-on-surface-variant">
            {telemetry.totalVersionsCount > 0
              ? `${content.metricVersionsRetiredPrefix} ${formatA06Integer(telemetry.retiredVersionsCount, content.locale)}`
              : content.metricVersionsEmpty}
          </span>
          <span className="shrink-0 font-mono text-xs font-semibold text-primary">
            {telemetry.activeCreatedAt
              ? formatA06Date(telemetry.activeCreatedAt, content.locale)
              : '—'}
          </span>
        </div>
      </div>

      <div className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricAuditLabel}
          </span>
          <span className="material-symbols-outlined text-primary text-xl" aria-hidden="true">
            history
          </span>
        </div>
        <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
          {formatA06Integer(telemetry.auditEventsCount, content.locale)}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-outline-variant/20 pt-4">
          <span className="truncate font-body text-xs text-on-surface-variant">
            {telemetry.latestAuditAt !== null
              ? `${content.metricAuditLatestPrefix} ${formatA06Date(telemetry.latestAuditAt, content.locale)}`
              : content.metricAuditEmpty}
          </span>
          <span className="shrink-0 rounded-full bg-primary-fixed px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-primary-fixed">
            {telemetry.hasActiveKey ? content.statusActive : content.statusUnconfigured}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A06GoldenDeskLight({
  content,
  telemetry,
  rotationConsoleSlot,
}: A06GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A06_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 shadow-sm hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-fixed uppercase">
                {content.eyebrow}
              </span>
            </div>
            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-sm text-on-surface-variant leading-relaxed">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-2 border border-outline-variant/30 shadow-sm font-mono text-xs text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>{content.truthBadgeLive}</span>
            </span>
          </div>
        </section>

        <DeskLightTelemetryGrid content={content} telemetry={telemetry} />

        <section className="relative overflow-hidden rounded-[28px] bg-primary-container text-on-primary-container p-8 shadow-sm flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="pointer-events-none absolute -right-12 -bottom-12 opacity-10">
            <span className="material-symbols-outlined text-[180px]" aria-hidden="true">
              lock_reset
            </span>
          </div>
          <div className="relative z-10 flex max-w-2xl flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                verified_user
              </span>
              <h2 className="font-headline text-xl font-bold">{content.guardBannerTitle}</h2>
            </div>
            <p className="font-body text-sm">{content.guardBannerDescription}</p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 font-mono text-xs font-medium text-on-primary">
              <span className="h-2 w-2 rounded-full bg-on-primary" aria-hidden="true" />
              <span>{content.policyBadge}</span>
            </span>
            <span className="inline-flex items-center rounded-full bg-surface-container-lowest text-primary px-4 py-2.5 font-mono text-xs font-medium max-w-[200px] truncate">
              {telemetry.adminId}
            </span>
          </div>
        </section>

        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-[28px] bg-surface-container-lowest p-8 border border-outline-variant/25 shadow-sm flex flex-col gap-6"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-5">
            <span className="font-mono text-xs uppercase tracking-wider text-primary">
              {content.consoleSectionEyebrow}
            </span>
            <h2 className="font-headline text-xl font-bold text-on-surface">
              {content.consoleSectionTitle}
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              {content.consoleSectionSubtitle}
            </p>
          </div>
          <div className="[&>main]:min-h-0 [&>main]:bg-transparent [&>main]:p-0">
            {rotationConsoleSlot}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section
            aria-label={content.guaranteesTitle}
            className="lg:col-span-2 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
          >
            <div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.guaranteesTitle}
              </h2>
              <p className="mt-1 font-body text-xs text-on-surface-variant">
                {content.guaranteesSubtitle}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {content.guarantees.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {item.icon}
                    </span>
                  </div>
                  <p className="font-headline text-sm font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">{item.subtitle}</p>
                </div>
              ))}
            </div>
          </section>

          <nav
            aria-label={content.quickNavTitle}
            className="rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-3">
              <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
                {content.quickNavTitle}
              </h2>
              <div className="flex flex-col gap-2">
                {content.quickNavItems.map((nav) => (
                  <Link
                    key={nav.id}
                    href={nav.href}
                    className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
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
            </div>
            <p className="font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
          </nav>
        </div>
      </div>
    </div>
  );
}
