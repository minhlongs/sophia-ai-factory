'use client';

/**
 * Interactive B2B Pure-USD Software License Invoice Request Form (/contact).
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: MD3 Stitch surface tokens,
 * >=44px touch targets, explicit <label htmlFor>, 4-state async submit CTA,
 * JetBrains Mono strictly for invoiceRequestId, preserving mailto fallback.
 *
 * @module app/[locale]/contact/b2b-invoice-request-form
 */

import { useState, type FormEvent } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

export type InvoiceTierOption = 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER';
export type InvoiceRailOption = 'payoneer_ach_card' | 'swift_usd_wire';

export interface B2bInvoiceRequestFormProps {
  readonly isVi: boolean;
  readonly defaultTierCode: InvoiceTierOption;
  readonly intent: string;
  readonly partnerRef: string | null;
  readonly invoiceMailtoHref: string;
}

type FormStatus = 'idle' | 'loading' | 'success' | 'error';

interface InvoiceApiResponse {
  readonly ok: boolean;
  readonly invoiceRequestId?: string;
  readonly tierCode?: string;
  readonly partnerRefCode?: string | null;
  readonly error?: string;
}

const TIER_CHOICES: ReadonlyArray<{
  readonly code: InvoiceTierOption;
  readonly labelEn: string;
  readonly labelVi: string;
}> = [
  { code: 'BASIC', labelEn: 'Starter — $1,990/yr USD ($199/mo)', labelVi: 'Starter — $1,990/năm USD ($199/tháng)' },
  { code: 'PREMIUM', labelEn: 'Growth — $3,990/yr USD ($399/mo)', labelVi: 'Growth — $3,990/năm USD ($399/tháng)' },
  { code: 'ENTERPRISE', labelEn: 'Premium — $7,990/yr USD ($799/mo)', labelVi: 'Premium — $7,990/năm USD ($799/tháng)' },
  { code: 'MASTER', labelEn: 'VIP MASTER — $4,999 USD One-Time', labelVi: 'VIP MASTER — $4,999 USD Một Lần' },
];

function getInvoiceFormCopy(isVi: boolean) {
  return isVi
    ? {
        invalidFields: 'Vui lòng nhập email công việc và tên doanh nghiệp hợp lệ.',
        genericError: 'Không thể gửi yêu cầu hóa đơn lúc này.',
        networkError: 'Kết nối bị gián đoạn. Vui lòng thử lại hoặc dùng nút Email bên cạnh.',
        emailLabel: 'Email công việc (Work Email)',
        companyLabel: 'Tên Doanh Nghiệp / Tổ Chức',
        companyPlaceholder: 'VD: Acme Media LLC',
        tierLabel: 'Gói Bản Quyền USD',
        railLabel: 'Kênh Thanh Toán Pure USD',
        payoneerLabel: 'Payoneer B2B US ACH (1%) / Thẻ Doanh Nghiệp',
        swiftLabel: 'Chuyển Khoản Quốc Tế SWIFT USD',
        submitLoading: 'Đang gửi yêu cầu hóa đơn USD...',
        submitIdle: 'Gửi Yêu Cầu Hóa Đơn B2B USD',
        mailtoFallback: 'Hoặc gửi qua Email dự phòng',
        successTitle: 'Đã ghi nhận yêu cầu hóa đơn B2B Pure USD!',
        refLabel: 'Mã theo dõi hồ sơ: ',
      }
    : {
        invalidFields: 'Please enter a valid work email and organization name.',
        genericError: 'Unable to submit invoice request.',
        networkError: 'Network error. Please retry or use the pre-filled Email fallback.',
        emailLabel: 'Work Email',
        companyLabel: 'Company / Organization Name',
        companyPlaceholder: 'e.g. Acme Media LLC',
        tierLabel: 'License Tier',
        railLabel: 'Preferred Pure-USD Rail',
        payoneerLabel: 'Payoneer B2B US ACH (1%) / Corporate Card',
        swiftLabel: 'International SWIFT USD Wire',
        submitLoading: 'Submitting B2B USD Invoice Request...',
        submitIdle: 'Submit B2B USD Invoice Request',
        mailtoFallback: 'Email Pre-Filled USD Invoice Request',
        successTitle: 'B2B Pure-USD Invoice Request Recorded!',
        refLabel: 'Tracking Reference: ',
      };
}

