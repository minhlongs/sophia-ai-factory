'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA06AgeDays,
  formatA06Date,
  formatA06Integer,
  type A06Content,
  type A06Telemetry,
} from './a06-contract';

export interface A06GoldenVariantProps {
  content: A06Content;
  telemetry: A06Telemetry;
  rotationConsoleSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkTelemetryGrid({
  content,
  telemetry,
}: {
  content: A06Content;
  telemetry: A06Telemetry;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricActiveVersionLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            vpn_key
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono text-2xl font-bold text-on-surface tabular-nums">
            {telemetry.activeVersionNumber !== null
              ? `v${formatA06Integer(telemetry.activeVersionNumber, content.locale)}`
              : '—'}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.activeKeyType
              ? `${content.metricActiveKeyTypePrefix} ${telemetry.activeKeyType}`
              : content.metricActiveVersionEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricKeyAgeLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            schedule
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA06AgeDays(telemetry.activeKeyAgeDays, content.locale)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.activeCreatedAt
              ? `${content.metricKeyCreatedPrefix} ${formatA06Date(telemetry.activeCreatedAt, content.locale)}`
              : content.metricKeyAgeEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricVersionsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            layers
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA06Integer(telemetry.totalVersionsCount, content.locale)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.totalVersionsCount > 0
              ? `${content.metricVersionsRetiredPrefix} ${formatA06Integer(telemetry.retiredVersionsCount, content.locale)}`
              : content.metricVersionsEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricAuditLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            history
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatA06Integer(telemetry.auditEventsCount, content.locale)}
          </p>
          <p className="mt-1 truncate font-body text-xs text-on-surface-variant">
            {telemetry.latestAuditAt !== null
              ? `${content.metricAuditLatestPrefix} ${formatA06Date(telemetry.latestAuditAt, content.locale)}`
              : content.metricAuditEmpty}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkSideRail({ content }: { content: A06Content }) {
  return (
    <aside aria-label={content.guaranteesTitle} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <p className="mt-1 font-body text-xs text-on-surface-variant">
              {content.guaranteesSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.guarantees.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-headline text-sm font-semibold text-on-surface">{item.title}</p>
                <p className="mt-0.5 font-body text-xs text-on-surface-variant">{item.subtitle}</p>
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
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
      </nav>
    </aside>
  );
}

export function A06GoldenDeskDark({
  content,
  telemetry,
  rotationConsoleSlot,
}: A06GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A06_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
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
                <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary">
                  <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span>{content.truthBadgeLive}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                    shield_lock
                  </span>
                  <span>
                    {telemetry.hasActiveKey ? content.statusActive : content.statusUnconfigured}
                  </span>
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

        <DeskDarkTelemetryGrid content={content} telemetry={telemetry} />

        <section className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                gavel
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                  {content.guardBannerEyebrow}
                </span>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">
                  {content.policyBadge}
                </span>
              </div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.guardBannerTitle}
              </h2>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.guardBannerDescription}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-2xl bg-surface-container-lowest px-4 py-2.5 border border-outline-variant/20">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.encryptionLabel}
              </span>
              <span className="mt-0.5 block font-mono text-xs font-semibold text-secondary">
                {content.encryptionValue}
              </span>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest px-4 py-2.5 border border-outline-variant/20">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
                {content.adminScopeLabel}
              </span>
              <span className="mt-0.5 block max-w-[180px] truncate font-mono text-xs font-semibold text-on-surface">
                {telemetry.adminId}
              </span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <section
            aria-label={content.consoleSectionTitle}
            className="xl:col-span-2 flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
                {content.consoleSectionEyebrow}
              </span>
              <h2 className="font-headline text-lg font-bold text-on-surface">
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

          <DeskDarkSideRail content={content} />
        </div>
      </div>
    </div>
  );
}
