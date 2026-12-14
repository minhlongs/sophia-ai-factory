'use client';

/**
 * Admin Affiliate Payouts — Decision UI
 *
 * Renders payouts awaiting approval with per-row approve / reject actions.
 * Rejection is blocked until a reason is supplied, because the partner sees
 * that reason. Both actions post to the admin route with the row's current
 * OCC version; a 409 means another admin already acted on that row.
 *
 * Layer: land (Admin UI Client Component)
 *
 * @module app/[locale]/admin/affiliate-payouts/affiliate-payouts-client
 */

import React, { useState } from 'react';
import type { PayoutListRow } from '@/app/api/admin/affiliate-payouts/route-helpers';
import { OperatorControlsPanel } from './operator-controls-panel';

interface AffiliatePayoutsClientProps {
  initialPayouts: PayoutListRow[];
  locale: 'vi' | 'en';
  loadError: string | null;
  adminId: string;
  initialPayoutFrozen?: boolean;
  initialQuiescenceActive?: boolean;
}

interface DecisionState {
  [payoutId: string]: {
    pending: boolean;
    pendingAction: 'approve' | 'reject' | null;
    error: string | null;
  };
}

function formatMoney(cents: number, currency: string, locale: 'vi' | 'en'): string {
  const value = (cents / 100).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value} ${currency}`;
}

export function AffiliatePayoutsClient({
  initialPayouts,
  locale,
  initialPayoutFrozen = false,
  initialQuiescenceActive = false,
}: AffiliatePayoutsClientProps) {
  const isVi = locale === 'vi';
  const [payouts, setPayouts] = useState<PayoutListRow[]>(initialPayouts);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [state, setState] = useState<DecisionState>({});

  const t = (vi: string, en: string) => (isVi ? vi : en);

  function setRowState(
    payoutId: string,
    next: {
      pending?: boolean;
      pendingAction?: 'approve' | 'reject' | null;
      error?: string | null;
    },
  ) {
    setState((prev) => ({
      ...prev,
      [payoutId]: {
        pending: next.pending ?? prev[payoutId]?.pending ?? false,
        pendingAction:
          next.pendingAction !== undefined
            ? next.pendingAction
            : prev[payoutId]?.pendingAction ?? null,
        error: next.error !== undefined ? next.error : prev[payoutId]?.error ?? null,
      },
    }));
  }

  async function submitDecision(payout: PayoutListRow, decision: 'approve' | 'reject') {
    const reason = reasons[payout.id]?.trim() ?? '';
    if (decision === 'reject' && reason.length < 3) {
      setRowState(payout.id, {
        error: t(
          'Vui lòng nhập lý do (tối thiểu 3 ký tự).',
          'A reason of at least 3 characters is required.',
        ),
      });
      return;
    }

    setRowState(payout.id, { pending: true, pendingAction: decision, error: null });

    try {
      const { getCsrfHeaders } = await import('@/seed/security/use-csrf-token');
      const response = await fetch('/api/admin/affiliate-payouts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          payoutId: payout.id,
          currentVersion: payout.version,
          decision,
          ...(decision === 'reject' ? { reason } : {}),
        }),
      });

      if (response.status === 409) {
        setRowState(payout.id, {
          pending: false,
          pendingAction: null,
          error: t(
            'Người quản trị khác đã xử lý khoản này.',
            'Another admin already actioned this payout.',
          ),
        });
        return;
      }

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setRowState(payout.id, {
          pending: false,
          pendingAction: null,
          error: payload.error ?? t('Xử lý thất bại.', 'Request failed.'),
        });
        return;
      }

      setPayouts((prev) => prev.filter((row) => row.id !== payout.id));
    } catch (err) {
      setRowState(payout.id, {
        pending: false,
        pendingAction: null,
        error: err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'),
      });
    }
  }

  return (
    <div className="space-y-6 font-body text-on-surface">
      <OperatorControlsPanel
        locale={locale}
        initialPayoutFrozen={initialPayoutFrozen}
        initialQuiescenceActive={initialQuiescenceActive}
      />
      {payouts.length === 0 ? (
        <div className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-8 text-center font-body text-sm text-on-surface-variant">
          {t('Không có khoản chi trả nào chờ duyệt.', 'No payouts are awaiting approval.')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/25 bg-surface-container-low">
          <table className="w-full min-w-[640px] text-left font-body text-sm">
            <thead className="bg-surface-container font-headline text-xs uppercase tracking-wide text-on-surface-variant">
              <tr>
                <th scope="col" className="px-4 py-3">
                  {t('Mã chi trả', 'Reference')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('Đối tác', 'Partner')}
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  {t('Số tiền', 'Amount')}
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  {t('Số hoa hồng', 'Commissions')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('Quyết định', 'Decision')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25">
              {payouts.map((payout) => {
                const rowState = state[payout.id];
                const isPending = rowState?.pending === true;
                const reason = reasons[payout.id] ?? '';

                return (
                  <tr key={payout.id} className="bg-surface-container-low">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 font-mono text-xs font-semibold text-on-primary-container">
                        {payout.payout_reference}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-on-surface-variant">
                      {payout.partner_id}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-on-surface tabular-nums">
                      {formatMoney(payout.amount_cents, payout.currency, locale)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-on-surface-variant tabular-nums">
                      {payout.commission_count.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}
                    </td>
                    <td className="space-y-2.5 px-4 py-3">
                      <input
                        type="text"
                        value={reason}
                        disabled={isPending}
                        aria-label={t('Lý do từ chối (bắt buộc)', 'Rejection reason (required)')}
                        onChange={(event) =>
                          setReasons((prev) => ({ ...prev, [payout.id]: event.target.value }))
                        }
                        placeholder={t('Lý do từ chối (bắt buộc)', 'Rejection reason (required)')}
                        className="min-h-[44px] w-full rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => submitDecision(payout, 'approve')}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-4 py-2 font-headline text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {isPending && rowState?.pendingAction === 'approve'
                            ? t('Đang xử lý…', 'Working…')
                            : t('Duyệt', 'Approve')}
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => submitDecision(payout, 'reject')}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-error-container px-4 py-2 font-headline text-xs font-semibold text-on-error-container transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {isPending && rowState?.pendingAction === 'reject'
                            ? t('Đang xử lý…', 'Working…')
                            : t('Từ chối', 'Reject')}
                        </button>
                      </div>
                      {rowState?.error ? (
                        <p
                          role="alert"
                          className="rounded-xl bg-error-container px-3 py-2 font-body text-xs font-medium text-on-error-container"
                        >
                          {rowState.error}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
