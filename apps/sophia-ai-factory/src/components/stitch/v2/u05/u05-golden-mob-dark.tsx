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
      className="bg-surface font-body text-on-surface antialiased flex flex-col min-h-screen w-full"
      data-stitch-variant="U05_MOB_DARK"
    >
      {/* Fixed Mobile Top Header (Approved USER_U05_MOB_DARK Shell) */}
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl pt-safe border-b border-outline-variant/15 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-16 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/dashboard" className="text-base font-bold text-primary tracking-tight shrink-0">
              SOPHIA
            </Link>
            <div className="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-full font-mono text-[11px] text-tertiary truncate">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                bolt
              </span>
              <span className="truncate">{modeLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="flex items-center gap-1 text-on-surface-variant bg-surface-container px-2.5 py-1 rounded-lg font-mono text-xs">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                language
              </span>
              <span>{content.locale.toUpperCase()}</span>
            </span>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                person
              </span>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex flex-col relative w-full pt-16 pb-24 bg-surface flex-1">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8">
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
                  <p className="font-mono text-xs leading-snug text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
        </div>
      </main>

      {/* Fixed Bottom Navigation (Approved USER_U05_MOB_DARK Shell) */}
      <nav
        aria-label={content.mobileNavAriaLabel}
        className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl border-t border-outline-variant/15 shadow-[0_-1px_8px_rgba(0,0,0,0.04)]"
      >
        <div className="flex justify-around items-center h-20 px-4">
          {content.mobDarkNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'flex flex-col items-center justify-center gap-1 w-16 h-14 rounded-xl transition-all bg-primary-container/20 text-primary font-bold'
                  : 'flex flex-col items-center justify-center gap-1 w-16 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all'
              }
            >
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                {item.icon}
              </span>
              <span className="text-[11px]">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
