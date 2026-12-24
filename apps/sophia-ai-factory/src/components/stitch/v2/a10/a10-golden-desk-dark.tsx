'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/navigation';
import {
  countA10BrandingFields,
  resolveA10OverallStatus,
  type A10Content,
  type A10Telemetry,
} from './a10-contract';

export interface A10GoldenVariantProps {
  content: A10Content;
  telemetry: A10Telemetry;
  managerSlot: ReactNode;
}

const ACCENT_CLASSES: Record<'primary' | 'secondary' | 'tertiary', string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary/10 text-secondary',
  tertiary: 'bg-tertiary/10 text-tertiary',
};

function DeskDarkTelemetryGrid({
  content,
  telemetry,
  statusLabel,
  sslDetail,
  configuredFieldsCount,
}: {
  content: A10Content;
  telemetry: A10Telemetry;
  statusLabel: string;
  sslDetail: string;
  configuredFieldsCount: number;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricDomainsLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            language
          </span>
        </div>
        <div>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {telemetry.totalDomains.toLocaleString(content.locale === 'vi' ? 'vi-VN' : 'en-US')}
          </p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">
            {telemetry.totalDomains > 0
              ? `${telemetry.activeDomainsCount} ${content.metricDomainsActiveSuffix} • ${telemetry.pendingDomainsCount} ${content.metricDomainsPendingSuffix}`
              : content.metricDomainsEmpty}
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricSslLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            verified_user
          </span>
        </div>
        <div>
          <p className="font-headline text-2xl font-bold text-on-surface">{statusLabel}</p>
          <p className="mt-1 font-body text-xs text-on-surface-variant">{sslDetail}</p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tertiary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricBrandingLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">
            palette
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-headline text-xl font-bold text-on-surface">
            {telemetry.agencyName ??
              (telemetry.brandingConfigured
                ? content.metricBrandingConfiguredValue
                : content.metricBrandingDefaultValue)}
          </p>
          <p className="mt-1 font-mono text-xs text-on-surface-variant tabular-nums">
            {content.metricBrandingAssetsPrefix}: {configuredFieldsCount}/5
          </p>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[28px] bg-surface-container-lowest border border-outline-variant/20 p-5 flex flex-col justify-between gap-3">
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-wider text-on-surface-variant">
            {content.metricTenantLabel}
          </span>
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            domain
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono text-base font-semibold text-on-surface">
            {telemetry.orgId}
          </p>
          <p className="mt-1 truncate font-mono text-xs text-on-surface-variant">
            {telemetry.primaryDomainHostname
              ? `${content.metricTenantPrimaryDomainPrefix} ${telemetry.primaryDomainHostname}`
              : content.metricTenantNoDomain}
          </p>
        </div>
      </div>
    </section>
  );
}

function DeskDarkSideRail({ content }: { content: A10Content }) {
  return (
    <aside aria-label={content.guaranteesTitle} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {content.guaranteesTitle}
            </h2>
            <p className="mt-1 font-body text-xs text-on-surface-variant">
              {content.guaranteesSubtitle}
            </p>
          </div>
          <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">
            shield_lock
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {content.guarantees.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-3.5 border border-outline-variant/15"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[item.accent]}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-headline text-sm font-semibold text-on-surface">{item.title}</p>
                <p className="mt-0.5 font-body text-xs text-on-surface-variant">{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <nav
        aria-label={content.quickNavTitle}
        className="flex flex-col gap-3 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
      >
        <h2 className="font-headline text-sm font-bold uppercase tracking-wider text-on-surface-variant">
          {content.quickNavTitle}
        </h2>
        <div className="flex flex-col gap-2">
          {content.quickNavItems.map((nav) => (
            <Link
              key={nav.id}
              href={nav.href}
              className="flex min-h-[44px] items-center justify-between rounded-xl bg-surface-container-low px-4 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                  {nav.icon}
                </span>
                <span>{nav.label}</span>
              </span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          ))}
        </div>
        <p className="pt-2 font-mono text-[11px] text-on-surface-variant">{content.footerCaption}</p>
      </nav>
    </aside>
  );
}

export function A10GoldenDeskDark({
  content,
  telemetry,
  managerSlot,
}: A10GoldenVariantProps) {
  const status = resolveA10OverallStatus(content, telemetry);
  const configuredFieldsCount = countA10BrandingFields(telemetry);

  return (
    <div
      className="bg-surface font-body text-on-surface antialiased w-full min-h-screen"
      data-stitch-envelope="mkt-dark"
      data-stitch-variant="A10_DESK_DARK"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-8 pt-8 pb-24">
        {/* Cinema Dark Room Hero Header */}
        <section className="relative overflow-hidden rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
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

              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={
                    status.isError
                      ? 'inline-flex items-center gap-2 rounded-full bg-error-container px-3.5 py-1.5 border border-error/30 font-mono text-xs font-semibold text-on-error-container'
                      : 'inline-flex items-center gap-2 rounded-full bg-surface-container-high px-3.5 py-1.5 border border-outline-variant/25 font-mono text-xs text-secondary'
                  }
                >
                  <span
                    className={
                      status.isError
                        ? 'h-2 w-2 rounded-full bg-error'
                        : 'h-2 w-2 rounded-full bg-secondary'
                    }
                    aria-hidden="true"
                  />
                  <span>{status.label}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3.5 py-1.5 border border-outline-variant/20 font-mono text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                    palette
                  </span>
                  <span>
                    {telemetry.brandingConfigured
                      ? content.brandingReadyLabel
                      : content.brandingDefaultLabel}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface">
                {content.title}
              </h1>
              <p className="max-w-3xl font-body text-sm text-on-surface-variant">
                {content.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Conditional Real SSL / Domain Verification Alert */}
        {telemetry.errorDomainsCount > 0 && (
          <div
            role="alert"
            className="relative overflow-hidden rounded-[28px] bg-surface-container-low border border-error/35 p-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-error/15 text-error">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  warning
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-error">
                  {content.domainAlertEyebrow}
                </span>
                <h2 className="font-headline text-base font-bold text-on-surface">
                  {content.domainAlertTitle}
                </h2>
                <p className="font-body text-sm text-on-surface-variant">
                  {content.domainAlertDescription}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 4-Card Cinema Dark Telemetry Grid */}
        <DeskDarkTelemetryGrid
          content={content}
          telemetry={telemetry}
          statusLabel={status.label}
          sslDetail={status.sslDetail}
          configuredFieldsCount={configuredFieldsCount}
        />

        {/* 2/3 Primary Interactive White-Label Studio + 1/3 Tenant Safeguards & Admin Nav Rail */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
          <section
            aria-label={content.workspaceSectionTitle}
            className="xl:col-span-2 flex flex-col gap-5 rounded-[28px] bg-surface-container-lowest p-6 border border-outline-variant/20"
          >
            <div className="flex flex-col gap-1 border-b border-outline-variant/15 pb-4">
              <span className="font-mono text-xs uppercase tracking-wider text-secondary">
                {content.workspaceSectionEyebrow}
              </span>
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {content.workspaceSectionTitle}
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                {content.workspaceSectionSubtitle}
              </p>
            </div>
            <div>{managerSlot}</div>
          </section>

          <DeskDarkSideRail content={content} />
        </div>
      </div>
    </div>
  );
}
