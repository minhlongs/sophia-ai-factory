'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U05Content } from './u05-contract';

export interface U05GoldenVariantProps {
  content: U05Content;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  isPilot: boolean;
  journeySlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'tertiary' | 'secondary', string> = {
  primary: 'bg-primary/10 text-primary',
  tertiary: 'bg-tertiary/10 text-tertiary',
  secondary: 'bg-secondary/10 text-secondary',
};

interface U05DeskDarkSidebarProps {
  content: U05Content;
  modeLabel: string;
}

function U05DeskDarkSidebar({ content, modeLabel }: U05DeskDarkSidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/15">
      <div className="px-6 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary-container text-[20px]" aria-hidden="true">
              neurology
            </span>
          </div>
          <span className="text-lg font-semibold text-on-surface tracking-tight">{content.brandName}</span>
        </Link>
      </div>

      <div className="px-4 mb-6">
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
              dns
            </span>
            <span className="text-sm font-medium truncate">{content.workspaceLabel}</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant text-[16px]" aria-hidden="true">
            unfold_more
          </span>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1" aria-label={content.navAriaLabel}>
        {content.deskDarkNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex items-center px-3 py-2.5 rounded-xl bg-primary-container text-on-primary-container font-semibold transition-all'
                : 'flex items-center px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-sm">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="px-4 pt-4 border-t border-outline-variant/20">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-on-surface truncate">{content.workspaceLabel}</p>
            <p className="font-mono text-[11px] text-on-surface-variant truncate">{modeLabel}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function U05DeskDarkTopbar({ searchPlaceholder }: { searchPlaceholder: string }) {
  return (
    <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-8 border-b border-outline-variant/15">
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/campaigns"
          className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            search
          </span>
          <span className="text-sm">{searchPlaceholder}</span>
        </Link>
      </div>
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/settings"
          aria-label="Notifications"
          className="w-9 h-9 rounded-xl bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant transition-colors relative"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" />
        </Link>
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
            person
          </span>
        </div>
      </div>
    </header>
  );
}

export function U05GoldenDeskDark({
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
      data-stitch-variant="U05_DESK_DARK"
    >
      {/* Fixed 256px Left Sidebar (Approved USER_U05_DESK_DARK Shell) */}
      <U05DeskDarkSidebar content={content} modeLabel={modeLabel} />

      {/* Main Column */}
      <div className="pl-64">
        {/* Fixed 64px Topbar */}
        <U05DeskDarkTopbar searchPlaceholder={content.searchPlaceholder} />

        <main id="main-content" className="relative pt-16 bg-surface min-h-screen">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {!isPilot && (
                  <Link
                    href="/dashboard"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {backToDashboardLabel}
                  </Link>
                )}
                <span className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 font-mono text-xs font-medium tracking-wider text-primary uppercase">
                  {isPilot ? content.pilotEyebrow : content.eyebrow}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-on-surface-variant">
                <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                  workspaces
                </span>
                <span>{modeLabel}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">{subtitle}</p>
            </div>
          </div>
        </section>

        {/* Guided Tonal Stepper (STEP 01-04) */}
        <nav aria-label={content.stepperAriaLabel}>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {content.steps.map((step, index) => {
              const isCurrent = index === 0;
              return (
                <li
                  key={step.id}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={
                    isCurrent
                      ? 'flex flex-col gap-1.5 rounded-2xl bg-primary-container p-4 text-on-primary-container border border-primary/40'
                      : 'flex flex-col gap-1.5 rounded-2xl bg-surface-container p-4 text-on-surface border border-outline-variant/20'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        isCurrent
                          ? 'rounded-md bg-on-primary-container/15 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-on-primary-container'
                          : 'rounded-md bg-surface-container-high px-2 py-0.5 font-mono text-[11px] font-medium tracking-wider text-on-surface-variant'
                      }
                    >
                      {step.stepCode}
                    </span>
                    <span
                      className={
                        isCurrent
                          ? 'material-symbols-outlined text-[18px] text-on-primary-container'
                          : 'material-symbols-outlined text-[18px] text-on-surface-variant'
                      }
                      aria-hidden="true"
                    >
                      {step.icon}
                    </span>
                  </div>
                  <p className="font-headline text-sm font-semibold">{step.title}</p>
                  <p
                    className={
                      isCurrent
                        ? 'font-body text-xs leading-relaxed text-on-primary-container/85'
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

        {/* Cinema Dark 2/3 Guided Journey Workspace + 1/3 Security & BYOK Vault Rail */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <section
            aria-label={content.workspaceSectionTitle}
            className="lg:col-span-2 flex flex-col gap-5 rounded-2xl bg-surface-container p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                {content.workspaceSectionTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.workspaceSectionSubtitle}
              </p>
            </div>
            <div>{journeySlot}</div>
          </section>

          <aside
            aria-label={content.securityTitle}
            className="flex flex-col gap-6"
          >
            <section className="flex flex-col gap-4 rounded-2xl bg-surface-container p-6 border border-outline-variant/20">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="font-headline text-base font-semibold text-on-surface">
                    {content.securityTitle}
                  </h2>
                  <p className="mt-1 font-body text-xs text-on-surface-variant">
                    {content.securitySubtitle}
                  </p>
                </div>
                <span className="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">
                  shield_lock
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {content.securityItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl bg-surface-container-high p-3.5 border border-outline-variant/15"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_CLASSES[item.accent]}`}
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
          </aside>
        </div>
          </div>
        </main>
      </div>
    </div>
  );
}
