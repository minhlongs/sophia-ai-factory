'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U05GoldenVariantProps } from './u05-golden-desk-dark';

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

interface U05DeskLightHeaderProps {
  content: U05GoldenVariantProps['content'];
  backToDashboardLabel: string;
}

function U05DeskLightHeader({ content, backToDashboardLabel }: U05DeskLightHeaderProps) {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/20 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-16 max-w-7xl mx-auto px-6 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="text-base font-bold text-primary tracking-tight">
            {content.brandExecutive}
          </Link>
          <nav className="hidden md:flex items-center gap-2" aria-label={content.navAriaLabel}>
            {content.deskLightNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'text-sm bg-primary-container text-on-primary-container font-bold rounded-lg px-3 py-1.5 transition-colors'
                    : 'text-sm text-on-surface-variant hover:text-on-surface transition-colors px-3 py-1.5 rounded-lg'
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-surface-container-high rounded-full p-1 text-xs font-mono">
            <span
              className={
                content.locale === 'en'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              EN
            </span>
            <span
              className={
                content.locale === 'vi'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary font-semibold'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant'
              }
            >
              VI
            </span>
          </div>
          <Link
            href="/dashboard"
            className="bg-primary text-on-primary px-4 py-2 rounded-full text-xs font-semibold hover:bg-primary/90 transition-all"
          >
            {backToDashboardLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U05GoldenDeskLight({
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
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-variant="U05_DESK_LIGHT"
    >
      {/* Fixed 64px Top Header (Approved USER_U05_DESK_LIGHT Shell) */}
      <U05DeskLightHeader content={content} backToDashboardLabel={backToDashboardLabel} />

      <main id="main-content" className="w-full pt-16 bg-surface min-h-screen">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        {/* Executive Studio Ivory Hero Header */}
        <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isPilot && (
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {backToDashboardLabel}
                </Link>
              )}
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-fixed uppercase">
                {isPilot ? content.pilotEyebrow : content.eyebrow}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant border border-outline-variant/30">
                <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                  workspaces
                </span>
                <span>{modeLabel}</span>
              </span>
            </div>

            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {title}
            </h1>
            <p className="font-body text-base text-on-surface-variant">{subtitle}</p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-end">
            <div className="flex items-center gap-2.5 rounded-full bg-surface-container-high p-2 pr-5 border border-outline-variant/25">
              <span
                className="material-symbols-outlined flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest text-xl text-primary shadow-sm"
                aria-hidden="true"
              >
                verified_user
              </span>
              <div className="flex flex-col">
                <span className="font-mono text-[10px] tracking-wider text-outline uppercase">
                  {content.sovereigntyEyebrow}
                </span>
                <span className="font-headline text-xs font-bold text-on-surface">
                  {content.sovereigntyTitle}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Ivory Workspace Container led by Top 4-Step Guided Tonal Stepper */}
        <section
          aria-label={content.workspaceSectionTitle}
          className="flex flex-col gap-8 rounded-2xl bg-surface-container-low p-8 border border-outline-variant/30 shadow-sm"
        >
          <nav
            aria-label={content.stepperAriaLabel}
            className="border-b border-outline-variant/30 pb-6"
          >
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-4">
              {content.steps.map((step, index) => {
                const isCurrent = index === 0;
                return (
                  <li
                    key={step.id}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={
                      isCurrent
                        ? 'flex flex-col gap-1.5 rounded-2xl bg-primary p-4 text-on-primary shadow-md'
                        : 'flex flex-col gap-1.5 rounded-2xl bg-surface-container p-4 text-on-surface border border-outline-variant/20'
                    }
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={
                          isCurrent
                            ? 'rounded bg-on-primary/20 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-on-primary'
                            : 'rounded bg-surface-variant/70 px-2 py-0.5 font-mono text-[11px] font-medium tracking-wider text-on-surface-variant'
                        }
                      >
                        {step.stepCode}
                      </span>
                      <span
                        className={
                          isCurrent
                            ? 'material-symbols-outlined text-[18px] text-on-primary'
                            : 'material-symbols-outlined text-[18px] text-outline'
                        }
                        aria-hidden="true"
                      >
                        {step.icon}
                      </span>
                    </div>
                    <p className="font-headline text-sm font-bold">{step.title}</p>
                    <p
                      className={
                        isCurrent
                          ? 'font-body text-xs leading-relaxed text-on-primary/85'
                          : 'font-body text-xs leading-relaxed text-on-surface-variant'
                      }
                    >
                      {step.description}
                    </p>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Primary Interactive First-Value Journey Card */}
          <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm">
            {journeySlot}
          </div>

          {/* Horizontal Security & Infrastructure Bar */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.securityItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-headline text-sm font-semibold text-on-surface">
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
    </div>
  );
}
