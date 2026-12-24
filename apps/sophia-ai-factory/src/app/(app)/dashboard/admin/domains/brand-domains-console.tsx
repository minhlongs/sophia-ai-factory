'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type {
  BrandDomainAuditEvent,
  BrandDomainIdentity,
  BrandDomainReadinessChecks,
  TechnicalRuntimeIdentity,
} from '@/seed/domain';
import {
  DomainReadinessPanel,
  type DomainActionType,
  type DomainCardFeedback,
} from './domain-readiness-panel';
import {
  TechnicalIdentityCard,
  RegisterDomainForm,
  AuditEventsSection,
  type BrandDomainsLocale,
} from './brand-domains-sections';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

export interface BrandDomainsInitialData {
  technicalIdentity: TechnicalRuntimeIdentity;
  staticAllowedHosts: string[];
  domains: BrandDomainIdentity[];
  auditEvents: BrandDomainAuditEvent[];
  locale?: BrandDomainsLocale;
}

export interface BrandDomainsConsoleProps {
  initialData?: BrandDomainsInitialData;
  isMobile?: boolean;
  locale?: BrandDomainsLocale;
  embedded?: boolean;
}

interface RegistryResponse {
  technicalIdentity: TechnicalRuntimeIdentity;
  staticAllowedHosts: string[];
  domains: BrandDomainIdentity[];
  auditEvents: BrandDomainAuditEvent[];
  error?: string;
}

interface ActionResultPayload {
  error?: string;
}

const FEEDBACK_COPY: Record<
  BrandDomainsLocale,
  {
    registerSuccess: string;
    checkUpdated: string;
    verifySuccess: string;
    activateSuccess: string;
    suspendSuccess: string;
    rollbackSuccess: string;
    networkError: string;
  }
> = {
  vi: {
    registerSuccess: 'Đã đăng ký tên miền mới ở trạng thái chờ xác minh.',
    checkUpdated: 'Đã cập nhật tiêu chí sẵn sàng.',
    verifySuccess: 'Đã đánh dấu tên miền ở trạng thái xác minh.',
    activateSuccess: 'Đã kích hoạt tên miền thương hiệu.',
    suspendSuccess: 'Đã tạm ngưng tên miền thương hiệu.',
    rollbackSuccess: 'Đã khôi phục định tuyến về tên miền mặc định.',
    networkError: 'Không thể kết nối máy chủ. Vui lòng thử lại.',
  },
  en: {
    registerSuccess: 'Brand domain registered in pending state.',
    checkUpdated: 'Readiness gate updated.',
    verifySuccess: 'Domain marked as verified.',
    activateSuccess: 'Brand domain activated.',
    suspendSuccess: 'Brand domain suspended.',
    rollbackSuccess: 'Domain rolled back to default routing.',
    networkError: 'Network error while contacting the server. Please retry.',
  },
};

async function sendDomainMutation(
  url: string,
  method: 'POST' | 'PATCH',
  payload: Record<string, unknown>,
  fallbackError: string,
  networkError: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as ActionResultPayload;
    if (!res.ok) {
      return { ok: false, message: json.error || fallbackError };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: networkError };
  }
}

async function fetchDomainRegistry(
  fallbackError: string,
): Promise<{ ok: true; data: RegistryResponse } | { ok: false; message: string }> {
  try {
    const res = await fetch('/api/admin/domains', { cache: 'no-store' });
    const json = (await res.json().catch(() => ({}))) as Partial<RegistryResponse>;
    if (!res.ok || !json.technicalIdentity) {
      return { ok: false, message: json.error || fallbackError };
    }
    return {
      ok: true,
      data: {
        technicalIdentity: json.technicalIdentity,
        staticAllowedHosts: json.staticAllowedHosts ?? [],
        domains: json.domains ?? [],
        auditEvents: json.auditEvents ?? [],
      },
    };
  } catch {
    return { ok: false, message: fallbackError };
  }
}