function InvoiceFormFeedback({
  status,
  errorMessage,
  invoiceRequestId,
  successTitle,
  refLabel,
}: {
  readonly status: FormStatus;
  readonly errorMessage: string | null;
  readonly invoiceRequestId: string | null;
  readonly successTitle: string;
  readonly refLabel: string;
}) {
  if (status === 'error' && errorMessage) {
    return (
      <div role="alert" className="rounded-xl border border-error/40 bg-surface-container-low px-4 py-3 text-xs font-medium text-error">
        {errorMessage}
      </div>
    );
  }
  if (status !== 'success' || !invoiceRequestId) return null;
  return (
    <div role="status" className="rounded-xl border border-primary/40 bg-surface-container-low px-4 py-3 text-xs text-on-surface space-y-1">
      <p className="font-semibold">{successTitle}</p>
      <p className="text-on-surface-variant">
        {refLabel}
        <span className="font-mono font-semibold text-primary">{invoiceRequestId}</span>
      </p>
    </div>
  );
}

export function B2bInvoiceRequestForm({
  isVi,
  defaultTierCode,
  intent,
  partnerRef,
  invoiceMailtoHref,
}: B2bInvoiceRequestFormProps) {
  const copy = getInvoiceFormCopy(isVi);
  const [workEmail, setWorkEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tierCode, setTierCode] = useState<InvoiceTierOption>(defaultTierCode);
  const [billingRail, setBillingRail] = useState<InvoiceRailOption>('payoneer_ach_card');
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [invoiceRequestId, setInvoiceRequestId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    if (!workEmail.trim() || companyName.trim().length < 2) {
      setStatus('error');
      setErrorMessage(copy.invalidFields);
      return;
    }

    setStatus('loading');
    try {
      const response = await fetch('/api/geo/b2b-vault/invoice-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          workEmail: workEmail.trim(),
          companyName: companyName.trim(),
          tierCode,
          billingRail,
          intent,
          partnerRef: partnerRef ?? undefined,
          locale: isVi ? 'vi' : 'en',
        }),
      });
      const payload = (await response.json()) as InvoiceApiResponse;
      if (!response.ok || !payload.ok || !payload.invoiceRequestId) {
        setStatus('error');
        setErrorMessage(payload.error || copy.genericError);
        return;
      }
      setInvoiceRequestId(payload.invoiceRequestId);
      setStatus('success');
    } catch {
      setStatus('error');
      setErrorMessage(copy.networkError);
    }
  }

  const isLoading = status === 'loading';
  const inputCls =
    'min-h-[44px] w-full rounded-xl border border-outline-variant/40 bg-surface-container-low px-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary';

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="b2b-invoice-work-email" className="block text-xs font-semibold text-on-surface">
            {copy.emailLabel}
          </label>
          <input
            id="b2b-invoice-work-email"
            name="workEmail"
            type="email"
            required
            autoComplete="email"
            disabled={isLoading}
            value={workEmail}
            onChange={(e) => setWorkEmail(e.target.value)}
            placeholder="finance@company.com"
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="b2b-invoice-company" className="block text-xs font-semibold text-on-surface">
            {copy.companyLabel}
          </label>
          <input
            id="b2b-invoice-company"
            name="companyName"
            type="text"
            required
            autoComplete="organization"
            disabled={isLoading}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={copy.companyPlaceholder}
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="b2b-invoice-tier" className="block text-xs font-semibold text-on-surface">
            {copy.tierLabel}
          </label>
          <select
            id="b2b-invoice-tier"
            name="tierCode"
            disabled={isLoading}
            value={tierCode}
            onChange={(e) => setTierCode(e.target.value as InvoiceTierOption)}
            className={`${inputCls} tabular-nums`}
          >
            {TIER_CHOICES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {isVi ? opt.labelVi : opt.labelEn}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="b2b-invoice-rail" className="block text-xs font-semibold text-on-surface">
            {copy.railLabel}
          </label>
          <select
            id="b2b-invoice-rail"
            name="billingRail"
            disabled={isLoading}
            value={billingRail}
            onChange={(e) => setBillingRail(e.target.value as InvoiceRailOption)}
            className={inputCls}
          >
            <option value="payoneer_ach_card">{copy.payoneerLabel}</option>
            <option value="swift_usd_wire">{copy.swiftLabel}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isLoading}
          aria-busy={isLoading}
          data-testid="b2b-invoice-submit"
          className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-pill bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold transition-colors disabled:opacity-60"
        >
          {isLoading ? copy.submitLoading : copy.submitIdle}
        </button>
        <a
          data-testid="b2b-invoice-mailto"
          className="min-h-[44px] inline-flex items-center justify-center px-5 rounded-pill border border-outline-variant/40 bg-surface-container-low hover:bg-surface-container-high text-on-surface text-sm font-medium transition-colors"
          href={invoiceMailtoHref}
        >
          {copy.mailtoFallback}
        </a>
      </div>

      <InvoiceFormFeedback
        status={status}
        errorMessage={errorMessage}
        invoiceRequestId={invoiceRequestId}
        successTitle={copy.successTitle}
        refLabel={copy.refLabel}
      />
    </form>
  );
}
