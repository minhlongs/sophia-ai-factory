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

export function U29GoldenMobLight({
  content,
  checkoutSlot,
}: U29GoldenVariantProps) {
  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-full"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="U29_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-32">
        {/* Executive Studio Ivory Mobile Hero */}
        <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-5 border border-outline-variant/40 shadow-sm">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-on-primary-container">
                {content.eyebrow}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                {content.gatewaysBadge}
              </span>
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-2 text-xs font-medium text-on-surface border border-outline-variant/30 hover:bg-surface-container"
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

        {/* White-Elevated Plan & Quota Summary Cards */}
        <section
          aria-label={content.title}
          className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-primary-container">
              {content.byokNoticeBadge}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {content.kpis.map((kpi) => (
              <div key={kpi.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-on-surface">{kpi.label}</span>
                  <span className="font-mono text-primary">
                    {kpi.value} · {kpi.delta}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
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
          className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm flex flex-col gap-3"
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

        {/* White-Elevated Payment Gateways */}
        <section className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.gatewaysTitle}
            </h2>
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-mono text-[11px] text-on-primary-container">
              {content.gatewaysBadge}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {content.gateways.map((gw) => (
              <article
                key={gw.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/25"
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
                    <p className="font-headline text-sm font-semibold text-on-surface">
                      {gw.name}
                    </p>
                    <p className="text-xs text-on-surface-variant">{gw.subtitle}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 font-mono text-[11px] text-on-surface-variant">
                  {gw.badge}
                </span>
              </article>
            ))}
          </div>
        </section>

        {/* White-Elevated Guarantees List */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <span className="font-mono text-xs text-primary">{content.guaranteesBadge}</span>
          </div>
          {content.guarantees.map((item) => (
            <article
              key={item.id}
              className="flex items-start gap-3 rounded-xl bg-surface-container-lowest p-3.5 border border-outline-variant/30 shadow-sm"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_ICON_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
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
