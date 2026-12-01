'use client';

import { Link } from '@/navigation';
import type { U06GoldenVariantProps } from './u06-golden-desk-dark';

export function U06GoldenMobLight({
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
      data-stitch-variant="U06_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-28">
        {/* Mobile Light Tonal Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-primary-container p-5 text-on-primary-container shadow-sm">
          <div className="pointer-events-none absolute -right-6 -bottom-6 h-32 w-32 rounded-full bg-secondary-container/30 blur-2xl" />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider opacity-90">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span>{isAuthenticated ? content.statusActive : content.statusGuest}</span>
              </div>
              <h1 className="font-headline text-xl font-semibold">
                {content.greetingPrefix}, {displayName}
              </h1>
              <p className="text-xs opacity-90">{content.subtitle}</p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface/15">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                bolt
              </span>
            </div>
          </div>
        </section>

        {/* 2-Column Quick Actions */}
        <section aria-label={content.quickActionsTitle} className="grid grid-cols-2 gap-3">
          {content.quickActions.map((action) => (
            <Link
              key={action.id}
              href={action.href}
              className="flex min-h-[44px] flex-col justify-between gap-2 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/25"
            >
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                {action.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-on-surface">{action.label}</p>
                <p className="text-[11px] text-on-surface-variant">{action.description}</p>
              </div>
            </Link>
          ))}
        </section>

        {/* Primary Interactive Dashboard Slot */}
        <section
          aria-label={content.workspaceSectionLabel}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          {dashboardSlot}
        </section>
      </div>
    </div>
  );
}
