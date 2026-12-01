'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U09Content } from './u09-contract';

export interface U09GoldenVariantProps {
  content: U09Content;
  title: string;
  subtitle: string;
  cockpitSlot: ReactNode;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

const ACCENT_BAR_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary',
  tertiary: 'bg-tertiary',
  secondary: 'bg-secondary',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'text-primary',
  tertiary: 'text-tertiary',
  secondary: 'text-secondary',
};

export function U09GoldenDeskDark({
  content,
  title,
  subtitle,
  cockpitSlot,
}: U09GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U09_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Hero Header Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* 4-Card Live D1 Telemetry Strip */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-2xl bg-surface-container p-5 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium">{kpi.label}</span>
                <span
                  className={`material-symbols-outlined text-[20px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                    {kpi.value}
                  </span>
                  <span className={`font-mono text-xs ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                    {kpi.delta}
                  </span>
                </div>
                <p className="font-mono text-xs text-on-surface-variant">{kpi.footnote}</p>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className={`h-full rounded-full ${ACCENT_BAR_CLASSES[kpi.accent]}`}
                  style={{ width: `${kpi.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Viral Expansion Cockpit Slot */}
        <section
          aria-label={content.cockpitSectionTitle}
          className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
        >
          {cockpitSlot}
        </section>

        {/* Bottom 3-Column Capabilities Summary */}
        <section className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.capabilitiesTitle}
            </h2>
            <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs text-on-surface-variant">
              {content.capabilitiesBadge}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.capabilities.map((cap) => (
              <div
                key={cap.id}
                className="flex flex-col gap-2.5 rounded-xl bg-surface-container-high p-4"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[cap.accent]}`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {cap.icon}
                    </span>
                  </div>
                  <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs text-on-surface-variant">
                    {cap.badge}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-on-surface">{cap.title}</h3>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {cap.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
