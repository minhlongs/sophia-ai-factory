/**
 * Zero-Payout Direct-SaaS $ Reconciliation Notice & Per-Source Table
 *
 * Displays non-custodial reconciliation rows computed from Domain B ledger data.
 * Sophia NEVER executes affiliate payouts or holds a 10% escrow; users withdraw
 * 100% directly on each SaaS vendor's partner portal.
 *
 * Layer: app/[locale]/dashboard/affiliates (Presentation)
 * @module app/[locale]/dashboard/affiliates/direct-saas-reconciliation-panel
 */

import React from 'react';
import type {
  DirectSaasReconciliationReport,
  DirectSaasReconciliationRow,
  DirectSaasVarianceAlert,
} from '@/land/affiliates/reconciliation/direct-saas-reconciliation-ledger';
import type { DashboardLoadState } from '@/land/affiliates/dashboard/dashboard-load-state';
import { formatCockpitCurrency } from '@/land/affiliates/dashboard/components/affiliate-cockpit-copy';

interface DirectSaasReconciliationPanelProps {
  report: DirectSaasReconciliationReport;
  isVi: boolean;
  loadState?: DashboardLoadState;
}

function getVarianceBadge(alert: DirectSaasVarianceAlert, isVi: boolean): {
  label: string;
  className: string;
} {
  switch (alert) {
    case 'vendor_underreported':
      return {
        label: isVi ? 'Hãng báo thiếu $' : 'Vendor Underreported',
        className: 'bg-destructive/15 text-destructive',
      };
    case 'pending_sync':
      return {
        label: isVi ? 'Chờ hãng đồng bộ' : 'Pending Sync',
        className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      };
    default:
      return {
        label: isVi ? 'Khớp số liệu' : 'Matched',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      };
  }
}

function SourceClassificationBadge({
  row,
  isVi,
}: {
  row: DirectSaasReconciliationRow;
  isVi: boolean;
}) {
  if (row.isBlockedIntermediaryLegacy) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        {isVi ? 'Trung gian cũ' : 'Legacy Middleman'}
      </span>
    );
  }
  if (row.isDirectBrandSaas) {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
        {isVi ? 'Trực tiếp Hãng SaaS' : 'Direct Brand SaaS'}
      </span>
    );
  }
  return null;
}

function DirectSaasReconciliationTableRow({
  row,
  isVi,
}: {
  row: DirectSaasReconciliationRow;
  isVi: boolean;
}) {
  const badge = getVarianceBadge(row.varianceAlert, isVi);
  const mixedLabel = isVi ? 'Đa tiền tệ' : 'Mixed FX';
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-foreground">{row.brandName}</span>
          <SourceClassificationBadge row={row} isVi={isVi} />
        </div>
      </td>
      <td className="px-4 py-3 font-mono text-xs text-amber-600 dark:text-amber-400">
        {row.amountsAvailable
          ? formatCockpitCurrency(row.pendingVendorClearanceCents, row.currency)
          : mixedLabel}
      </td>
      <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
        {row.amountsAvailable
          ? formatCockpitCurrency(row.verifiedSelfWithdrawableCents, row.currency)
          : mixedLabel}
      </td>
      <td className="px-4 py-3 font-mono text-xs text-foreground">
        {row.amountsAvailable
          ? formatCockpitCurrency(row.alreadyWithdrawnOnVendorCents, row.currency)
          : mixedLabel}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
        >
          {badge.label}
        </span>
      </td>
      <td className="px-4 py-3 text-xs">
        {row.partnerPortalUrl ? (
          <a
            href={row.partnerPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {isVi ? 'Mở cổng đối tác hãng' : 'Open Vendor Portal'}
          </a>
        ) : (
          <span className="text-muted-foreground">
            {isVi ? 'Tự rút trực tiếp tại web hãng' : 'Self-withdraw on vendor portal'}
          </span>
        )}
      </td>
    </tr>
  );
}

