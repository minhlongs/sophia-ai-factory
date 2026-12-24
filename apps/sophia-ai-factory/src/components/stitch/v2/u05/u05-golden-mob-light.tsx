'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U05GoldenVariantProps } from './u05-golden-desk-dark';

export function U05GoldenMobLight({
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
      data-stitch-variant="U05_MOB_LIGHT"
    >
      {/* Fixed Mobile Top Header (Approved USER_U05_MOB_LIGHT Shell) */}
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl pt-safe border-b border-outline-variant/20">
        <div className="h-16 px-4 flex items-center justify-between gap-2">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
                smart_toy
              </span>
            </div>
            <span className="text-base font-semibold text-on-surface truncate">{content.brandName}</span>
          </Link>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                bolt
              </span>
              <span>{modeLabel}</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                person
              </span>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex flex-col relative w-full pt-16 pb-24 bg-surface flex-grow">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8">
        {/* Executive Ivory Mobile Hero Card */}
        <section className="relative overflow-hidden rounded-[24px] bg-surface-container-low p-5 border border-outline-variant/35 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-fixed">
                {isPilot ? content.pilotEyebrow : content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-2.5 py-1 border border-outline-variant/30 font-mono text-[11px] text-on-surface-variant">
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
              <h1 className="font-headline text-xl font-bold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="font-body text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact Ivory Guided Tonal Stepper (STEP 01-04) */}
        <nav
          aria-label={content.stepperAriaLabel}
          className="rounded-[24px] bg-surface-container-low p-3.5 border border-outline-variant/30 shadow-sm"
        >
          <ol className="grid grid-cols-2 gap-2.5">
            {content.steps.map((step, index) => {
              const isCurrent = index === 0;
              return (
                <li
                  key={step.id}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={
                    isCurrent
                      ? 'flex flex-col gap-1 rounded-2xl bg-primary p-3 text-on-primary shadow-sm'
                      : 'flex flex-col gap-1 rounded-2xl bg-surface-container-lowest p-3 text-on-surface border border-outline-variant/25'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        isCurrent
                          ? 'rounded bg-on-primary/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-on-primary'
                          : 'rounded bg-surface-variant/70 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-on-surface-variant'
                      }
                    >
                      {step.stepCode}
                    </span>
                    <span
                      className={
                        isCurrent
                          ? 'material-symbols-outlined text-[16px] text-on-primary'
                          : 'material-symbols-outlined text-[16px] text-outline'
                      }
                      aria-hidden="true"
                    >
                      {step.icon}
                    </span>
                  </div>
                  <span className="font-headline text-xs font-bold leading-snug">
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
          className="rounded-[24px] bg-surface-container-lowest p-4 border border-outline-variant/35 shadow-sm"
        >
          {journeySlot}
        </section>

        {/* Executive Ivory 4-Step Production Checklist */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-bold text-on-surface">
              {content.stepsTitle}
            </h2>
            <span className="font-mono text-xs text-primary">{content.stepsBadge}</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.steps.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {step.icon}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-headline text-sm font-semibold text-on-surface">
                      {step.title}
                    </span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
                      {step.badge}
                    </span>
                  </div>
                  <p className="font-body text-xs text-on-surface-variant">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        </div>
      </main>

      {/* Fixed Bottom Navigation (Approved USER_U05_MOB_LIGHT Shell) */}
      <nav
        aria-label={content.mobileNavAriaLabel}
        className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl border-t border-outline-variant/20"
      >
        <div className="flex justify-around items-center h-20 px-4">
          {content.mobLightNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'flex flex-col items-center justify-center gap-1 w-16 h-14 rounded-xl transition-all bg-primary-container text-on-primary-container font-medium'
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
