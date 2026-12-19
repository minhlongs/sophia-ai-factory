'use client';

import React, { useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

export type StepUpLocale = 'vi' | 'en';
type StepUpMethod = 'otp' | 'mfa' | 'password';

export interface AdminStepUpDialogProps {
  open: boolean;
  locale: StepUpLocale;
  onClose: () => void;
  onVerified: () => void | Promise<void>;
}

const STEP_UP_REASONS = new Set(['no-challenge', 'expired', 'invalid']);
const STEP_UP_ERRORS = new Set([
  'Re-authentication required',
  'RECENT_AUTH_REQUIRED',
  'recent_auth_required',
]);

export function isStepUpRequiredResponse(
  status: number,
  data: { reason?: string; error?: string },
): boolean {
  if (status !== 401 && status !== 403) return false;
  if (data.reason && STEP_UP_REASONS.has(data.reason)) return true;
  if (data.error && STEP_UP_ERRORS.has(data.error)) return true;
  return false;
}

const COPY = {
  en: {
    title: 'Confirm Admin Identity',
    subtitle: 'Complete step-up verification to apply this security change.',
    tabOtp: 'Email OTP',
    tabMfa: 'Authenticator',
    tabPassword: 'Password',
    sendOtp: 'Send 6-Digit Email Code',
    sendingOtp: 'Sending...',
    otpSent: 'A 6-digit verification code was sent to your admin email (valid 5 min).',
    otpPlaceholder: 'Enter 6-digit email code',
    mfaPlaceholder: 'Enter 6-digit authenticator code',
    passwordPlaceholder: 'Enter admin password',
    verify: 'Verify & Continue',
    verifying: 'Verifying...',
    cancel: 'Cancel',
    fallbackError: 'Verification failed. Please check your code and try again.',
  },
  vi: {
    title: 'Xác thực lại quyền Quản trị',
    subtitle: 'Hoàn tất bước xác thực bảo mật để áp dụng thay đổi này.',
    tabOtp: 'Email OTP',
    tabMfa: 'Ứng dụng MFA',
    tabPassword: 'Mật khẩu',
    sendOtp: 'Gửi mã 6 số qua Email',
    sendingOtp: 'Đang gửi...',
    otpSent: 'Mã xác thực 6 số đã được gửi tới email quản trị (hiệu lực 5 phút).',
    otpPlaceholder: 'Nhập mã 6 số từ email',
    mfaPlaceholder: 'Nhập mã 6 số từ ứng dụng xác thực',
    passwordPlaceholder: 'Nhập mật khẩu quản trị',
    verify: 'Xác thực & Tiếp tục',
    verifying: 'Đang xác thực...',
    cancel: 'Hủy',
    fallbackError: 'Xác thực thất bại. Vui lòng kiểm tra mã và thử lại.',
  },
} as const;

export function AdminStepUpDialog({
  open,
  locale,
  onClose,
  onVerified,
}: AdminStepUpDialogProps) {
  const t = COPY[locale];
  const [method, setMethod] = useState<StepUpMethod>('otp');
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const switchMethod = (next: StepUpMethod) => {
    setMethod(next);
    setValue('');
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const handleSendOtp = async () => {
    setSending(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/auth/admin-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({ action: 'send_otp' }),
      });
      const data = (await res.json()) as { error?: string; reason?: string };
      if (!res.ok) {
        setErrorMsg(data.error || t.fallbackError);
        return;
      }
      setStatusMsg(t.otpSent);
    } catch {
      setErrorMsg(t.fallbackError);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setErrorMsg(null);
    const payload =
      method === 'otp'
        ? { otpCode: trimmed }
        : method === 'mfa'
          ? { mfaCode: trimmed }
          : { password: trimmed };

    try {
      const res = await fetch('/api/auth/admin-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || t.fallbackError);
        return;
      }
      setValue('');
      setStatusMsg(null);
      setErrorMsg(null);
      await onVerified();
    } catch {
      setErrorMsg(t.fallbackError);
    } finally {
      setSubmitting(false);
    }
  };

  const placeholder =
    method === 'otp'
      ? t.otpPlaceholder
      : method === 'mfa'
        ? t.mfaPlaceholder
        : t.passwordPlaceholder;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-step-up-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg">
        <div className="space-y-1">
          <h2 id="admin-step-up-title" className="text-lg font-semibold text-foreground">
            {t.title}
          </h2>
          <p className="text-sm text-muted-foreground">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1">
          {(['otp', 'mfa', 'password'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => switchMethod(tab)}
              className={`min-h-[44px] rounded-lg px-2 text-xs font-medium transition ${
                method === tab
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab === 'otp' ? t.tabOtp : tab === 'mfa' ? t.tabMfa : t.tabPassword}
            </button>
          ))}
        </div>

        {method === 'otp' && (
          <button
            type="button"
            disabled={sending || submitting}
            onClick={() => void handleSendOtp()}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-secondary px-4 text-xs font-semibold text-secondary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {sending ? t.sendingOtp : t.sendOtp}
          </button>
        )}

        {statusMsg && (
          <div
            role="status"
            className="rounded-xl border border-border bg-muted px-3 py-2 text-xs text-foreground"
          >
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <input
            type={method === 'password' ? 'password' : 'text'}
            inputMode={method === 'password' ? undefined : 'numeric'}
            maxLength={method === 'password' ? 128 : 6}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            required
            className="min-h-[44px] w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-ring"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-4 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || !value.trim()}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? t.verifying : t.verify}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
