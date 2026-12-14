'use client';

/**
 * Solo Operator Emergency Controls Panel for /[locale]/admin/affiliate-payouts
 *
 * Exposes 3 live operator controls:
 * 1. Payout Freeze Kill-Switch (GET/POST /api/admin/payout-freeze)
 * 2. Publishing Quiescence (GET/POST /api/admin/publishing-quiescence)
 * 3. USDT Dual-Rail Batch Preview & Execute (GET/POST /api/admin/payouts/dual-rail)
 *
 * Layer: land (Admin UI Client Component)
 * @module app/[locale]/admin/affiliate-payouts/operator-controls-panel
 */

import React, { useState } from 'react';
import {
  ToggleControlCard,
  StepUpAuthPrompt,
  postJsonWithCsrf,
  isStepUpAuthRequired,
} from './operator-controls-helpers';

interface DualRailPreviewSummary {
  batchId: string;
  itemCount: number;
  totalUsdtAmount: number;
}

interface OperatorControlsPanelProps {
  locale: 'vi' | 'en';
  initialPayoutFrozen: boolean;
  initialQuiescenceActive: boolean;
}

export function OperatorControlsPanel({
  locale,
  initialPayoutFrozen,
  initialQuiescenceActive,
}: OperatorControlsPanelProps) {
  const isVi = locale === 'vi';
  const t = (vi: string, en: string) => (isVi ? vi : en);

  const [payoutFrozen, setPayoutFrozen] = useState(initialPayoutFrozen);
  const [freezeBusy, setFreezeBusy] = useState(false);
  const [freezeMsg, setFreezeMsg] = useState<string | null>(null);
  const [freezeErr, setFreezeErr] = useState<string | null>(null);

  const [quiescenceActive, setQuiescenceActive] = useState(initialQuiescenceActive);
  const [quiescenceBusy, setQuiescenceBusy] = useState(false);
  const [quiescenceMsg, setQuiescenceMsg] = useState<string | null>(null);
  const [quiescenceErr, setQuiescenceErr] = useState<string | null>(null);

  const [pendingRetry, setPendingRetry] = useState<'freeze' | 'quiescence' | null>(null);

  const [batchBusy, setBatchBusy] = useState<'preview' | 'execute' | null>(null);
  const [batchPreview, setBatchPreview] = useState<DualRailPreviewSummary | null>(null);
  const [batchMsg, setBatchMsg] = useState<string | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);

  async function togglePayoutFreeze() {
    setFreezeBusy(true);
    setFreezeErr(null);
    setFreezeMsg(null);
    const next = !payoutFrozen;
    try {
      const res = await postJsonWithCsrf('/api/admin/payout-freeze', { frozen: next });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
        if (isStepUpAuthRequired(res.status, data)) {
          setPendingRetry('freeze');
          return;
        }
        setFreezeErr(data.error ?? t('Không thể cập nhật khóa chi trả.', 'Failed to update payout freeze.'));
        return;
      }
      setPayoutFrozen(next);
      setFreezeMsg(
        next
          ? t('Đã ĐÓNG BĂNG toàn bộ lệnh chi trả USDT.', 'All outgoing USDT payouts are now FROZEN.')
          : t('Đã MỞ KHÓA lệnh chi trả USDT (vẫn duyệt tay 100%).', 'USDT payouts UNFROZEN (100% manual approval active).'),
      );
    } catch (err) {
      setFreezeErr(err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'));
    } finally {
      setFreezeBusy(false);
    }
  }

  async function toggleQuiescence() {
    setQuiescenceBusy(true);
    setQuiescenceErr(null);
    setQuiescenceMsg(null);
    const next = !quiescenceActive;
    try {
      const res = await postJsonWithCsrf('/api/admin/publishing-quiescence', { active: next });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
        if (isStepUpAuthRequired(res.status, data)) {
          setPendingRetry('quiescence');
          return;
        }
        setQuiescenceErr(data.error ?? t('Không thể cập nhật tạm dừng publish.', 'Failed to update publishing quiescence.'));
        return;
      }
      setQuiescenceActive(next);
      setQuiescenceMsg(
        next
          ? t('Đã tạm dừng toàn bộ hàng đợi publish.', 'Publishing queue is now quiesced.')
          : t('Đã mở lại hàng đợi publish.', 'Publishing queue resumed.'),
      );
    } catch (err) {
      setQuiescenceErr(err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'));
    } finally {
      setQuiescenceBusy(false);
    }
  }

  async function previewUsdtBatch() {
    setBatchBusy('preview');
    setBatchErr(null);
    setBatchMsg(null);
    try {
      const res = await fetch('/api/admin/payouts/dual-rail?rail=USDT', { method: 'GET', credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        batch?: { batchId?: string; itemCount?: number; items?: unknown[]; totalUsdtAmount?: number };
      };
      if (!res.ok || !data.batch) {
        setBatchErr(data.error ?? t('Không thể xem trước batch USDT.', 'Failed to preview USDT batch.'));
        return;
      }
      setBatchPreview({
        batchId: data.batch.batchId ?? 'preview',
        itemCount:
          typeof data.batch.itemCount === 'number'
            ? data.batch.itemCount
            : Array.isArray(data.batch.items)
              ? data.batch.items.length
              : 0,
        totalUsdtAmount: typeof data.batch.totalUsdtAmount === 'number' ? data.batch.totalUsdtAmount : 0,
      });
      setBatchMsg(t('Đã tải bản xem trước batch USDT.', 'USDT batch preview loaded.'));
    } catch (err) {
      setBatchErr(err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'));
    } finally {
      setBatchBusy(null);
    }
  }

  async function executeUsdtBatch() {
    setBatchBusy('execute');
    setBatchErr(null);
    setBatchMsg(null);
    try {
      const idempotencyKey = `admin_usdt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
      const res = await postJsonWithCsrf(
        '/api/admin/payouts/dual-rail',
        { action: 'execute', rail: 'USDT' },
        { 'Idempotency-Key': idempotencyKey },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBatchErr(data.error ?? t('Chạy batch USDT thất bại.', 'USDT batch execution failed.'));
        return;
      }
      setBatchMsg(t('Đã gửi lệnh chi trả batch USDT thành công.', 'USDT batch payout dispatched successfully.'));
    } catch (err) {
      setBatchErr(err instanceof Error ? err.message : t('Lỗi kết nối.', 'Network error.'));
    } finally {
      setBatchBusy(null);
    }
  }

  return (
    <section
      aria-label={t('Bảng điều khiển Solo Operator', 'Solo Operator Controls')}
      className="grid gap-4 rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 md:grid-cols-3"
    >
      <ToggleControlCard
        title={t('1. Khóa Chi Trả (Payout Freeze)', '1. Payout Freeze')}
        badge={payoutFrozen ? t('ĐANG KHÓA', 'FROZEN') : t('ĐANG MỞ', 'ACTIVE')}
        description={t('Ngưỡng tự động duyệt: $0 (100% duyệt tay).', 'Auto-approve ceiling: $0 (100% manual review).')}
        buttonLabel={
          freezeBusy
            ? t('Đang cập nhật...', 'Updating...')
            : payoutFrozen
              ? t('Mở khóa chi trả', 'Unfreeze Payouts')
              : t('Đóng băng chi trả ngay', 'Freeze Payouts Now')
        }
        busy={freezeBusy}
        primary
        message={freezeMsg}
        error={freezeErr}
        onClick={togglePayoutFreeze}
      />
      <ToggleControlCard
        title={t('2. Tạm Dừng Publish', '2. Publishing Quiescence')}
        badge={quiescenceActive ? t('TẠM DỪNG', 'QUIESCED') : t('HOẠT ĐỘNG', 'LIVE')}
        description={t('Đóng băng hàng đợi đăng video không mất dữ liệu.', 'Non-destructive pause for scheduled/direct publish queue.')}
        buttonLabel={
          quiescenceBusy
            ? t('Đang cập nhật...', 'Updating...')
            : quiescenceActive
              ? t('Mở lại Publish', 'Resume Publishing')
              : t('Tạm dừng Publish', 'Pause Publishing')
        }
        busy={quiescenceBusy}
        message={quiescenceMsg}
        error={quiescenceErr}
        onClick={toggleQuiescence}
      />
      <div className="space-y-3 rounded-xl border border-outline-variant/20 bg-surface-container p-4">
        <h2 className="font-headline text-sm font-semibold text-on-surface">
          {t('3. Chi Trả Lô USDT (Dual-Rail)', '3. USDT Batch Payout')}
        </h2>
        <p className="font-mono text-xs text-on-surface-variant tabular-nums">
          {batchPreview
            ? `${batchPreview.itemCount} ${t('đối tác', 'items')} · $${batchPreview.totalUsdtAmount.toFixed(2)} USDT`
            : t('Chưa tải bản xem trước.', 'Preview not loaded yet.')}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={batchBusy !== null}
            onClick={previewUsdtBatch}
            className="min-h-[44px] flex-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 font-body text-xs font-semibold text-on-surface disabled:opacity-50"
          >
            {batchBusy === 'preview' ? t('Đang tải...', 'Loading...') : t('Xem Preview', 'Preview')}
          </button>
          <button
            type="button"
            disabled={batchBusy !== null || payoutFrozen}
            onClick={executeUsdtBatch}
            className="min-h-[44px] flex-1 rounded-xl bg-primary px-3 py-2 font-body text-xs font-semibold text-on-primary disabled:opacity-50"
          >
            {batchBusy === 'execute' ? t('Đang chạy...', 'Running...') : t('Chạy Batch', 'Execute')}
          </button>
        </div>
        {batchMsg && <p className="font-body text-xs text-primary">{batchMsg}</p>}
        {batchErr && <p role="alert" className="font-body text-xs text-error">{batchErr}</p>}
      </div>
      {pendingRetry && (
        <StepUpAuthPrompt
          locale={locale}
          onCancel={() => setPendingRetry(null)}
          onVerified={async () => {
            const action = pendingRetry;
            setPendingRetry(null);
            if (action === 'freeze') await togglePayoutFreeze();
            else if (action === 'quiescence') await toggleQuiescence();
          }}
        />
      )}
    </section>
  );
}
