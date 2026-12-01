'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U30GoldenVariantProps } from './u30-golden-desk-dark';

export function U30GoldenMobDark({
  content,
  settingsSlot,
}: U30GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U30_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Dark Control Panel Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                {content.statusLabel}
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
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Mobile Dark Profile Card */}
        <section className="relative flex items-center gap-3.5 overflow-hidden rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-8 -bottom-8 h-28 w-28 rounded-full bg-secondary-container/10 blur-2xl" />
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-base font-semibold">
            {content.initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate font-headline text-base font-semibold text-on-surface">
                {content.displayName}
              </h2>
              <span className="material-symbols-outlined text-[16px] text-tertiary shrink-0" aria-hidden="true">
                verified
              </span>
            </div>
            <p className="truncate text-xs text-on-surface-variant">{content.email}</p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-secondary-container/20 px-2.5 py-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              <span className="font-mono text-[11px] text-on-secondary-container">
                {content.tierDisplay}
              </span>
            </div>
          </div>
        </section>

        {/* Mobile 2-Column BYOK & Telegram Quick Summary */}
        <section className="grid grid-cols-2 gap-3">
          <div className="flex flex-col justify-between gap-2 rounded-2xl bg-surface-container p-4 border border-outline-variant/15">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-xs font-medium">{content.byokCardTitle}</span>
              <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
                vpn_key
              </span>
            </div>
            <p className="font-headline text-xl font-semibold tabular-nums text-on-surface">
              {content.configuredProviders.length}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-2xl bg-surface-container p-4 border border-outline-variant/15">
            <div className="flex items-center justify-between text-on-surface-variant">
              <span className="text-xs font-medium">{content.telegramTitle}</span>
              <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                smart_toy
              </span>
            </div>
            <p className="truncate font-mono text-xs font-semibold text-secondary">
              {content.telegramHandle}
            </p>
          </div>
        </section>

        {/* Primary Interactive Settings Slot */}
        <section
          aria-label={content.settingsSectionTitle}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20"
        >
          {settingsSlot}
        </section>

        {/* Compact Security Layers Stack */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.guardsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.guardsBadge}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.guards.map((guard) => (
              <div
                key={guard.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {guard.icon}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-on-surface">
                      {guard.title}
                    </span>
                    <span className="rounded bg-primary-container px-1.5 py-0.5 font-mono text-[11px] text-on-primary-container">
                      {guard.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-on-surface-variant">
                    {guard.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
