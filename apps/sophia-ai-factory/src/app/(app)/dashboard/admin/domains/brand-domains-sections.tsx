'use client';

import type { FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import type { BrandDomainAuditEvent, TechnicalRuntimeIdentity } from '@/seed/domain';
import type { DomainCardFeedback } from './domain-readiness-panel';

export type BrandDomainsLocale = 'vi' | 'en';

const AUDIT_HEADERS: Record<
  BrandDomainsLocale,
  { time: string; hostname: string; action: string; actor: string }
> = {
  vi: {
    time: 'Thời gian',
    hostname: 'Tên miền',
    action: 'Hành động',
    actor: 'Người thực hiện',
  },
  en: {
    time: 'Time',
    hostname: 'Hostname',
    action: 'Action',
    actor: 'Actor',
  },
};

function formatAuditTimestamp(value: string, locale: BrandDomainsLocale): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

export function TechnicalIdentityCard({
  identity,
  staticAllowedHosts,
}: {
  identity: TechnicalRuntimeIdentity;
  staticAllowedHosts: string[];
}) {
  const t = useTranslations('adminDomains');
  return (
    <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 space-y-3">
      <h2 className="font-headline text-sm font-semibold text-on-surface">
        {t('technicalCardTitle')}
      </h2>
      <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-on-surface-variant">{t('workerLabel')}</dt>
          <dd className="mt-0.5 font-mono text-on-surface">{identity.workerName}</dd>
        </div>
        <div>
          <dt className="text-on-surface-variant">{t('technicalUrlLabel')}</dt>
          <dd className="mt-0.5 font-mono text-secondary break-all">
            {identity.technicalOrigin}
          </dd>
        </div>
        <div>
          <dt className="text-on-surface-variant">{t('shaLabel')}</dt>
          <dd className="mt-0.5 font-mono text-on-surface">
            {identity.deploymentSha ?? 'local'}
          </dd>
        </div>
      </dl>
      <div className="text-xs">
        <span className="text-on-surface-variant">{t('staticHostsLabel')}: </span>
        <span className="font-mono text-on-surface">{staticAllowedHosts.join(', ')}</span>
      </div>
    </section>
  );
}

interface RegisterDomainFormProps {
  hostname: string;
  zoneId: string;
  tenantId: string;
  submitting: boolean;
  feedback: DomainCardFeedback | null;
  onHostnameChange: (value: string) => void;
  onZoneIdChange: (value: string) => void;
  onTenantIdChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function RegisterDomainForm({
  hostname,
  zoneId,
  tenantId,
  submitting,
  feedback,
  onHostnameChange,
  onZoneIdChange,
  onTenantIdChange,
  onSubmit,
}: RegisterDomainFormProps) {
  const t = useTranslations('adminDomains');
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 space-y-3"
    >
      <h2 className="font-headline text-sm font-semibold text-on-surface">
        {t('registerTitle')}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input
          type="text"
          required
          value={hostname}
          onChange={(e) => onHostnameChange(e.target.value)}
          placeholder={t('hostnamePlaceholder')}
          aria-label={t('hostnamePlaceholder')}
          className="min-h-[44px] rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/70 font-mono"
        />
        <input
          type="text"
          value={zoneId}
          onChange={(e) => onZoneIdChange(e.target.value)}
          placeholder={t('zoneIdPlaceholder')}
          aria-label={t('zoneIdPlaceholder')}
          className="min-h-[44px] rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/70 font-mono"
        />
        <input
          type="text"
          value={tenantId}
          onChange={(e) => onTenantIdChange(e.target.value)}
          placeholder={t('tenantIdPlaceholder')}
          aria-label={t('tenantIdPlaceholder')}
          className="min-h-[44px] rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/70 font-mono"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary-container px-5 py-2 text-xs font-medium text-on-primary-container hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {submitting ? t('registering') : t('registerButton')}
        </button>
      </div>
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={
            feedback.type === 'error'
              ? 'rounded-xl border border-error/35 bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container'
              : 'rounded-xl border border-primary/30 bg-primary-container px-3.5 py-2.5 text-xs font-medium text-on-primary-container'
          }
        >
          {feedback.message}
        </div>
      )}
    </form>
  );
}

export function AuditEventsSection({
  events,
  locale = 'vi',
}: {
  events: BrandDomainAuditEvent[];
  locale?: BrandDomainsLocale;
}) {
  const t = useTranslations('adminDomains');
  const headers = AUDIT_HEADERS[locale];

  return (
    <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 space-y-3">
      <h2 className="font-headline text-sm font-semibold text-on-surface">
        {t('auditTitle')}
      </h2>
      {events.length === 0 ? (
        <p className="text-xs text-on-surface-variant">{t('emptyAudit')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-outline-variant/25 text-on-surface-variant">
              <tr>
                <th className="py-2 pr-3 font-medium">{headers.time}</th>
                <th className="py-2 pr-3 font-medium">{headers.hostname}</th>
                <th className="py-2 pr-3 font-medium">{headers.action}</th>
                <th className="py-2 font-medium">{headers.actor}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2 pr-3 font-body text-on-surface-variant whitespace-nowrap tabular-nums">
                    {formatAuditTimestamp(ev.createdAt, locale)}
                  </td>
                  <td className="py-2 pr-3 font-mono text-on-surface">{ev.hostname}</td>
                  <td className="py-2 pr-3 font-mono text-secondary">{ev.action}</td>
                  <td className="py-2 font-mono text-on-surface-variant">
                    {ev.actorEmail || ev.actorId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
