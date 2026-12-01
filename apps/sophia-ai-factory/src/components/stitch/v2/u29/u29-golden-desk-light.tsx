'use client';

import { ArrowLeft, CreditCard } from 'lucide-react';
import { Link } from '@/navigation';
import type { U29GoldenVariantProps } from './u29-golden-desk-dark';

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

function DeskLightGuarantees({
  content,
}: {
  content: U29GoldenVariantProps['content'];
}) {
  return (
    <section className="rounded-2xl bg-surface-container-low p-6 border border-outline-variant/30 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-base font-semibold text-on-surface">
          {content.guaranteesTitle}
        </h2>
        <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium text-on-primary-container">
          {content.guaranteesBadge}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {content.guarantees.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENT_ICON_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant border border-outline-variant/25">
                {item.badge}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-sm font-semibold text-on-surface">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-on-surface-variant">
                {item.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function U29GoldenDeskLight({
  content,
  checkoutSlot,
}: U29GoldenVariantProps) {
  const [planKpi, quotaKpi, railKpi] = content.kpis;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U29_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Executive Studio Ivory Breadcrumb & Header */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-6 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-4 py-2 text-sm font-medium text-on-surface-variant border border-outline-variant/30 hover:bg-surface-container hover:text-on-surface transition-colors"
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
                  href="/dashboard/billing"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90 transition-opacity shadow-sm"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  {content.manageBillingLabel}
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

        {/* 7/5 Asymmetric Executive Overview Row (Distinct Light Desktop Topology) */}
        <section
          aria-label={content.byokNoticeTitle}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-7 flex flex-col justify-between gap-5 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs font-medium text-on-primary-container">
                  {content.byokNoticeBadge}
                </span>
                <span className="font-mono text-xs text-on-surface-variant">
                  {content.statusLabel}
                </span>
              </div>
              <h2 className="font-headline text-xl font-semibold text-on-surface">
                {content.byokNoticeTitle}
              </h2>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {content.byokNoticeBody}
              </p>
            </div>

            {planKpi && quotaKpi ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/25">
                  <span className="font-mono text-xs uppercase text-on-surface-variant">
                    {planKpi.label}
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-headline text-xl font-semibold tabular-nums text-primary">
                      {planKpi.value}
                    </span>
                    <span className="font-mono text-xs text-on-surface-variant">
                      {planKpi.delta}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-on-surface-variant">
                    {planKpi.footnote}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/25">
                  <span className="font-mono text-xs uppercase text-on-surface-variant">
                    {quotaKpi.label}
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-headline text-xl font-semibold tabular-nums text-on-surface">
                      {quotaKpi.value}
                    </span>
                    <span className="font-mono text-xs text-secondary">
                      {quotaKpi.delta}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-on-surface-variant">
                    {quotaKpi.footnote}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm">
            {railKpi ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-secondary/10 px-3 py-1 font-mono text-xs font-medium text-secondary">
                    {railKpi.label}
                  </span>
                  <span className="font-mono text-xs text-primary">
                    {railKpi.delta}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                    {railKpi.value}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant">{railKpi.footnote}</p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className={`h-full rounded-full ${ACCENT_BAR_CLASSES[railKpi.accent]}`}
                    style={{ width: `${railKpi.progressPercent}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2.5">
              {content.gateways.map((gw) => (
                <div
                  key={gw.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/25"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high font-headline text-sm font-bold text-primary">
                      {gw.code}
                    </div>
                    <div className="min-w-0">
                      <p className="font-headline text-sm font-semibold text-on-surface">
                        {gw.name}
                      </p>
                      <p className="truncate text-xs text-on-surface-variant">
                        {gw.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-primary-container">
                    {gw.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Primary Interactive Checkout Slot (Protected Flow: NOWPayments + PayOS) */}
        <section
          aria-label={content.checkoutSectionTitle}
          className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {content.checkoutSectionTitle}
            </h2>
            <p className="text-sm text-on-surface-variant">
              {content.checkoutSectionSubtitle}
            </p>
          </div>
          <div>{checkoutSlot}</div>
        </section>

        {/* 3-Column Guarantees Footer */}
        <DeskLightGuarantees content={content} />
      </div>
    </div>
  );
}
