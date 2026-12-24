'use client';

import {
  ChevronRight,
  CreditCard,
  KeyRound,
  Layers,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from '@/navigation';
import type { U28GoldenVariantProps } from './u28-golden-desk-dark';

function DeskLightAuditStrip({
  content,
  metrics,
}: Pick<U28GoldenVariantProps, 'content' | 'metrics'>) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="font-headline text-base font-bold text-on-surface">
            {content.auditStripTitle}
          </h2>
        </div>
        <span className="font-mono text-xs text-on-surface-variant">{content.auditStripTag}</span>
      </div>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-surface-container-low p-4 text-xs text-on-surface-variant">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/25 pb-2.5">
          <span className="text-on-surface">{content.auditRowLedger}</span>
          <span className="font-mono font-medium text-primary">{content.truthLedgerTag}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/25 pb-2.5">
          <span className="text-on-surface">{content.auditRowPricing}</span>
          <span className="font-mono font-medium text-on-surface">
            {metrics.tier} · {metrics.multiplier}x
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-on-surface">{content.auditRowChannels}</span>
          <span className="font-mono font-medium text-on-surface tabular-nums">
            {metrics.topChannelCount} / {metrics.attributionCount}
          </span>
        </div>
      </div>
    </section>
  );
}

function U28DeskLightSidebar({ content }: { content: U28GoldenVariantProps['content'] }) {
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

function U28DeskLightTopbar({ content }: { content: U28GoldenVariantProps['content'] }) {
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
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'text-sm font-semibold text-primary transition-colors'
                    : 'text-sm text-on-surface-variant hover:text-on-surface transition-colors'
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-surface-container-high rounded-full p-1 text-xs font-medium">
            <Link
              href="/dashboard/monetization"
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
              href="/dashboard/monetization"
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
            {content.billingCtaLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function U28GoldenDeskLight({
  content,
  title,
  subtitle,
  metrics,
  summaryCardsSlot,
  channelTableSlot,
  embeddedInShell = false,
}: U28GoldenVariantProps) {
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans text-on-surface antialiased w-full'
          : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U28_DESK_LIGHT"
    >
      {/* Fixed 256px Left Sidebar — Approved USER_U28_DESK_LIGHT Shell */}
      {!embeddedInShell && <U28DeskLightSidebar content={content} />}

      {/* Fixed 64px Topbar — Approved USER_U28_DESK_LIGHT Header */}
      {!embeddedInShell && <U28DeskLightTopbar content={content} />}

      <BodyTag
        className={
          embeddedInShell ? 'w-full bg-surface' : 'w-full pl-64 pt-16 bg-surface min-h-screen'
        }
      >
        <div
          className={
            embeddedInShell
              ? 'mx-auto flex w-full max-w-6xl flex-col gap-8'
              : 'mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 pt-8 pb-24'
          }
        >
        {/* Executive Studio Ivory Breadcrumb & Editorial Header */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            <span>{content.breadcrumbParent}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-bold text-primary">{content.breadcrumbCurrent}</span>
            <span
              data-testid="financial-truth-badge"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 text-xs font-semibold normal-case tracking-normal text-on-primary-container"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {content.truthBadgeLabel}
            </span>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
                {title}
              </h1>
              <p className="max-w-2xl text-sm text-on-surface-variant">{subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/settings?tab=apiKeys"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface-container-high px-5 py-2.5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-highest"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {content.setupCtaLabel}
              </Link>
              <Link
                href="/dashboard/settings?tab=usage"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container shadow-sm transition-colors hover:bg-primary hover:text-on-primary"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                {content.billingCtaLabel}
              </Link>
            </div>
          </div>
        </section>

        {/* 4-Column Executive Studio Ivory KPI Row (incl. Truth Safeguard Card) */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {content.kpiRevenueLabel}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
                {metrics.totalRevenueFormatted}
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">
                {content.avgPerUnitLabel}: {metrics.avgRevenueFormatted}
              </p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${metrics.revenueProgressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {content.kpiCostLabel}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
                {metrics.totalCostFormatted}
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">
                {content.avgPerUnitLabel}: {metrics.avgCostFormatted}
              </p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-secondary"
                style={{ width: `${metrics.costRatioPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {content.kpiRoiLabel}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
                {metrics.roiFormatted}
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">
                {content.netResultLabel}: {metrics.netProfitFormatted}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant">
              <span>{content.unitsLabel}</span>
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {metrics.unitCountFormatted}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-secondary/25 bg-secondary-container/35 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-secondary-container">
                {content.kpiPricingLabel}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-headline text-xl font-bold text-on-surface">{metrics.tier}</p>
              <p className="mt-1 text-xs text-on-surface-variant">
                {content.baseMcuLabel}: {metrics.baseCostMCU} · {content.adjustedMcuLabel}:{' '}
                {metrics.adjustedCostMCU} ({metrics.multiplier}x)
              </p>
            </div>
            <p className="text-xs text-on-surface-variant">{content.paymentRailsNote}</p>
          </div>
        </section>

        {/* Full-Width Financial Ledger & Attribution Matrix */}
        <section className="flex flex-col gap-5 rounded-3xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {content.ledgerSectionTitle}
              </h2>
              <p className="text-sm text-on-surface-variant">{content.ledgerSectionDescription}</p>
            </div>
            <span className="rounded-full bg-surface-container px-3 py-1 font-mono text-xs text-on-surface-variant tabular-nums">
              {metrics.topChannelCount} · {metrics.attributionCount}
            </span>
          </div>
          {summaryCardsSlot}
          <div className="border-t border-outline-variant/25 pt-5">{channelTableSlot}</div>
        </section>

        <DeskLightAuditStrip content={content} metrics={metrics} />
        </div>
      </BodyTag>
    </div>
  );
}
