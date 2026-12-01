'use client';

import { Link } from '@/navigation';
import type { U06GoldenVariantProps } from './u06-golden-desk-dark';

export function U06GoldenMobDark({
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
      data-stitch-variant="U06_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-28">
        {/* Mobile Cinema Dark Hero */}
        <section className="flex flex-col gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
              {content.eyebrow}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-tertiary">
              <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
              {isAuthenticated ? content.statusActive : content.statusGuest}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
              {content.greetingPrefix}, {displayName}
            </h1>
            <p className="text-xs leading-relaxed text-on-surface-variant">
              {content.subtitle}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Link
              href={content.primaryCtaHref}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary shadow-lg shadow-primary/20"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle
              </span>
              <span>{content.primaryCtaLabel}</span>
            </Link>
            <div className="grid grid-cols-2 gap-2">
              {content.quickActions.slice(1, 3).map((action) => (
                <Link
                  key={action.id}
                  href={action.href}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-surface-container-high px-3 py-2 font-mono text-[11px] text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                    {action.icon}
                  </span>
                  <span className="truncate">{action.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Primary Interactive Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionLabel}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
        >
          {dashboardSlot}
        </section>

        {/* Compact Platform Pillars */}
        <section aria-label={content.pillarsTitle} className="flex flex-col gap-2.5">
          <h2 className="px-1 font-headline text-sm font-semibold text-on-surface">
            {content.pillarsTitle}
          </h2>
          {content.platformPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container-high text-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {pillar.icon}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-on-surface">{pillar.title}</span>
                  <span className="font-mono text-[11px] text-tertiary">{pillar.footerValue}</span>
                </div>
                <p className="mt-0.5 text-xs text-on-surface-variant">{pillar.description}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
