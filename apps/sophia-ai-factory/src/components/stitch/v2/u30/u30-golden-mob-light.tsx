'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U30GoldenVariantProps } from './u30-golden-desk-dark';

function U30MobLightHeader({ content }: { content: U30GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/15">
      <div className="h-16 px-4 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[20px]" aria-hidden="true">
              smart_toy
            </span>
          </div>
          <span className="font-headline text-base font-semibold text-on-surface">
            {content.brandName}
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high font-mono text-xs text-on-surface-variant uppercase">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              bolt
            </span>
            <span>{content.tierDisplay}</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

export function U30GoldenMobLight({
  content,
  settingsSlot,
  embeddedInShell = false,
}: U30GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={embeddedInShell ? 'bg-surface font-sans flex flex-col text-on-surface antialiased w-full' : 'bg-surface font-sans flex flex-col min-h-screen text-on-surface antialiased w-full'}
      data-stitch-variant="U30_MOB_LIGHT"
    >
      {/* Fixed Mobile Light Topbar — Approved USER_U30_MOB_LIGHT Shell */}
      {!embeddedInShell && <U30MobLightHeader content={content} />}

      <BodyTag
        className={
          embeddedInShell
            ? 'flex flex-col relative w-full bg-surface flex-grow'
            : 'flex flex-col relative w-full pt-16 pb-24 bg-surface flex-grow'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-xl flex-col gap-5'
              : 'mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-8'
          }
        >
        {/* Executive Studio Ivory Top Navigation Row */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 shadow-sm hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {content.backToDashboardLabel}
          </Link>
          <Link
            href="/dashboard/settings?tab=usage"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary-container px-3.5 py-2 text-xs font-semibold text-on-primary-container"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              bar_chart
            </span>
            {content.billingUsageLabel}
          </Link>
        </div>

        {/* Executive Studio Ivory Profile Identity Card */}
        <section className="flex items-center gap-4 rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
          <div className="relative shrink-0">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-on-primary font-headline text-lg font-semibold">
              {content.initials}
            </div>
            <span
              className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-tertiary border-2 border-surface-container-lowest"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <h1 className="truncate font-headline text-base font-semibold text-on-surface">
                {content.displayName}
              </h1>
              <span className="rounded-md bg-primary-container px-2 py-0.5 font-mono text-[11px] font-medium text-on-primary-container">
                {content.tierDisplay}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-on-surface-variant">
              {content.email}
            </p>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                verified
              </span>
              <span>{content.statusLabel}</span>
            </div>
          </div>
        </section>

        {/* Stacked Ivory Summary Cards (Workspace + BYOK + Telegram) */}
        <section className="flex flex-col gap-3">
          <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  vpn_key
                </span>
                {content.byokCardTitle}
              </span>
              <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs text-on-surface-variant">
                {content.configuredProviders.length}
              </span>
            </div>
            {content.configuredProviders.length === 0 ? (
              <p className="text-xs text-on-surface-variant">{content.byokEmptyMessage}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {content.configuredProviders.map((provider) => (
                  <span
                    key={provider.id}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-on-surface"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-tertiary" aria-hidden="true" />
                    {provider.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  send
                </span>
                {content.telegramTitle}
              </span>
              <span className="font-mono text-xs font-medium text-primary">
                {content.telegramHandle}
              </span>
            </div>
            <p className="rounded-lg bg-surface-container px-3 py-2 text-xs text-on-surface-variant">
              {content.telegramGuide}
            </p>
          </div>
        </section>

        {/* Primary Interactive Settings Slot */}
        <section
          aria-label={content.settingsSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          {settingsSlot}
        </section>
        </div>
      </BodyTag>

      {/* Fixed Mobile Light Bottom Nav */}
      {!embeddedInShell && (
        <nav
          className="fixed bottom-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl overflow-x-auto border-t border-outline-variant/15 pb-safe"
          aria-label="Mobile navigation"
        >
          <div className="flex justify-start items-center h-20 px-4 gap-2 min-w-max">
            {content.mobLightNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl bg-primary-container text-on-primary-container font-medium transition-all flex-shrink-0'
                    : 'flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-xl text-on-surface-variant hover:text-on-surface transition-all flex-shrink-0'
                }
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="text-[11px] truncate max-w-[54px]">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