interface BrandDomainsListSectionProps {
  title: string;
  emptyLabel: string;
  domains: BrandDomainIdentity[];
  busyState: { domainId: string; action: DomainActionType | 'check' } | null;
  domainFeedback: Record<string, DomainCardFeedback | undefined>;
  isMobile?: boolean;
  locale: BrandDomainsLocale;
  onToggleCheck: (
    domainId: string,
    key: keyof BrandDomainReadinessChecks,
    value: boolean,
  ) => Promise<void>;
  onAction: (domainId: string, action: DomainActionType) => Promise<void>;
}

function BrandDomainsListSection({
  title,
  emptyLabel,
  domains,
  busyState,
  domainFeedback,
  isMobile,
  locale,
  onToggleCheck,
  onAction,
}: BrandDomainsListSectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="font-headline text-sm font-semibold text-on-surface">{title}</h2>
      {domains.length === 0 ? (
        <p className="text-sm text-on-surface-variant">{emptyLabel}</p>
      ) : (
        domains.map((domain) => (
          <DomainReadinessPanel
            key={domain.id}
            domain={domain}
            busy={busyState?.domainId === domain.id}
            activeAction={busyState?.domainId === domain.id ? busyState.action : null}
            feedback={domainFeedback[domain.id] ?? null}
            isMobile={isMobile}
            locale={locale}
            onToggleCheck={onToggleCheck}
            onAction={onAction}
          />
        ))
      )}
    </section>
  );
}

function toRegistryState(initialData?: BrandDomainsInitialData): RegistryResponse | null {
  if (!initialData) return null;
  return {
    technicalIdentity: initialData.technicalIdentity,
    staticAllowedHosts: initialData.staticAllowedHosts,
    domains: initialData.domains,
    auditEvents: initialData.auditEvents,
  };
}

interface BrandDomainsHeaderSectionProps {
  isEmbedded: boolean;
  title: string;
  subtitle: string;
  loadError: string | null;
  data: RegistryResponse | null;
  noticeTitle: string;
  noticeBody: string;
}

function BrandDomainsHeaderSection({
  isEmbedded,
  title,
  subtitle,
  loadError,
  data,
  noticeTitle,
  noticeBody,
}: BrandDomainsHeaderSectionProps) {
  return (
    <>
      {!isEmbedded && (
        <header className="space-y-1">
          <h2 className="font-headline text-xl font-semibold tracking-tight text-on-surface">
            {title}
          </h2>
          <p className="text-sm text-on-surface-variant">{subtitle}</p>
        </header>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-error/35 bg-error-container px-4 py-3 text-sm text-on-error-container"
        >
          {loadError}
        </div>
      )}

      {!isEmbedded && data && (
        <TechnicalIdentityCard
          identity={data.technicalIdentity}
          staticAllowedHosts={data.staticAllowedHosts}
        />
      )}

      <section className="rounded-2xl border border-tertiary/30 bg-tertiary-container/60 p-4 text-xs text-on-tertiary-container">
        <p className="font-semibold">{noticeTitle}</p>
        <p className="mt-1">{noticeBody}</p>
      </section>
    </>
  );
}

