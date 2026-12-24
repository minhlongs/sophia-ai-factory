'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA06AgeDays,
  formatA06Integer,
  type A06Content,
  type A06Telemetry,
} from './a06-contract';
import type { A06GoldenVariantProps } from './a06-golden-desk-dark';

function MobLightStackedStats({
  content,
  telemetry,
}: {
  content: A06Content;
  telemetry: A06Telemetry;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricActiveVersionLabel}
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-on-surface tabular-nums">
            {telemetry.activeVersionNumber !== null
              ? `v${formatA06Integer(telemetry.activeVersionNumber, content.locale)}`
              : '—'}
          </p>
          <p className="mt-0.5 truncate font-body text-xs text-on-surface-variant">
            {content.metricKeyAgeLabel}: {formatA06AgeDays(telemetry.activeKeyAgeDays, content.locale)}
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            vpn_key
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.encryptionLabel}
          </p>
          <p className="mt-1 font-headline text-base font-bold text-on-surface">
            {content.encryptionValue}
          </p>
          <p className="mt-0.5 truncate font-body text-xs text-on-surface-variant">
            {content.policyBadge}
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-on-surface">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            lock
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
            {content.metricVersionsLabel} · {content.metricAuditLabel}
          </p>
          <p className="mt-1 font-mono text-base font-bold text-primary tabular-nums">
            {formatA06Integer(telemetry.totalVersionsCount, content.locale)} /{' '}
            {formatA06Integer(telemetry.auditEventsCount, content.locale)}
          </p>
          <p className="mt-0.5 truncate font-body text-xs text-on-surface-variant">
            {telemetry.hasActiveKey ? content.statusActive : content.statusUnconfigured}
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-fixed text-on-secondary-fixed">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            shield
          </span>
        </div>
      </div>
    </section>
  );
}

export function A06GoldenMobLight({
  content,
  telemetry,
  rotationConsoleSlot,
}: A06GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A06_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        <section className="relative overflow-hidden rounded-[24px] bg-surface-container-low p-5 border border-outline-variant/35 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-fixed">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-primary">
                {content.truthBadgeLive}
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
              <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="font-body text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        <MobLightStackedStats content={content} telemetry={telemetry} />

        <div className="rounded-2xl bg-secondary-fixed/60 text-on-secondary-fixed p-4 border border-outline-variant/25 shadow-sm flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
            shield_lock
          </span>
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="font-headline text-xs font-bold">{content.guardBannerTitle}</span>
            <span className="font-body text-xs opacity-90">{content.guardBannerDescription}</span>
          </div>
        </div>

        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/20 pb-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.consoleSectionEyebrow}
            </span>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.consoleSectionTitle}
            </h2>
          </div>
          <div className="overflow-x-auto [&>main]:min-h-0 [&>main]:bg-transparent [&>main]:p-0">
            {rotationConsoleSlot}
          </div>
        </section>

        <section
          aria-label={content.guaranteesTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3"
        >
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.guaranteesTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3 border border-outline-variant/15"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-fixed text-on-primary-fixed">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-body text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <nav aria-label={content.quickNavTitle} className="flex flex-col gap-2.5">
          <h2 className="font-headline text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            {content.quickNavTitle}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {content.quickNavItems.map((nav) => (
              <Link
                key={nav.id}
                href={nav.href}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-lowest px-3.5 py-2.5 border border-outline-variant/25 shadow-sm text-xs font-medium text-on-surface hover:bg-surface-container transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  {nav.icon}
                </span>
                <span className="truncate">{nav.shortLabel}</span>
              </Link>
            ))}
          </div>
          <p className="pt-1 font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
        </nav>
      </div>
    </div>
  );
}
