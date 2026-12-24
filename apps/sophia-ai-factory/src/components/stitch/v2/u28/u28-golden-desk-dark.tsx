'use client';

import type { ReactNode } from 'react';
import {
  ArrowRight,
  CreditCard,
  KeyRound,
  Layers,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from '@/navigation';
import type { U28ChannelSummary, U28Content, U28Metrics } from './u28-contract';

export interface U28GoldenVariantProps {
  content: U28Content;
  title: string;
  subtitle: string;
  metrics: U28Metrics;
  topChannels: readonly U28ChannelSummary[];
  summaryCardsSlot: ReactNode;
  channelTableSlot: ReactNode;
  userName?: string;
  embeddedInShell?: boolean;
}

function DeskDarkBottomSplit({
  content,
  metrics,
  topChannels,
}: Pick<U28GoldenVariantProps, 'content' | 'metrics' | 'topChannels'>) {
  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="flex flex-col justify-between rounded-2xl border border-outline-variant/15 bg-surface-container p-6 lg:col-span-2">
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.topChannelsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                {content.ledgerSectionDescription}
              </p>
            </div>
            <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs text-on-primary-container tabular-nums">
              {metrics.topChannelCount}
            </span>
          </div>

          {topChannels.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant/30 bg-surface-container-low p-6 text-sm text-on-surface-variant">
              {content.topChannelsEmpty}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {topChannels.map((ch) => (
                <div
                  key={ch.channel}
                  className="flex flex-col gap-3 rounded-2xl border border-outline-variant/15 bg-surface-container-low p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-sm font-semibold text-on-surface truncate">
                      {ch.channel}
                    </span>
                    <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-xs text-secondary tabular-nums">
                      {ch.roiFormatted}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-on-surface-variant">
                    <span>
                      {content.channelRevenueLabel}:{' '}
                      <strong className="font-mono text-on-surface">{ch.revenueFormatted}</strong>
                    </span>
                    <span>
                      {content.channelCostLabel}:{' '}
                      <strong className="font-mono text-on-surface">{ch.costFormatted}</strong>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${ch.revenueSharePercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/10 pt-4 text-xs text-on-surface-variant">
          <span>{content.truthBadgeDetail}</span>
          <Link
            href="/dashboard/settings?tab=apiKeys"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-secondary hover:underline"
          >
            {content.setupCtaLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="rounded-2xl border border-outline-variant/15 bg-surface-container p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.truthPanelTitle}
            </h2>
            <ShieldCheck className="h-5 w-5 text-secondary" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-3">
              <div>
                <p className="text-sm font-medium text-on-surface">{content.truthLedgerTitle}</p>
                <p className="text-xs text-on-surface-variant">{content.truthLedgerDescription}</p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                {content.truthLedgerTag}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-3">
              <div>
                <p className="text-sm font-medium text-on-surface">{content.truthByokTitle}</p>
                <p className="text-xs text-on-surface-variant">{content.truthByokDescription}</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-medium text-on-primary-container">
                {content.truthByokTag}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant/15 bg-surface-container p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.paymentRailsTitle}
            </h2>
            <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant">
              {content.statusReadOnlyLabel}
            </span>
          </div>
          <p className="mb-4 text-xs text-on-surface-variant">{content.paymentRailsNote}</p>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-surface-container-high p-3">
              <div>
                <p className="text-sm font-medium text-on-surface">{content.nowPaymentsTitle}</p>
                <p className="text-xs text-on-surface-variant">{content.nowPaymentsDescription}</p>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface-container-high p-3">
              <div>
                <p className="text-sm font-medium text-on-surface">{content.payOsTitle}</p>
                <p className="text-xs text-on-surface-variant">{content.payOsDescription}</p>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            </div>
          </div>
          <Link
            href="/dashboard/settings?tab=usage"
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface transition-colors hover:bg-primary-container hover:text-on-primary-container"
          >
            {content.manageBillingLink}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function DeskDarkMetricGrid({
  content,
  metrics,
}: Pick<U28GoldenVariantProps, 'content' | 'metrics'>) {
  return (
    <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
      <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-outline-variant/15 bg-surface-container p-5 transition-colors hover:border-primary/40">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/5 blur-2xl"
          aria-hidden="true"
        />
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-secondary">
              {content.kpiRevenueLabel}
            </span>
            <TrendingUp className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </div>
          <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
            {metrics.totalRevenueFormatted}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">{content.kpiRevenueSub}</p>
        </div>
        <div className="mt-5 space-y-2.5 border-t border-outline-variant/10 pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">{content.avgPerUnitLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-on-surface">
              {metrics.avgRevenueFormatted}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${metrics.revenueProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-outline-variant/15 bg-surface-container p-5 transition-colors hover:border-tertiary/40">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-tertiary/5 blur-2xl"
          aria-hidden="true"
        />
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-tertiary">
              {content.kpiCostLabel}
            </span>
            <Layers className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </div>
          <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
            {metrics.totalCostFormatted}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">{content.kpiCostSub}</p>
        </div>
        <div className="mt-5 space-y-2.5 border-t border-outline-variant/10 pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">{content.avgPerUnitLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-on-surface">
              {metrics.avgCostFormatted}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
            <div
              className="h-full rounded-full bg-tertiary transition-all"
              style={{ width: `${metrics.costRatioPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-outline-variant/15 bg-surface-container p-5 transition-colors hover:border-secondary/40">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-secondary/5 blur-2xl"
          aria-hidden="true"
        />
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-secondary">
              {content.kpiRoiLabel}
            </span>
            <ShieldCheck className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </div>
          <p className="font-headline text-2xl font-bold tabular-nums text-on-surface">
            {metrics.roiFormatted}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">{content.kpiRoiSub}</p>
        </div>
        <div className="mt-5 space-y-2.5 border-t border-outline-variant/10 pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">{content.netResultLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-emerald-400">
              {metrics.netProfitFormatted}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">{content.unitsLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-on-surface">
              {metrics.unitCountFormatted}
            </span>
          </div>
        </div>
      </div>

      <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-outline-variant/15 bg-surface-container p-5 transition-colors hover:border-primary/40">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-widest text-secondary">
              {content.kpiPricingLabel}
            </span>
            <KeyRound className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          </div>
          <p className="font-headline text-2xl font-bold text-on-surface">{metrics.tier}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{content.kpiPricingSub}</p>
        </div>
        <div className="mt-5 space-y-2 border-t border-outline-variant/10 pt-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-on-surface-variant">{content.baseMcuLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-on-surface">
              {metrics.baseCostMCU}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-on-surface-variant">{content.adjustedMcuLabel}</span>
            <span className="font-mono font-semibold tabular-nums text-secondary">
              {metrics.adjustedCostMCU}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function U28DeskDarkShellSidebar({
  content,
  displayName,
  tier,
}: {
  content: U28GoldenVariantProps['content'];
  displayName: string;
  tier: string;
}) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-surface-container-low z-50 flex flex-col pt-6 pb-8 border-r border-outline-variant/15">
      <div className="px-6 mb-8 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary-container text-[20px]" aria-hidden="true">
              neurology
            </span>
          </div>
          <span className="font-headline text-lg font-semibold text-on-surface tracking-tight">
            {content.brandName}
          </span>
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

      <nav className="flex-1 px-4 space-y-1" aria-label="Workspace navigation">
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
            <p className="text-xs font-medium text-on-surface truncate">{displayName}</p>
            <p className="font-mono text-[11px] text-on-surface-variant truncate uppercase">
              {tier}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function U28GoldenDeskDark({
  content,
  title,
  subtitle,
  metrics,
  topChannels,
  summaryCardsSlot,
  channelTableSlot,
  userName,
  embeddedInShell = false,
}: U28GoldenVariantProps) {
  const displayName = userName || content.defaultUserLabel;
  const BodyTag = embeddedInShell ? 'div' : 'main';

  return (
    <div
      className={
        embeddedInShell
          ? 'bg-surface font-sans text-on-surface antialiased w-full'
          : 'bg-surface font-sans text-on-surface antialiased w-full min-h-screen'
      }
      data-stitch-variant="U28_DESK_DARK"
    >
      {/* Fixed 256px Left Sidebar — Approved USER_U28_DESK_DARK Shell */}
      {!embeddedInShell && (
        <U28DeskDarkShellSidebar content={content} displayName={displayName} tier={metrics.tier} />
      )}

      {/* Main Column */}
      <div className={embeddedInShell ? '' : 'pl-64'}>
        {/* Fixed 64px Topbar */}
        {!embeddedInShell && (
          <header className="fixed top-0 left-64 right-0 h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-8 shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/15">
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/campaigns"
                className="flex items-center gap-2 bg-surface-container px-3 py-1.5 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  search
                </span>
                <span className="text-sm">{content.searchPlaceholder}</span>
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
              <Link
                href="/dashboard/settings"
                aria-label={displayName}
                className="w-8 h-8 rounded-full bg-primary flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">
                  person
                </span>
              </Link>
            </div>
          </header>
        )}

        <BodyTag className={embeddedInShell ? 'relative bg-surface' : 'relative pt-16 bg-surface min-h-screen'}>
          <div
            className={
              embeddedInShell
                ? 'mx-auto flex w-full max-w-6xl flex-col gap-8'
                : 'mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 pt-8 pb-24'
            }
          >
        {/* Cinema Dark Hero Command Bar */}
        <section className="relative overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container-low/80 p-6 backdrop-blur-md">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                <Wallet className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full border border-outline-variant/20 bg-surface-container-high px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-secondary">
                    {content.eyebrow}
                  </span>
                  <span
                    data-testid="financial-truth-badge"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-400"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {content.truthBadgeLabel}
                  </span>
                </div>
                <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                  {title}
                </h1>
                <p className="max-w-2xl text-sm text-on-surface-variant">{subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-outline-variant/20 bg-surface-container px-3.5 py-2 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span className="text-on-surface-variant">{content.tierLabel}:</span>
                <span className="font-mono font-semibold text-on-surface">{metrics.tier}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-outline-variant/20 bg-surface-container px-3.5 py-2 text-xs">
                <span className="text-on-surface-variant">{content.multiplierLabel}:</span>
                <span className="font-mono font-semibold tabular-nums text-secondary">
                  {metrics.multiplier}x
                </span>
              </div>
              <Link
                href="/dashboard/settings?tab=usage"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary-container transition-opacity hover:opacity-90"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                {content.billingCtaLabel}
              </Link>
            </div>
          </div>
        </section>

        <DeskDarkMetricGrid content={content} metrics={metrics} />

        {/* Primary Slot Surface: Preserved SummaryCards & ChannelTable */}
        <section className="rounded-2xl border border-outline-variant/15 bg-surface-container p-6">
          <div className="mb-5 flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {content.overviewSectionTitle}
              </h2>
              <p className="text-sm text-on-surface-variant">
                {content.overviewSectionDescription}
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs text-on-surface-variant">
              {content.auditStripTag}
            </span>
          </div>
          {summaryCardsSlot}
          <div className="mt-6 border-t border-outline-variant/15 pt-6">{channelTableSlot}</div>
        </section>

        <DeskDarkBottomSplit content={content} metrics={metrics} topChannels={topChannels} />
          </div>
        </BodyTag>
      </div>
    </div>
  );
}
