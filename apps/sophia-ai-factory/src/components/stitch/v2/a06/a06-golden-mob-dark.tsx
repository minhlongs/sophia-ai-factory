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

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function MobDarkOperationalStrip({
  content,
  telemetry,
}: {
  content: A06Content;
  telemetry: A06Telemetry;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3">
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/10 blur-2xl" />
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-secondary" aria-hidden="true" />
          <span className="truncate font-headline text-xs font-semibold text-on-surface">
            {telemetry.hasActiveKey ? content.statusActive : content.statusUnconfigured}
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-tertiary/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-tertiary">
          {content.encryptionValue}
        </span>
      </div>
      <div className="relative z-10 grid grid-cols-3 gap-2.5 border-t border-outline-variant/15 pt-3">
        <div className="rounded-xl bg-surface-container p-2.5 min-w-0">
          <span className="block truncate font-body text-[11px] text-on-surface-variant">
            {content.metricActiveVersionLabel}
          </span>
          <span className="mt-1 block font-mono text-sm font-bold text-on-surface tabular-nums">
            {telemetry.activeVersionNumber !== null
              ? `v${formatA06Integer(telemetry.activeVersionNumber, content.locale)}`
              : '—'}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container p-2.5 min-w-0">
          <span className="block truncate font-body text-[11px] text-on-surface-variant">
            {content.metricKeyAgeLabel}
          </span>
          <span className="mt-1 block truncate font-mono text-sm font-bold text-secondary tabular-nums">
            {formatA06AgeDays(telemetry.activeKeyAgeDays, content.locale)}
          </span>
        </div>
        <div className="rounded-xl bg-surface-container p-2.5 min-w-0">
          <span className="block truncate font-body text-[11px] text-on-surface-variant">
            {content.metricAuditLabel}
          </span>
          <span className="mt-1 block font-mono text-sm font-bold text-secondary tabular-nums">
            {formatA06Integer(telemetry.auditEventsCount, content.locale)}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A06GoldenMobDark({
  content,
  telemetry,
  rotationConsoleSlot,
}: A06GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A06_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-secondary">
                <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                <span>{content.truthBadgeLive}</span>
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

        <MobDarkOperationalStrip content={content} telemetry={telemetry} />

        <section
          aria-label={content.consoleSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/20 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-secondary">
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
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <h2 className="font-headline text-sm font-bold text-on-surface">
            {content.guaranteesTitle}
          </h2>
          <div className="flex flex-col gap-2.5">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl bg-surface-container-lowest p-3 border border-outline-variant/15"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
                >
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
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-container-low px-3.5 py-2.5 border border-outline-variant/20 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-colors"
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
