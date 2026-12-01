'use client';

import type { ReactNode } from 'react';
import { Link } from '@/navigation';
import type { U06Content } from './u06-contract';

export interface U06GoldenVariantProps {
  content: U06Content;
  userName: string | null;
  isAuthenticated: boolean;
  dashboardSlot: ReactNode;
}

export function U06GoldenDeskDark({
  content,
  userName,
  isAuthenticated,
  dashboardSlot,
}: U06GoldenVariantProps) {
  const displayName = userName || content.defaultGreetingName;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U06_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-6 pb-24">
        {/* Console Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20 shadow-md">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container shadow-sm">
                <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                  terminal
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                    {content.consoleTitle}
                  </h1>
                  <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs font-medium text-primary uppercase">
                    {content.eyebrow}
                  </span>
                </div>
                <p className="max-w-2xl text-sm text-on-surface-variant">
                  {content.greetingPrefix}, {displayName}. {content.subtitle}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-xs text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5 text-tertiary">
                    <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                    {isAuthenticated ? content.statusActive : content.statusGuest}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span>{content.vaultBadge}</span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Link
                href={content.primaryCtaHref}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container hover:opacity-90 transition-opacity shadow-md"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  add_task
                </span>
                {content.primaryCtaLabel}
              </Link>
            </div>
          </div>
        </section>

        {/* Primary Interactive Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionLabel}
          className="rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20"
        >
          {dashboardSlot}
        </section>

        {/* Bottom 4-Card Architecture Grid */}
        <section aria-label={content.pillarsTitle} className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {content.platformPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-surface-container p-5 border border-outline-variant/15"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                    {pillar.eyebrow}
                  </span>
                  <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">
                    {pillar.icon}
                  </span>
                </div>
                <h2 className="font-headline text-base font-semibold text-on-surface mb-1">
                  {pillar.title}
                </h2>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {pillar.description}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-outline-variant/15 pt-3 font-mono text-xs">
                <span className="text-tertiary">{pillar.footerLabel}</span>
                <span className="text-on-surface">{pillar.footerValue}</span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
