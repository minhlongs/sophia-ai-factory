'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U03Content } from './u03-contract';

export interface U03GoldenVariantProps {
  content: U03Content;
  title: string;
  subtitle: string;
  wizardSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

export function U03GoldenDeskDark({
  content,
  title,
  subtitle,
  wizardSlot,
}: U03GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U03_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Hero Header Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Link
                  href="/agency"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToAgencyLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>{content.statusLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* Primary Interactive Agency Onboarding Wizard */}
        <section
          aria-label={content.wizardSectionTitle}
          className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
        >
          {wizardSlot}
        </section>

        {/* Bottom Bento: 5-Step Flow Overview + Architecture & Isolation */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.stepsTitle}
              </h2>
              <span className="rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-xs text-on-surface-variant">
                {content.stepsBadge}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {content.steps.map((step) => (
                <div
                  key={step.id}
                  className="flex flex-col gap-2 rounded-xl bg-surface-container-high p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-primary">
                      {step.stepNumber}
                    </span>
                    <span
                      className="material-symbols-outlined text-[18px] text-on-surface-variant"
                      aria-hidden="true"
                    >
                      {step.icon}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-on-surface">{step.title}</h3>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.guaranteesTitle}
              </h2>
              <span
                className="material-symbols-outlined text-[20px] text-primary"
                aria-hidden="true"
              >
                shield_lock
              </span>
            </div>
            <div className="flex flex-col gap-3">
              {content.guarantees.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl bg-surface-container-high p-3.5"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {item.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">{item.title}</p>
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
    </div>
  );
}