export function BrandDomainsConsole({
  initialData,
  isMobile,
  locale,
  embedded,
}: BrandDomainsConsoleProps = {}) {
  const t = useTranslations('adminDomains');
  const router = useRouter();
  const effectiveLocale: BrandDomainsLocale = locale ?? initialData?.locale ?? 'vi';
  const copy = FEEDBACK_COPY[effectiveLocale];
  const isEmbedded = embedded ?? Boolean(initialData);

  const [data, setData] = useState<RegistryResponse | null>(() => toRegistryState(initialData));
  const [loading, setLoading] = useState(!initialData);
  const [busyState, setBusyState] = useState<{
    domainId: string;
    action: DomainActionType | 'check';
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [registerFeedback, setRegisterFeedback] = useState<DomainCardFeedback | null>(null);
  const [domainFeedback, setDomainFeedback] = useState<
    Record<string, DomainCardFeedback | undefined>
  >({});

  const [hostname, setHostname] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRegistry = useCallback(async () => {
    setLoadError(null);
    const result = await fetchDomainRegistry(t('loadError'));
    if (!result.ok) {
      setLoadError(result.message);
    } else {
      setData(result.data);
    }
    setLoading(false);
  }, [t]);

  useEffect(() => {
    if (!initialData) {
      void loadRegistry();
    }
  }, [initialData, loadRegistry]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!hostname.trim()) return;
    setSubmitting(true);
    setRegisterFeedback(null);
    try {
      const result = await sendDomainMutation(
        '/api/admin/domains',
        'POST',
        {
          hostname: hostname.trim(),
          cloudflareZoneId: zoneId.trim() || undefined,
          tenantId: tenantId.trim() || undefined,
        },
        t('loadError'),
        copy.networkError,
      );
      if (!result.ok) {
        setRegisterFeedback({ type: 'error', message: result.message });
      } else {
        setHostname('');
        setZoneId('');
        setTenantId('');
        setRegisterFeedback({ type: 'success', message: copy.registerSuccess });
        await loadRegistry();
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function runDomainPatch(
    domainId: string,
    busyAction: DomainActionType | 'check',
    payload: Record<string, unknown>,
    successMessage: string,
  ) {
    setBusyState({ domainId, action: busyAction });
    setDomainFeedback((prev) => ({ ...prev, [domainId]: undefined }));
    try {
      const result = await sendDomainMutation(
        `/api/admin/domains/${domainId}`,
        'PATCH',
        payload,
        t('loadError'),
        copy.networkError,
      );
      if (!result.ok) {
        setDomainFeedback((prev) => ({
          ...prev,
          [domainId]: { type: 'error', message: result.message },
        }));
      } else {
        setDomainFeedback((prev) => ({
          ...prev,
          [domainId]: { type: 'success', message: successMessage },
        }));
        await loadRegistry();
        router.refresh();
      }
    } finally {
      setBusyState(null);
    }
  }

  async function handleToggleCheck(
    domainId: string,
    key: keyof BrandDomainReadinessChecks,
    value: boolean,
  ) {
    await runDomainPatch(
      domainId,
      'check',
      { action: 'update_checks', checks: { [key]: value } },
      copy.checkUpdated,
    );
  }

  async function handleAction(domainId: string, action: DomainActionType) {
    const successMessages: Record<DomainActionType, string> = {
      verify: copy.verifySuccess,
      activate: copy.activateSuccess,
      suspend: copy.suspendSuccess,
      rollback: copy.rollbackSuccess,
    };
    await runDomainPatch(domainId, action, { action }, successMessages[action]);
  }

  if (loading) {
    return <p className="text-sm text-on-surface-variant">{t('loading')}</p>;
  }

  return (
    <div className="space-y-6">
      <BrandDomainsHeaderSection
        isEmbedded={isEmbedded}
        title={t('title')}
        subtitle={t('subtitle')}
        loadError={loadError}
        data={data}
        noticeTitle={t('externalNoticeTitle')}
        noticeBody={t('externalNoticeBody')}
      />

      <RegisterDomainForm
        hostname={hostname}
        zoneId={zoneId}
        tenantId={tenantId}
        submitting={submitting}
        feedback={registerFeedback}
        onHostnameChange={(value) => {
          setHostname(value);
          if (registerFeedback) setRegisterFeedback(null);
        }}
        onZoneIdChange={(value) => {
          setZoneId(value);
          if (registerFeedback) setRegisterFeedback(null);
        }}
        onTenantIdChange={(value) => {
          setTenantId(value);
          if (registerFeedback) setRegisterFeedback(null);
        }}
        onSubmit={(e) => void handleRegister(e)}
      />

      <BrandDomainsListSection
        title={t('domainsTitle')}
        emptyLabel={t('emptyDomains')}
        domains={data?.domains ?? []}
        busyState={busyState}
        domainFeedback={domainFeedback}
        isMobile={isMobile}
        locale={effectiveLocale}
        onToggleCheck={handleToggleCheck}
        onAction={handleAction}
      />

      <AuditEventsSection events={data?.auditEvents ?? []} locale={effectiveLocale} />
    </div>
  );
}
