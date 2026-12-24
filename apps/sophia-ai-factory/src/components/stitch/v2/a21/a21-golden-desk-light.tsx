'use client';

import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import type { A21Content, A21Telemetry } from './a21-contract';
import type { A21GoldenVariantProps } from './a21-golden-desk-dark';

function DeskLightTelemetryGrid({
  content,
  telemetry,
  statusLabel,
  statusDetail,
  scopeValue,
}: {
  content: A21Content;
  telemetry: A21Telemetry;
  statusLabel: string;
  statusDetail: string;
  scopeValue: string;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricStorageLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            database
          </span>
        </div>
        <p className="font-headline text-xl font-bold text-on-surface">
          {telemetry.d1Connected
            ? content.metricStorageValueConnected
            : content.metricStorageValueUnavailable}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">{content.orgScopeLabel}</span>
          <span className="max-w-[180px] truncate font-mono text-xs font-semibold text-primary">
            {scopeValue}
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricEventsLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            receipt_long
          </span>
        </div>
        <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
          {telemetry.totalEvents.toLocaleString()}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">
            {telemetry.loadedEventsCount} {content.metricEventsDetailSuffix}
          </span>
          <span className="font-mono text-xs font-semibold text-primary">{statusLabel}</span>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-4">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricDigestLabel}
          </span>
          <span className="material-symbols-outlined text-primary" aria-hidden="true">
            fingerprint
          </span>
        </div>
        <p className="truncate font-mono text-lg font-bold text-on-surface">
          {telemetry.latestHashPrefix ?? content.metricDigestEmpty}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-outline-variant/20 pt-4">
          <span className="font-body text-xs text-on-surface-variant">{statusDetail}</span>
          <span className="max-w-[140px] truncate font-mono text-xs text-primary">
            {telemetry.genesisHashPrefix
              ? `${content.metricDigestGenesisPrefix} ${telemetry.genesisHashPrefix}`
              : content.metricDigestEmpty}
          </span>
        </div>
      </div>
    </section>
  );
}

export function A21GoldenDeskLight({
  content,
  telemetry,
  explorerSlot,
}: A21GoldenVariantProps) {
  const statusLabel =
    telemetry.chainValid === true
      ? content.statusVerified
      : telemetry.chainValid === false
        ? content.statusTampered
        : content.statusUnverified;

  const statusDetail =
    telemetry.chainValid === true
      ? content.metricChainDetailVerified
      : telemetry.chainValid === false
        ? content.metricChainDetailTampered
        : content.metricChainDetailPending;

  const scopeValue = telemetry.orgId ?? content.platformScopeFallback;

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-light"
      data-stitch-variant="A21_DESK_LIGHT"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pt-8 pb-24">
        {/* Executive Studio Ivory Editorial Header */}
        <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {content.backToDashboardLabel}
              </Link>
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-mono text-xs font-medium tracking-wider text-on-primary-fixed uppercase">
                {content.eyebrow}
              </span>
            </div>

            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
              {content.title}
            </h1>
            <p className="font-body text-base text-on-surface-variant">{content.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-end">
            <div className="flex items-center gap-2.5 rounded-full bg-surface-container-high p-2 pr-5 border border-outline-variant/25">
              <span
                className={
                  telemetry.chainValid === false
                    ? 'material-symbols-outlined flex h-10 w-10 items-center justify-center rounded-full bg-error/15 text-xl text-error'
                    : 'material-symbols-outlined flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest text-xl text-primary shadow-sm'
                }
                aria-hidden="true"
              >
                {telemetry.chainValid === false ? 'warning' : 'verified_user'}
              </span>
              <div className="flex flex-col">
                <span className="font-mono text-[10px] tracking-wider text-outline uppercase">
                  {content.metricChainLabel}
                </span>
                <span className="font-headline text-xs font-bold text-on-surface">
                  {statusLabel}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Conditional Real Integrity Alert Banner */}
        {telemetry.chainValid === false && (
          <div
            role="alert"
            className="rounded-2xl bg-error/10 border border-error/30 p-5 flex items-start gap-4"
          >
            <span className="material-symbols-outlined text-[24px] text-error shrink-0" aria-hidden="true">
              warning
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-error">
                {content.integrityAlertEyebrow}
              </span>
              <h2 className="font-headline text-base font-bold text-on-surface">
                {content.integrityAlertTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {telemetry.tamperedReason ?? content.integrityAlertFallbackReason}
              </p>
              {telemetry.tamperedEventId && (
                <p className="font-mono text-xs text-error">
                  {content.integrityAlertEventLabel}: {telemetry.tamperedEventId}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Executive Ivory 3-Column Telemetry Grid (distinct from Dark 4-card grid) */}
        <DeskLightTelemetryGrid
          content={content}
          telemetry={telemetry}
          statusLabel={statusLabel}
          statusDetail={statusDetail}
          scopeValue={scopeValue}
        />

        {/* Expressive 28px Ivory Container: Quick Admin Bar + Live Explorer Slot + Architecture Strip */}
        <section
          aria-label={content.explorerSectionTitle}
          className="flex flex-col gap-6 rounded-[28px] bg-surface-container-low p-6 md:p-8 border border-outline-variant/30 shadow-sm"
        >
          <nav
            aria-label={content.quickNavTitle}
            className="grid grid-cols-2 gap-3 border-b border-outline-variant/25 pb-6 md:grid-cols-4"
          >
            {content.quickNavItems.map((nav) => (
              <Link
                key={nav.id}
                href={nav.href}
                className="flex min-h-[44px] items-center gap-3 rounded-xl bg-surface-container-lowest px-4 py-3 border border-outline-variant/25 hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  {nav.icon}
                </span>
                <span className="font-headline text-sm font-semibold text-on-surface truncate">
                  {nav.label}
                </span>
              </Link>
            ))}
          </nav>

          <div className="rounded-[24px] bg-surface-container-lowest p-6 border border-outline-variant/25 shadow-sm">
            {explorerSlot}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.guarantees.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-2xl bg-surface-container-lowest p-4 border border-outline-variant/25"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-sm font-semibold text-on-surface">
                    {item.title}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-xs text-on-surface-variant">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
