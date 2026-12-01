'use client';

import { Link } from '@/navigation';
import type { U06GoldenVariantProps } from './u06-golden-desk-dark';

export function U06GoldenDeskLight({
  content,
  userName,
  isAuthenticated,
  dashboardSlot,
}: U06GoldenVariantProps) {
  const displayName = userName || content.defaultGreetingName;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U06_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-6 pb-24">
        {/* Executive Ivory Header Row */}
        <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 border border-outline-variant/35 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                {isAuthenticated ? content.statusActive : content.statusGuest}
              </span>
            </div>
            <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
              {content.greetingPrefix}, {displayName}
            </h1>
            <p className="max-w-2xl text-sm text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-surface-container-lowest px-3.5 py-2 text-xs font-medium text-primary border border-outline-variant/25 shadow-sm">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                lock
              </span>
              <span>{content.vaultBadge}</span>
            </div>
            <Link
              href={content.primaryCtaHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:opacity-95 transition-opacity shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_task
              </span>
              {content.primaryCtaLabel}
            </Link>
          </div>
        </section>

        {/* Primary Interactive Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionLabel}
          className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm"
        >
          {dashboardSlot}
        </section>

        {/* Bottom 4-Card Executive Architecture Grid */}
        <section aria-label={content.pillarsTitle} className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {content.platformPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="flex flex-col justify-between rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
                    {pillar.eyebrow}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container text-primary">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {pillar.icon}
                    </span>
                  </span>
                </div>
                <h2 className="font-headline text-base font-semibold text-on-surface mb-1">
                  {pillar.title}
                </h2>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  {pillar.description}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-surface-container pt-3 font-mono text-xs text-on-surface-variant">
                <span>{pillar.footerLabel}</span>
                <span className="text-primary">{pillar.footerValue}</span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
