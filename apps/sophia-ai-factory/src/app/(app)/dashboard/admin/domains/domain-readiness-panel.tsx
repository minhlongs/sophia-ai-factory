'use client';

import type {
  BrandDomainIdentity,
  BrandDomainReadinessChecks,
} from '@/seed/domain';
import { useTranslations } from 'next-intl';
import type { BrandDomainsLocale } from './brand-domains-sections';

export type DomainActionType = 'verify' | 'activate' | 'suspend' | 'rollback';

export interface DomainCardFeedback {
  type: 'success' | 'error';
  message: string;
}

const CHECK_KEYS: readonly (keyof BrandDomainReadinessChecks)[] = [
  'ownershipVerified',
  'cfZoneEligible',
  'workerAttached',
  'tlsVerified',
  'authOriginVerified',
  'accessPolicyVerified',
  'tenantAuthVerified',
  'noPublicBypassVerified',
  'externalCallbacksReviewed',
  'smokeVerified',
];

const STATUS_BADGE_CLASSES: Record<BrandDomainIdentity['status'], string> = {
  PENDING: 'bg-tertiary-container text-on-tertiary-container border-tertiary/30',
  VERIFIED: 'bg-primary-container text-on-primary-container border-primary/30',
  ACTIVE: 'bg-secondary-container text-on-secondary-container border-secondary/30',
  SUSPENDED: 'bg-error-container text-on-error-container border-error/30',
};

const STATUS_LABELS: Record<
  BrandDomainsLocale,
  Record<BrandDomainIdentity['status'], string>
> = {
  vi: {
    PENDING: 'Chờ xác minh',
    VERIFIED: 'Đã xác minh',
    ACTIVE: 'Đang hoạt động',
    SUSPENDED: 'Tạm ngưng',
  },
  en: {
    PENDING: 'Pending',
    VERIFIED: 'Verified',
    ACTIVE: 'Active',
    SUSPENDED: 'Suspended',
  },
};

const PANEL_COPY: Record<
  BrandDomainsLocale,
  {
    working: string;
    desktopOnlyNotice: string;
  }
> = {
  vi: {
    working: 'Đang xử lý…',
    desktopOnlyNotice:
      'Thao tác Tạm ngưng và Khôi phục chỉ khả dụng trên màn hình máy tính để bảo vệ vận hành.',
  },
  en: {
    working: 'Working…',
    desktopOnlyNotice:
      'Suspend and Rollback actions are desktop-only to prevent accidental production changes.',
  },
};

interface DomainReadinessPanelProps {
  readonly domain: BrandDomainIdentity;
  readonly busy: boolean;
  readonly activeAction?: DomainActionType | 'check' | null;
  readonly feedback?: DomainCardFeedback | null;
  readonly isMobile?: boolean;
  readonly locale?: BrandDomainsLocale;
  readonly onToggleCheck: (
    domainId: string,
    key: keyof BrandDomainReadinessChecks,
    value: boolean,
  ) => Promise<void>;
  readonly onAction: (
    domainId: string,
    action: DomainActionType,
  ) => Promise<void>;
}

export function DomainReadinessPanel({
  domain,
  busy,
  activeAction = null,
  feedback = null,
  isMobile,
  locale = 'vi',
  onToggleCheck,
  onAction,
}: DomainReadinessPanelProps) {
  const t = useTranslations('adminDomains');
  const copy = PANEL_COPY[locale];
  const passed = CHECK_KEYS.filter((k) => domain.checks[k]).length;
  const allPassed = passed === CHECK_KEYS.length;
  const canVerify =
    domain.checks.ownershipVerified && domain.checks.cfZoneEligible;

  const destructiveButtonVisibility =
    isMobile === false ? 'inline-flex' : 'hidden md:inline-flex';

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-mono text-base font-semibold text-on-surface">
              {domain.hostname}
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[domain.status]}`}
            >
              {STATUS_LABELS[locale][domain.status]}
            </span>
          </div>
          <p className="mt-1 text-xs text-on-surface-variant">
            {t('workerLabel')}: <span className="font-mono">{domain.workerName}</span>
            {domain.cloudflareZoneId ? ` · Zone: ${domain.cloudflareZoneId}` : ''}
            {domain.tenantId ? ` · Tenant: ${domain.tenantId}` : ''}
          </p>
        </div>
        <div className="text-xs font-medium text-on-surface-variant">
          {t('gatesProgress')}:{' '}
          <span className="font-headline font-semibold text-on-surface tabular-nums lining-nums">
            {passed}/10
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHECK_KEYS.map((key) => (
          <label
            key={key}
            className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-outline-variant/25 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface cursor-pointer hover:bg-surface-container transition-colors"
          >
            <input
              type="checkbox"
              checked={domain.checks[key]}
              disabled={busy}
              onChange={(e) => {
                void onToggleCheck(domain.id, key, e.target.checked);
              }}
              className="h-4 w-4 shrink-0 rounded border-outline-variant accent-primary"
            />
            <span>{t(`checks.${key}`)}</span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          disabled={
            busy ||
            !canVerify ||
            domain.status === 'VERIFIED' ||
            domain.status === 'ACTIVE'
          }
          onClick={() => void onAction(domain.id, 'verify')}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-outline-variant/30 bg-surface-container-lowest px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-40 transition-colors"
        >
          {busy && activeAction === 'verify' ? copy.working : t('verifyButton')}
        </button>
        <button
          type="button"
          disabled={busy || !allPassed || domain.status === 'ACTIVE'}
          onClick={() => void onAction(domain.id, 'activate')}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary-container px-4 py-2 text-xs font-medium text-on-primary-container hover:opacity-90 disabled:opacity-40 transition-opacity"
        >
          {busy && activeAction === 'activate' ? copy.working : t('activateButton')}
        </button>

        {isMobile !== true && (
          <>
            <button
              type="button"
              disabled={busy || domain.status === 'SUSPENDED'}
              onClick={() => void onAction(domain.id, 'suspend')}
              className={`${destructiveButtonVisibility} min-h-[44px] items-center justify-center rounded-full border border-outline-variant/30 bg-surface-container-lowest px-4 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-high disabled:opacity-40 transition-colors`}
            >
              {busy && activeAction === 'suspend' ? copy.working : t('suspendButton')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onAction(domain.id, 'rollback')}
              className={`${destructiveButtonVisibility} min-h-[44px] items-center justify-center rounded-full border border-error/35 bg-error-container px-4 py-2 text-xs font-medium text-on-error-container hover:opacity-90 disabled:opacity-40 transition-opacity`}
            >
              {busy && activeAction === 'rollback' ? copy.working : t('rollbackButton')}
            </button>
          </>
        )}
      </div>

      {isMobile !== false && (
        <p
          className={`${isMobile === true ? 'flex' : 'flex md:hidden'} items-center gap-2 rounded-xl border border-outline-variant/25 bg-surface-container px-3 py-2 text-xs text-on-surface-variant`}
        >
          <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
            desktop_windows
          </span>
          <span>{copy.desktopOnlyNotice}</span>
        </p>
      )}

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
    </div>
  );
}
