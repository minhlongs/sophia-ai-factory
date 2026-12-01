'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U05GoldenVariantProps } from './u05-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

export function U05GoldenMobDark({
  content,
  title,
  subtitle,
  backToDashboardLabel,
  isPilot,
  journeySlot,
}: U05GoldenVariantProps) {
  const modeLabel = isPilot ? content.pilotModeBadge : content.workspaceModeBadge;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U05_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Cinema Dark Mobile Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 h-36 w-36 rounded-full bg-tertiary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {isPilot ? content.pilotEyebrow : content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 py-1 border border-outline-variant/25 font-mono text-[11px] text-on-surface-variant">
                <span className="material-symbols-outlined text-[13px] text-primary" aria-hidden="true">
                  workspaces
                </span>
                <span>{modeLabel}</span>
              </span>
            </div>

            {!isPilot && (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {backToDashboardLabel}
              </Link>
            )}

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="font-body text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact Guided Tonal Stepper (STEP 01-04) */}
        <nav aria-label={content.stepperAriaLabel}>
          <ol className="grid grid-cols-2 gap-2.5">
            {content.steps.map((step, index) => {
              const isCurrent = index === 0;
              return (
                <li
                  key={step.id}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={
                    isCurrent
                      ? 'flex flex-col gap-1 rounded-2xl bg-primary-container p-3 text-on-primary-container border border-primary/40'
                      : 'flex flex-col gap-1 rounded-2xl bg-surface-container p-3 text-on-surface border border-outline-variant/20'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        isCurrent
                          ? 'font-mono text-[10px] font-semibold tracking-wider text-on-primary-container'
                          : 'font-mono text-[10px] font-medium tracking-wider text-on-surface-variant'
                      }
                    >
                      {step.stepCode}
                    </span>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {step.icon}
                    </span>
                  </div>
                  <span className="font-headline text-xs font-semibold leading-snug">
                    {step.title}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Primary Interactive First-Value Journey */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="rounded-2xl bg-surface-container p-4 border border-outline-variant/20"
        >
          {journeySlot}
        </section>

        {/* Compact Security & BYOK Vault Stack */}
        <section aria-label={content.securityTitle} className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.securityTitle}
            </h2>
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              shield_lock
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.securityItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-headline text-sm font-medium text-on-surface">
                    {item.title}
                  </p>
                  <p className="truncate font-mono text-xs text-on-surface-variant">
                    {item.subtitle}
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
