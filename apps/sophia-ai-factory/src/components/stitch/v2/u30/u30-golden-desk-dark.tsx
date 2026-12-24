'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U30Content } from './u30-contract';

export interface U30GoldenVariantProps {
  content: U30Content;
  settingsSlot: ReactNode;
  embeddedInShell?: boolean;
}

const ACCENT_ICON_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

const ACCENT_BAR_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
};

const ACCENT_TEXT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'text-secondary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

function DeskDarkSideRail({ content }: { content: U30Content }) {
  return (
    <div className="flex flex-col gap-6 xl:col-span-4">
      <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-base font-semibold">
            {content.initials}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-headline text-base font-semibold text-on-surface">
              {content.displayName}
            </h2>
            <p className="truncate text-xs text-on-surface-variant">{content.email}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-outline-variant/15 pt-3 text-xs">
          <div className="rounded-xl bg-surface-container p-3">
            <p className="text-on-surface-variant">{content.tierLabel}</p>
            <p className="mt-1 font-semibold text-secondary truncate">{content.tierDisplay}</p>
          </div>
          <div className="rounded-xl bg-surface-container p-3">
            <p className="text-on-surface-variant">{content.workspaceLabel}</p>
            <p className="mt-1 font-mono text-on-surface truncate">
              {content.workspaceIdDisplay}
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-sm font-semibold text-on-surface">
            {content.guardsTitle}
          </h2>
          <span className="rounded-full bg-tertiary/10 px-2.5 py-0.5 font-mono text-xs text-tertiary">
            {content.guardsBadge}
          </span>
        </div>
        <div className="flex flex-col gap-2.5">
          {content.guards.map((guard) => (
            <div
              key={guard.id}
              className="flex items-start gap-3 rounded-xl bg-surface-container p-3.5"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_ICON_CLASSES[guard.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {guard.icon}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-on-surface leading-snug">
                    {guard.title}
                  </h3>
                  <span className="shrink-0 rounded bg-surface-container-high px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                    {guard.badge}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  {guard.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
              send
            </span>
            {content.telegramTitle}
          </span>
          <span className="font-mono text-xs text-tertiary">{content.telegramHandle}</span>
        </div>
        <p className="text-xs leading-relaxed text-on-surface-variant">{content.telegramGuide}</p>
        <div className="border-t border-outline-variant/15 pt-3 flex flex-col gap-2">
          <p className="text-xs font-semibold text-on-surface">{content.billingCardTitle}</p>
          <p className="text-xs text-on-surface-variant">{content.billingCardSubtitle}</p>
          <Link
            href="/dashboard/settings?tab=usage"
            className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              payments
            </span>
            {content.billingActionLabel}
          </Link>
        </div>
      </section>
    </div>
  );
}

function U30DeskDarkShellSidebar({ content }: { content: U30Content }) {
  return (
    <aside className="fixed left-0 top-0 h-full w-72 bg-surface-container-low z-50 flex flex-col pt-8 pb-8 border-r border-outline-variant/15">
      <div className="px-6 mb-8 flex items-center gap-2.5">
        <div className="w-3 h-3 rounded-full bg-primary shadow-[0_0_12px_rgba(192,193,255,0.4)]" />
        <Link href="/dashboard" className="font-headline text-lg font-semibold text-on-surface tracking-tight">
          {content.brandFullName}
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-1.5 flex flex-col" aria-label="Workspace navigation">
        {content.deskDarkNav.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={
              item.active
                ? 'flex items-center px-4 py-2.5 transition-all bg-primary-container text-on-primary-container font-semibold rounded-xl'
                : 'flex items-center px-4 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all'
            }
          >
            <span className="material-symbols-outlined mr-3 text-[20px]" aria-hidden="true">
              {item.icon}
            </span>
            <span className="text-sm">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="px-6 pt-4">
        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/30 flex items-center justify-between">
          <span className="font-mono text-xs text-on-surface-variant uppercase truncate">
            {content.tierDisplay}
          </span>
          <span className="w-2 h-2 rounded-full bg-tertiary shrink-0" />
        </div>
      </div>
    </aside>
  );
}

export function U30GoldenDeskDark({
  content,
  settingsSlot,
  embeddedInShell = false,
}: U30GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-sans text-on-surface antialiased w-full' : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'}
      data-stitch-variant="U30_DESK_DARK"
    >
      {/* Fixed 288px (w-72) Left Sidebar — Approved USER_U30_DESK_DARK Shell */}
      {!embeddedInShell && <U30DeskDarkShellSidebar content={content} />}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-72'}>
        {/* Fixed 80px (h-20) Topbar */}
        {!embeddedInShell && (
          <header className="fixed top-0 left-72 right-0 h-20 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-8 border-b border-outline-variant/15">
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-on-surface-variant tracking-wider uppercase">
                {content.deskDarkHeaderPath}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/campaigns"
                aria-label="Search"
                className="p-2 rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  search
                </span>
              </Link>
              <Link
                href="/dashboard/settings"
                aria-label="Notifications"
                className="p-2 rounded-xl hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  notifications
                </span>
              </Link>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                  person
                </span>
              </div>
            </div>
          </header>
        )}

        <BodyTag className={embeddedInShell ? 'relative bg-surface' : 'relative pt-20 bg-surface min-h-screen'}>
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-7xl flex-col gap-6'
                : 'mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24'
            }
          >
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 font-mono text-xs text-on-surface-variant">
                  <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                  <span>{content.statusLabel}</span>
                </div>
                <Link
                  href="/dashboard/settings?tab=usage"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary-container px-4 py-2 text-sm font-semibold text-on-primary-container hover:opacity-90 transition-opacity"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    bar_chart
                  </span>
                  {content.billingUsageLabel}
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* 12-Column Asymmetric Cinema Dark Room Layout */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Primary 8-Column Pane: 2x2 Summary Cards + Interactive Settings Slot */}
          <div className="flex flex-col gap-6 xl:col-span-8">
            <section
              aria-label={content.title}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              {content.metrics.map((metric) => (
                <div
                  key={metric.id}
                  className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/15"
                >
                  <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/5 blur-2xl" />
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider ${ACCENT_TEXT_CLASSES[metric.accent]}`}>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {metric.icon}
                      </span>
                      {metric.label}
                    </span>
                    <span className="rounded bg-surface-container-high px-2 py-0.5 font-mono text-xs text-on-surface-variant">
                      {metric.badge}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-xl font-semibold tabular-nums text-on-surface truncate">
                      {metric.value}
                    </span>
                    <p className="font-mono text-xs text-on-surface-variant">
                      {metric.footnote}
                    </p>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className={`h-full rounded-full ${ACCENT_BAR_CLASSES[metric.accent]}`}
                      style={{ width: `${metric.progressPercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>

            {/* Primary Interactive Settings Slot (Preserves ALL BYOK, Security, Profile, Connections) */}
            <section
              aria-label={content.settingsSectionTitle}
              className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/20"
            >
              {settingsSlot}
            </section>
          </div>

          {/* Side 4-Column Rail: Account Identity, Vault & Guard, Telegram & Billing */}
          <DeskDarkSideRail content={content} />
        </div>
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
