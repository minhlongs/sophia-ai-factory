'use client';

import type { ReactNode } from 'react';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { Link } from '@/navigation';
import type { U29Content } from './u29-contract';

export interface U29GoldenVariantProps {
  content: U29Content;
  checkoutSlot: ReactNode;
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

function DeskDarkFooterStrip({ content }: { content: U29Content }) {
  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-[28px] bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-base font-semibold text-on-surface">
            {content.gatewaysTitle}
          </h2>
          <span className="rounded-full bg-surface-container-high px-3 py-1 font-mono text-xs text-on-surface-variant">
            {content.gatewaysBadge}
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.gateways.map((gw) => (
            <article
              key={gw.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_ICON_CLASSES[gw.accent]}`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {gw.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="font-headline text-sm font-semibold text-on-surface">
                    {gw.name}
                  </h3>
                  <p className="text-xs text-on-surface-variant">{gw.subtitle}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] text-secondary">
                {gw.badge}
              </span>
            </article>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 rounded-[28px] bg-surface-container p-6 border border-outline-variant/15 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-base font-semibold text-on-surface">
            {content.guaranteesTitle}
          </h2>
          <span className="rounded-full bg-primary-container px-3 py-1 font-mono text-xs text-on-primary-container">
            {content.guaranteesBadge}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {content.guarantees.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl bg-surface-container-low p-4 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENT_ICON_CLASSES[item.accent]}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant">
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
      </div>
    </section>
  );
}

export function U29GoldenDeskDark({
  content,
  checkoutSlot,
}: U29GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U29_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 pt-8 pb-32">
        {/* Cinema Dark Room Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 lg:p-7 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-primary/10 blur-3xl" />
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
                  <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span>{content.statusLabel}</span>
                </div>
                <Link
                  href="/dashboard/billing"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-high px-4 py-2 text-sm font-medium text-on-surface hover:bg-primary-container hover:text-on-primary-container transition-colors"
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

        {/* BYOK Zero-Markup Notice Banner */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-secondary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary/10 text-secondary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                lock_clock
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-secondary">
                  {content.byokNoticeBadge}
                </span>
                {content.accountBadge ? (
                  <span className="font-mono text-xs text-on-surface-variant">
                    {content.accountBadge}
                  </span>
                ) : null}
              </div>
              <h2 className="font-headline text-base font-semibold text-on-surface">
                {content.byokNoticeTitle}
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-on-surface-variant">
                {content.byokNoticeBody}
              </p>
            </div>
          </div>
        </section>

        {/* 3-Column Live Tier & Rail Telemetry Strip */}
        <section
          aria-label={content.title}
          className="grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          {content.kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="flex flex-col justify-between gap-4 rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/15"
            >
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
                <span
                  className={`material-symbols-outlined text-[20px] ${ACCENT_TEXT_CLASSES[kpi.accent]}`}
                  aria-hidden="true"
                >
                  {kpi.icon}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-headline text-2xl font-semibold tabular-nums text-on-surface">
                    {kpi.value}
                  </span>
                  <span className={`font-mono text-xs ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                    {kpi.delta}
                  </span>
                </div>
                <p className="font-mono text-xs text-on-surface-variant">{kpi.footnote}</p>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className={`h-full rounded-full ${ACCENT_BAR_CLASSES[kpi.accent]}`}
                  style={{ width: `${kpi.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Primary Interactive Checkout Slot (Protected Flow: NOWPayments + PayOS) */}
        <section
          aria-label={content.checkoutSectionTitle}
          className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20 flex flex-col gap-4"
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

        {/* Supported Gateways + Security Guarantees */}
        <DeskDarkFooterStrip content={content} />
      </div>
    </div>
  );
}