const PANEL_COPY = {
  vi: {
    ariaLabel: 'Đối soát $ trực tiếp từ hãng SaaS',
    title: 'Sổ Đối Soát $ Trực Tiếp Hãng SaaS — Không Payout Qua Sophia',
    badge: '$0 PAYOUT QUA SOPHIA · 0% HOLDBACK',
    notice:
      'Sophia chỉ đối soát Click, SubID, hoa hồng chờ hãng duyệt và chênh lệch $. Sophia không giữ tiền và không chi trả hộ — bạn đăng nhập trực tiếp cổng đối tác của từng hãng SaaS để tự rút 100% hoa hồng.',
    legacyWarning:
      'Phát hiện dữ liệu lịch sử từ sàn trung gian (PartnerStack/Impact/ClickBank/...). Vui lòng chuyển sang chương trình affiliate trực tiếp của hãng SaaS (Direct / FirstPromoter / Tolt / Rewardful / PromoteKit) để nhận 100% trực tiếp.',
    empty:
      'Chưa có nguồn đối soát $ trực tiếp nào được đồng bộ. Khi hãng SaaS (Direct, FirstPromoter, Tolt, Rewardful, PromoteKit) gửi postback hoặc sao kê, bảng đối soát và đường dẫn tự rút sẽ hiển thị tại đây.',
    unavailable:
      'Không thể tải dữ liệu đối soát $ trực tiếp lúc này — đây không phải số không.',
    colSource: 'Nguồn / Hãng SaaS',
    colPending: 'Chờ Hãng Duyệt',
    colWithdrawable: 'Sẵn Sàng Tự Rút',
    colWithdrawn: 'Đã Rút Tại Hãng',
    colVariance: 'Đối Soát Chênh Lệch',
    colWithdrawal: 'Rút Trực Tiếp',
  },
  en: {
    ariaLabel: 'Direct SaaS $ reconciliation ledger',
    title: 'Direct SaaS $ Reconciliation Ledger — Zero Sophia Payout',
    badge: '$0 SOPHIA PAYOUT · 0% HOLDBACK',
    notice:
      'Sophia reconciles clicks, SubIDs, pending vendor clearance, and $ variance only. Sophia never holds funds or executes payouts — log into each SaaS vendor partner portal to self-withdraw 100% directly.',
    legacyWarning:
      'Legacy intermediary network rows detected. Migrate active campaigns to direct SaaS brand partner programs (Direct / FirstPromoter / Tolt / Rewardful / PromoteKit) for direct self-withdrawal.',
    empty:
      'No direct SaaS reconciliation rows synced yet. Once direct SaaS vendors (Direct, FirstPromoter, Tolt, Rewardful, PromoteKit) report conversions, reconciled $ amounts and self-withdrawal status will appear here.',
    unavailable:
      'Direct SaaS reconciliation data is unavailable right now — this is not zero.',
    colSource: 'SaaS Brand / Source',
    colPending: 'Pending Vendor',
    colWithdrawable: 'Self-Withdrawable',
    colWithdrawn: 'Withdrawn Receipt',
    colVariance: 'Variance Check',
    colWithdrawal: 'Direct Withdrawal',
  },
} as const;

export function DirectSaasReconciliationPanel({
  report,
  isVi,
  loadState = 'ready',
}: DirectSaasReconciliationPanelProps) {
  const copy = PANEL_COPY[isVi ? 'vi' : 'en'];
  const isUnavailable =
    loadState === 'error' || loadState === 'unauthenticated' || loadState === 'unconnected';

  return (
    <section
      aria-label={copy.ariaLabel}
      className="rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm space-y-4"
    >
      <div
        data-testid="zero-payout-reconciliation-notice"
        className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-1"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-foreground">{copy.title}</h2>
          <span className="inline-flex items-center rounded-md bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            {copy.badge}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{copy.notice}</p>
      </div>

      {report.hasBlockedIntermediaryLegacy && (
        <div
          role="status"
          data-testid="intermediary-legacy-warning"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300"
        >
          {copy.legacyWarning}
        </div>
      )}

      {isUnavailable && report.rows.length === 0 ? (
        <div
          data-testid="direct-saas-reconciliation-unavailable"
          className="rounded-lg border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground"
        >
          {copy.unavailable}
        </div>
      ) : report.rows.length === 0 ? (
        <div
          data-testid="direct-saas-reconciliation-empty"
          className="rounded-lg border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground"
        >
          {copy.empty}
        </div>
      ) : (
        <div className="overflow-x-auto" data-testid="direct-saas-reconciliation-table">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{copy.colSource}</th>
                <th className="px-4 py-3">{copy.colPending}</th>
                <th className="px-4 py-3">{copy.colWithdrawable}</th>
                <th className="px-4 py-3">{copy.colWithdrawn}</th>
                <th className="px-4 py-3">{copy.colVariance}</th>
                <th className="px-4 py-3">{copy.colWithdrawal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.rows.map((row) => (
                <DirectSaasReconciliationTableRow key={row.sourceKey} row={row} isVi={isVi} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
