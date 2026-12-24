'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U03GoldenVariantProps } from './u03-golden-desk-dark';

export function U03GoldenMobLight({
  content,
  title,
  subtitle,
  wizardSlot,
}: U03GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U03_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Executive Ivory Mobile Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <Link
              href="/agency"
              className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {content.backToAgencyLabel}
            </Link>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* Primary Interactive Agency Onboarding Wizard */}
        <section
          aria-label={content.wizardSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm"
        >
          {wizardSlot}
        </section>

        {/* Compact 5-Step Checklist */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.stepsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.stepsBadge}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.steps.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/40 shadow-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {step.icon}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-on-surface">{step.title}</span>
                    <span className="rounded bg-primary-container px-1.5 py-0.5 font-mono text-[11px] text-on-primary-container">
                      {step.badge}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
