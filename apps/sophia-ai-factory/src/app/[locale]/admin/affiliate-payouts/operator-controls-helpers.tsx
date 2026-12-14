'use client';

/**
 * Helper UI components & CSRF/step-up auth helpers for Solo Operator Controls.
 *
 * Layer: land (Admin UI Client Component)
 * @module app/[locale]/admin/affiliate-payouts/operator-controls-helpers
 */

import React, { useState } from 'react';

export interface ToggleCardProps {
  title: string;
  badge: string;
  description: string;
  buttonLabel: string;
  busy: boolean;
  primary?: boolean;
  message: string | null;
  error: string | null;
  onClick: () => void;
}

export function ToggleControlCard({
  title,
  badge,
  description,
  buttonLabel,
  busy,
  primary = false,
  message,
  error,
  onClick,
}: ToggleCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-outline-variant/20 bg-surface-container p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-sm font-semibold text-on-surface">{title}</h2>
        <span className="rounded-full bg-surface-container-highest px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
          {badge}
        </span>
      </div>
      <p className="font-body text-xs text-on-surface-variant">{description}</p>
      <button
        type="button"
        disabled={busy}
        onClick={onClick}
        className={
          primary
            ? 'min-h-[44px] w-full rounded-xl bg-primary px-4 py-2 font-body text-sm font-semibold text-on-primary disabled:opacity-50'
            : 'min-h-[44px] w-full rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-4 py-2 font-body text-sm font-semibold text-on-surface disabled:opacity-50'
        }
      >
        {buttonLabel}
      </button>
      {message && <p className="font-body text-xs text-primary">{message}</p>}
      {error && <p role="alert" className="font-body text-xs text-error">{error}</p>}
    </div>
  );
}

export interface DualRailPreviewSummary {
  batchId: string;
  itemCount: number;
  totalUsdtAmount: number;
}

export async function fetchUsdtBatchPreview(): Promise<
  { ok: true; preview: DualRailPreviewSummary } | { ok: false; error?: string }
> {
  const res = await fetch('/api/admin/payouts/dual-rail?rail=USDT', { method: 'GET', credentials: 'include' });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    batch?: { batchId?: string; itemCount?: number; items?: unknown[]; totalUsdtAmount?: number };
  };
  if (!res.ok || !data.batch) return { ok: false, error: data.error };
  return {
    ok: true,
    preview: {
      batchId: data.batch.batchId ?? 'preview',
      itemCount:
        typeof data.batch.itemCount === 'number'
          ? data.batch.itemCount
          : Array.isArray(data.batch.items)
            ? data.batch.items.length
            : 0,
      totalUsdtAmount: typeof data.batch.totalUsdtAmount === 'number' ? data.batch.totalUsdtAmount : 0,
    },
  };
}

export async function postJsonWithCsrf(
  url: string,
  body: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const { getCsrfHeaders } = await import('@/seed/security/use-csrf-token');
  return fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extraHeaders, ...getCsrfHeaders() },
    body: JSON.stringify(body),
  });
}

export function isStepUpAuthRequired(status: number, data: { reason?: string }): boolean {
  return (
    (status === 401 || status === 403) &&
    (data.reason === 'no-challenge' ||
      data.reason === 'expired' ||
      data.reason === 'invalid' ||
      data.reason === 'reauth_required')
  );
}

interface StepUpAuthPromptProps {
  locale: 'vi' | 'en';
  onVerified: () => Promise<void>;
  onCancel: () => void;
}

export function StepUpAuthPrompt({ locale, onVerified, onCancel }: StepUpAuthPromptProps) {
  const isVi = locale === 'vi';
  const t = (vi: string, en: string) => (isVi ? vi : en);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setError(t('Vui lòng nhập mật khẩu quản trị.', 'Please enter your admin password.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await postJsonWithCsrf('/api/auth/admin-challenge', { password });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? t('Xác thực thất bại.', 'Re-authentication failed.'));
        return;
      }
      setPassword('');
      await onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="col-span-full space-y-3 rounded-xl border border-primary/40 bg-surface-container p-4"
    >
      <p className="font-headline text-sm font-semibold text-on-surface">
        {t('Xác nhận lại mật khẩu quản trị (ASVS V3.5.1)', 'Confirm Admin Password (ASVS V3.5.1)')}
      </p>
      <p className="font-body text-xs text-on-surface-variant">
        {t(
          'Nút khẩn cấp yêu cầu xác thực lại trong 5 phút gần nhất. Nhập mật khẩu để tiếp tục tự động.',
          'Emergency kill-switches require recent re-authentication (5-minute window). Enter your password to continue.',
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          type="password"
          value={password}
          disabled={busy}
          autoComplete="current-password"
          onChange={(ev) => setPassword(ev.target.value)}
          placeholder={t('Mật khẩu quản trị', 'Admin password')}
          className="min-h-[44px] flex-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 font-body text-sm text-on-surface"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] rounded-xl bg-primary px-4 py-2 font-body text-sm font-semibold text-on-primary disabled:opacity-50"
        >
          {busy ? t('Đang xác thực...', 'Verifying...') : t('Xác nhận & Tiếp tục', 'Verify & Continue')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="min-h-[44px] rounded-xl border border-outline-variant/40 px-4 py-2 font-body text-sm text-on-surface"
        >
          {t('Hủy', 'Cancel')}
        </button>
      </div>
      {error && <p role="alert" className="font-body text-xs text-error">{error}</p>}
    </form>
  );
}

export interface UsdtBatchCardProps {
  title: string;
  summaryText: string;
  previewLabel: string;
  executeLabel: string;
  busy: 'preview' | 'execute' | null;
  executeDisabled: boolean;
  message: string | null;
  error: string | null;
  onPreview: () => void;
  onExecute: () => void;
}

export function UsdtBatchCard({
  title,
  summaryText,
  previewLabel,
  executeLabel,
  busy,
  executeDisabled,
  message,
  error,
  onPreview,
  onExecute,
}: UsdtBatchCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-outline-variant/20 bg-surface-container p-4">
      <h2 className="font-headline text-sm font-semibold text-on-surface">{title}</h2>
      <p className="font-mono text-xs text-on-surface-variant tabular-nums">{summaryText}</p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={onPreview}
          className="min-h-[44px] flex-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 font-body text-xs font-semibold text-on-surface disabled:opacity-50"
        >
          {previewLabel}
        </button>
        <button
          type="button"
          disabled={busy !== null || executeDisabled}
          onClick={onExecute}
          className="min-h-[44px] flex-1 rounded-xl bg-primary px-3 py-2 font-body text-xs font-semibold text-on-primary disabled:opacity-50"
        >
          {executeLabel}
        </button>
      </div>
      {message && <p className="font-body text-xs text-primary">{message}</p>}
      {error && <p role="alert" className="font-body text-xs text-error">{error}</p>}
    </div>
  );
}
