'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { Link } from '@/navigation';
import type { U22Content } from './u22-contract';

export interface U22GoldenVariantProps {
  content: U22Content;
  scheduleSlot: ReactNode;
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

function U22DeskDarkAside({ content }: { content: U22Content }) {
  return (
    <aside className="flex flex-col gap-6">
      <section className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            {content.channelSectionTitle}
          </h2>
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            hub
          </span>
        </div>
        {content.channelLanes.length === 0 ? (
          <p className="rounded-xl bg-surface-container p-4 text-xs leading-relaxed text-on-surface-variant">
            {content.channelSectionEmpty}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {content.channelLanes.map((lane) => (
              <div
                key={lane.id}
                className="flex items-center justify-between rounded-xl bg-surface-container p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[lane.accent]}`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {lane.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">{lane.label}</p>
                    <p className="truncate font-mono text-xs text-on-surface-variant">
                      {lane.nextReleaseLabel}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-on-surface">
                  {lane.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            {content.guardrailsTitle}
          </h2>
          <span className="material-symbols-outlined text-[20px] text-tertiary" aria-hidden="true">
            lock
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.guardrails.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-surface-container p-3"
            >
              <span className="text-xs text-on-surface">{item.label}</span>
              <span className="shrink-0 rounded-full bg-tertiary/10 px-2.5 py-0.5 font-mono text-xs text-tertiary">
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
}

export function U22GoldenDeskDark({
  content,
  scheduleSlot,
}: U22GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U22_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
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
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                  <span>{content.statusLabel}</span>
                </div>
                <Link
                  href="/dashboard/social-publisher"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary/90 transition-colors"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {content.socialPublisherLabel}
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-2xl bg-surface-container-low p-5 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium">{kpi.label}</span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[kpi.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {kpi.icon}
                  </span>
                </div>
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
                <p className="truncate font-mono text-xs text-on-surface-variant">{kpi.footnote}</p>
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section
            aria-label={content.queueSectionTitle}
            className="lg:col-span-2 flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-lg font-semibold text-on-surface">
                  {content.queueSectionTitle}
                </h2>
                <p className="text-xs text-on-surface-variant">{content.queueSectionSubtitle}</p>
              </div>
              <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant">
                {content.queueCountLabel}
              </span>
            </div>
            <div>{scheduleSlot}</div>
          </section>

          <U22DeskDarkAside content={content} />
        </div>
      </div>
    </div>
  );
}
