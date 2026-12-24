'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { U30GoldenVariantProps } from './u30-golden-desk-dark';

function U30DeskLightSidebar({ content }: { content: U30GoldenVariantProps['content'] }) {
  return (
    <aside className="fixed top-0 left-0 bottom-0 w-64 bg-surface-container-lowest border-r border-surface-variant z-50 flex flex-col justify-between py-6 px-4">
      <div className="flex flex-col gap-6">
        <Link href="/dashboard" className="flex items-center gap-3 px-2">
          <span className="material-symbols-outlined text-primary text-2xl" aria-hidden="true">
            hub
          </span>
          <span className="font-headline text-base font-bold text-on-surface">
            {content.studioNavigatorTitle}
          </span>
        </Link>

        <nav className="flex flex-col gap-1" aria-label="Studio navigation">
          {content.deskLightNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={
                item.active
                  ? 'text-sm bg-primary-container text-on-primary-container font-bold rounded-lg px-3 py-2.5 flex items-center gap-3 transition-colors'
                  : 'text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors px-3 py-2.5 rounded-lg flex items-center gap-3'
              }
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="px-2 text-xs text-on-surface-variant">
        <span>{content.footerCopyright}</span>
      </div>
    </aside>
  );
}

function U30DeskLightTopbar({ content }: { content: U30GoldenVariantProps['content'] }) {
  return (
    <header className="fixed top-0 right-0 left-64 z-40 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
      <div className="h-16 px-6 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="font-headline text-sm font-bold text-primary tracking-tight">
            {content.executiveStudioTitle}
          </span>
          <nav className="hidden md:flex items-center gap-4" aria-label="Quick links">
            {content.deskLightTopNav.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="text-sm text-on-surface-variant hover:text-on-surface transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-surface-container-high rounded-full p-1 text-xs font-medium">
            <Link
              href="/dashboard/settings"
              locale="en"
              className={
                content.locale === 'en'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant hover:text-on-surface'
              }
            >
              EN
            </Link>
            <Link
              href="/dashboard/settings"
              locale="vi"
              className={
                content.locale === 'vi'
                  ? 'px-2.5 py-1 rounded-full bg-primary text-on-primary'
                  : 'px-2.5 py-1 rounded-full text-on-surface-variant hover:text-on-surface'
              }
            >
              VI
            </Link>
          </div>
          <Link
            href="/dashboard/settings?tab=usage"
            className="bg-primary text-on-primary px-4 py-2 rounded-full text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            {content.billingActionLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

function U30DeskLightSummaryCards({ content }: { content: U30GoldenVariantProps['content'] }) {
  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left 6 Cols: Workspace Profile & Account Identity */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm lg:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                domain
              </span>
            </div>
            <div>
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.identityCardTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.identityCardSubtitle}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium text-on-primary-container">
            {content.tierDisplay}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-container-low px-4 py-3">
            <p className="text-xs text-on-surface-variant">{content.displayName}</p>
            <p className="mt-1 truncate font-mono text-xs font-medium text-on-surface">
              {content.email}
            </p>
          </div>
          <div className="rounded-xl bg-surface-container-low px-4 py-3">
            <p className="text-xs text-on-surface-variant">{content.workspaceLabel}</p>
            <p className="mt-1 truncate font-mono text-xs font-medium text-on-surface">
              {content.workspaceIdDisplay}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-outline-variant/20 pt-3 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">
              verified_user
            </span>
            {content.statusLabel}
          </span>
          <span className="font-mono">{content.syncedAtLabel}</span>
        </div>
      </div>

      {/* Right 6 Cols: BYOK Keys & Telegram Assistant Summary */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm lg:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                vpn_key
              </span>
            </div>
            <div>
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.byokCardTitle}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {content.byokCardSubtitle}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-surface-container-low px-3 py-1 font-mono text-xs text-on-surface-variant border border-outline-variant/25">
            {content.configuredProviders.length}
          </span>
        </div>

        {content.configuredProviders.length === 0 ? (
          <p className="rounded-xl bg-surface-container-low px-4 py-3 text-xs text-on-surface-variant">
            {content.byokEmptyMessage}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {content.configuredProviders.map((provider) => (
              <span
                key={provider.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 font-mono text-xs text-on-surface border border-outline-variant/25"
              >
                <span className="h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
                <span>{provider.label}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/20 pt-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-on-surface">
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              send
            </span>
            {content.telegramTitle}:{' '}
            <span className="font-mono text-primary">{content.telegramHandle}</span>
          </span>
          <span className="text-on-surface-variant">{content.telegramStatus}</span>
        </div>
      </div>
    </section>
  );
}

export function U30GoldenDeskLight({
  content,
  settingsSlot,
  embeddedInShell = false,
}: U30GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans text-on-surface antialiased w-full'
          : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U30_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar — Approved USER_U30_DESK_LIGHT Shell */}
      {!embeddedInShell && <U30DeskLightSidebar content={content} />}

      {/* Fixed 64px Topbar — Approved USER_U30_DESK_LIGHT Header */}
      {!embeddedInShell && <U30DeskLightTopbar content={content} />}

      <BodyTag
        className={
          embeddedInShell ? 'w-full bg-surface' : 'w-full pl-64 pt-16 bg-surface min-h-screen'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-7xl flex-col gap-6'
              : 'mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-24'
          }
        >
        {/* Executive Studio Ivory Breadcrumb & Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {content.backToDashboardLabel}
                </Link>
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 font-mono text-xs text-on-surface-variant"
                >
                  <span>{content.breadcrumbRoot}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-primary">
                    {content.breadcrumbCurrent}
                  </span>
                </nav>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center rounded-full bg-primary-container px-3 py-1.5 font-mono text-xs font-medium tracking-wider text-on-primary-container uppercase">
                  {content.eyebrow}
                </span>
                <Link
                  href="/dashboard/settings?tab=usage"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:opacity-90 transition-opacity shadow-sm"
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

        {/* Executive Ivory 2-Column Top Summary Cards */}
        <U30DeskLightSummaryCards content={content} />

        {/* BYOK Encryption Policy Notice Strip (Executive Ivory Signature Bar) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-r-xl border-l-4 border-tertiary bg-tertiary-container/30 px-5 py-3.5 text-sm text-on-surface">
          <div className="flex items-center gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-tertiary shrink-0"
              aria-hidden="true"
            >
              lock
            </span>
            <p className="text-xs sm:text-sm">
              <strong className="font-semibold">{content.policyNoticeLabel}</strong>{' '}
              {content.policyNoticeBody}
            </p>
          </div>
          <span className="rounded-full bg-surface-container-lowest px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-wider text-tertiary border border-outline-variant/30">
            {content.policyNoticeBadge}
          </span>
        </div>

        {/* Full-Width Interactive Settings Slot */}
        <section
          aria-label={content.settingsSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm"
        >
          {settingsSlot}
        </section>
        </div>
      </BodyTag>
    </div>
  );
}
