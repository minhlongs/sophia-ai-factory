'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  formatA14Integer,
  formatA14Percent,
  formatA14Usd,
  resolveA14OverallStatus,
  type A14Content,
  type A14Telemetry,
} from './a14-contract';
import type { A14GoldenVariantProps } from './a14-golden-desk-dark';

function MobLightKpiGrid({
  content,
  telemetry,
}: {
  content: A14Content;
  telemetry: A14Telemetry;
}) {
  return (
    <section className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            account_balance_wallet
          </span>
          <span className="rounded-full bg-primary-container px-2 py-0.5 font-mono text-[10px] font-semibold text-on-primary-container tabular-nums">
            {formatA14Percent(telemetry.mrrProgressPct, content.locale)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricMrrLabel}
          </p>
          <p className="mt-0.5 truncate font-mono text-sm font-bold text-on-surface tabular-nums">
            {formatA14Usd(telemetry.currentMrrUsd, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            groups
          </span>
          <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[10px] text-on-surface-variant tabular-nums">
            / {formatA14Integer(telemetry.targetPayingCustomers, content.locale)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricCustomersLabel}
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-primary tabular-nums">
            {formatA14Integer(telemetry.currentPayingCustomers, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          trending_up
        </span>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricConversionLabel}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-on-surface-variant tabular-nums">
            {formatA14Percent(telemetry.overallConversionRatePct, content.locale)}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
          receipt_long
        </span>
        <div className="min-w-0">
          <p className="font-headline text-xs font-bold text-on-surface">
            {content.metricArpuLabel}
          </p>
          <p className="mt-0.5 truncate font-mono text-sm font-semibold text-on-surface-variant tabular-nums">
            {formatA14Usd(telemetry.arpuUsd, content.locale)}
          </p>
        </div>
      </div>
    </section>
  );
}

export function A14GoldenMobLight({
  content,
  telemetry,
  dashboardSlot,
}: A14GoldenVariantProps) {
  const status = resolveA14OverallStatus(content, telemetry);
  const topChannels = telemetry.channelHighlights.slice(0, 3);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A14_MOB_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-6 pb-28">
        {/* Executive Ivory Mobile Header Card */}
        <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-sm flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-on-primary-container">
              {content.eyebrow}
            </span>
            <span
              className={
                status.isError
                  ? 'inline-flex items-center rounded-full bg-error-container px-2.5 py-1 font-mono text-[11px] font-semibold text-on-error-container'
                  : 'inline-flex items-center rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] text-on-surface-variant'
              }
            >
              {status.label}
            </span>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] w-fit items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{content.backToDashboardLabel}</span>
          </Link>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-xs text-on-surface-variant">{content.subtitle}</p>
          </div>
        </section>

        {telemetry.hasLoadError && (
          <section
            role="alert"
            className="rounded-2xl bg-error-container p-4 border border-error/30 flex flex-col gap-1"
          >
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-on-error-container">
              {content.loadErrorEyebrow}
            </span>
            <p className="font-headline text-sm font-bold text-on-error-container">
              {content.loadErrorTitle}
            </p>
            <p className="font-body text-xs text-on-error-container">
              {content.loadErrorDescription}
            </p>
          </section>
        )}

        <MobLightKpiGrid content={content} telemetry={telemetry} />

        {/* Channel Attribution Progress Strip (Real D1 Data Only) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-bold text-on-surface">
              {content.channelsTitle}
            </h2>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
              {formatA14Integer(telemetry.activeChannelsCount, content.locale)}{' '}
              {content.channelsActiveSuffix}
            </span>
          </div>

          {topChannels.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {topChannels.map((channel, index) => {
                const label = content.locale === 'vi' ? channel.labelVi : channel.labelEn;
                const barClass = index % 2 === 0 ? 'bg-primary' : 'bg-secondary';
                return (
                  <div
                    key={channel.channel}
                    className="rounded-xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-headline text-sm font-semibold text-on-surface">
                          {label}
                        </p>
                        <p className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {formatA14Percent(channel.conversionRatePct, content.locale)} •{' '}
                          {formatA14Integer(channel.paid, content.locale)} /{' '}
                          {formatA14Integer(channel.visitors, content.locale)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-primary tabular-nums">
                        {formatA14Usd(channel.mrrContributionUsd, content.locale)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
                      <div
                        className={`h-full rounded-full ${barClass}`}
                        style={{ width: `${Math.min(100, Math.max(0, channel.sharePct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-surface-container-low p-4 text-xs text-on-surface-variant">
              {content.channelsEmptyLabel}
            </div>
          )}
        </section>

        {/* Live Growth Dashboard Slot */}
        <section className="rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              {content.dashboardSectionEyebrow}
            </span>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.dashboardSectionTitle}
            </h2>
          </div>
          <div className="min-w-0 overflow-x-auto">
            {dashboardSlot ?? (
              <div className="rounded-xl bg-surface-container-low p-4 text-center">
                <p className="font-headline text-sm font-semibold text-on-surface">
                  {content.dashboardUnavailableTitle}
                </p>
                <p className="mt-1 font-body text-xs text-on-surface-variant">
                  {content.dashboardUnavailableBody}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Bottom Admin Quick Nav */}
        <nav
          aria-label={content.quickNavTitle}
          className="fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-xl border-t border-outline-variant/25 px-3 py-2 pb-safe"
        >
          <div className="mx-auto grid max-w-xl grid-cols-4 gap-1">
            {content.quickNavItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-body text-[10px] truncate max-w-full">
                  {item.shortLabel}
                </span>
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
