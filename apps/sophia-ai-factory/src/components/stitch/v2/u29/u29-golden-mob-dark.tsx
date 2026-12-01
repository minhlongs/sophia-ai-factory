'use client';

import { ArrowLeft, CreditCard } from 'lucide-react';
import { Link } from '@/navigation';
import type { U29GoldenVariantProps } from './u29-golden-desk-dark';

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

export function U29GoldenMobDark({
  content,
  checkoutSlot,
}: U29GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="U29_MOB_DARK"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Mobile Cinema Dark Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-tertiary/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                {content.eyebrow}
              </span>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-secondary">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  verified
                </span>
                <span>{content.gatewaysBadge}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <Link
                href="/dashboard/billing"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-3.5 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high"
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                {content.manageBillingLabel}
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="text-sm text-on-surface-variant">{content.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Compact Mobile Telemetry Card */}
        <section
          aria-label={content.title}
          className="flex flex-col gap-3 rounded-2xl bg-surface-container p-4 border border-outline-variant/15"
        >
          <span className="w-fit rounded-full bg-secondary/10 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-secondary">
            {content.byokNoticeBadge}
          </span>
          <div className="flex flex-col gap-3">
            {content.kpis.map((kpi) => (
              <div key={kpi.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-on-surface">{kpi.label}</span>
                  <span className={`font-mono ${ACCENT_TEXT_CLASSES[kpi.accent]}`}>
                    {kpi.value} · {kpi.delta}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className={`h-full rounded-full ${ACCENT_BAR_CLASSES[kpi.accent]}`}
                    style={{ width: `${kpi.progressPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Primary Interactive Checkout Slot (Protected Flow: NOWPayments + PayOS) */}
        <section
          aria-label={content.checkoutSectionTitle}
          className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/20 flex flex-col gap-3"
        >
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-base font-semibold text-on-surface">
              {content.checkoutSectionTitle}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {content.checkoutSectionSubtitle}
            </p>
          </div>
          <div>{checkoutSlot}</div>
        </section>

        {/* Mobile Payment Rails Card */}
        <section className="flex flex-col gap-3 rounded-2xl bg-surface-container p-4 border border-outline-variant/15">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.gatewaysTitle}
            </h2>
            <span className="font-mono text-xs text-tertiary">{content.gatewaysBadge}</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.gateways.map((gw) => (
              <article
                key={gw.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {gw.icon}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-headline text-sm font-semibold text-on-surface">
                      {gw.name}
                    </p>
                    <p className="text-xs text-on-surface-variant">{gw.subtitle}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-primary-container px-2 py-1 font-mono text-[11px] text-on-primary-container">
                  {gw.badge}
                </span>
              </article>
            ))}
          </div>
        </section>

        {/* Mobile Guarantees List */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {content.guaranteesBadge}
            </span>
          </div>
          {content.guarantees.map((item) => (
            <article
              key={item.id}
              className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <span
                className={`material-symbols-outlined text-[20px] shrink-0 ${ACCENT_TEXT_CLASSES[item.accent]}`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="font-headline text-sm font-semibold text-on-surface">
                  {item.title}
                </h3>
                <p className="text-xs text-on-surface-variant">{item.description}</p>
              </div>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
