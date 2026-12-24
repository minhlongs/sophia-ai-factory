/**
 * Subviews for Open-Core Portability Panel (Features Matrix & Bundle Box)
 *
 * @module components/settings/open-core-portability-subviews
 */

'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { CheckCircle2, Download, Lock, Shield, Upload } from 'lucide-react';
import type { FeatureGateEvaluation } from '@/seed/config/edition-config';

function useIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return false;
  }
}

export interface FeaturesMatrixViewProps {
  readonly edition?: string;
  readonly userTier?: string;
  readonly features: readonly FeatureGateEvaluation[];
  readonly onSelectGate: (gate: FeatureGateEvaluation) => void;
}

export function FeaturesMatrixView({
  edition = 'community',
  userTier,
  features,
  onSelectGate,
}: FeaturesMatrixViewProps) {
  const isVi = useIsVi();

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-on-surface flex items-center gap-2">
          <Shield className="w-5 h-5 text-secondary" />
          <span>
            {isVi
              ? 'Phiên bản nền tảng & quyền sử dụng tính năng'
              : 'Open-Core Edition & Entitlement Matrix'}
          </span>
        </h2>
        <p className="text-xs text-on-surface-variant mt-1">
          {isVi ? 'Phiên bản đang dùng: ' : 'Active Edition: '}
          <strong className="uppercase">{edition}</strong>
          {userTier
            ? isVi
              ? ` • Gói tài khoản: ${userTier}`
              : ` • Account Tier: ${userTier}`
            : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {features.map((gate) => (
          <div
            key={gate.feature.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-outline-variant/25 bg-surface-container-low p-3 text-xs"
          >
            <div className="min-w-0">
              <div className="font-semibold text-on-surface">
                {isVi ? gate.feature.titleVi : gate.feature.titleEn}
              </div>
              <div className="text-[11px] text-on-surface-variant">
                {isVi
                  ? `Phạm vi: ${gate.feature.scope} • Gói tối thiểu: ${gate.feature.minPaidTier}`
                  : `Scope: ${gate.feature.scope} • Min Tier: ${gate.feature.minPaidTier}`}
              </div>
            </div>
            {gate.allowed ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                {isVi ? 'Đã mở khóa' : 'Unlocked'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelectGate(gate)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg bg-amber-500/15 px-3 py-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25 font-semibold transition"
              >
                <Lock className="w-3.5 h-3.5" />
                {isVi ? 'Xem trước / Mở khóa' : 'Preview / Unlock'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface PortabilityBoxViewProps {
  readonly bundleJson: string;
  readonly setBundleJson: (val: string) => void;
  readonly notice: string | null;
  readonly isBusy: boolean;
  readonly onExport: () => void;
  readonly onImport: () => void;
}

export function PortabilityBoxView({
  bundleJson,
  setBundleJson,
  notice,
  isBusy,
  onExport,
  onImport,
}: PortabilityBoxViewProps) {
  const isVi = useIsVi();

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-on-surface">
            {isVi
              ? 'Di chuyển cấu hình không gian làm việc (Tự lưu trữ <-> Đám mây)'
              : 'Workspace Configuration Portability (Self-Host <-> Cloud)'}
          </h3>
          <p className="text-xs text-on-surface-variant">
            {isVi
              ? 'Xuất hoặc nhập tệp cấu hình đã ký (ngôn ngữ, chiến lược định tuyến, cài đặt kênh — không chứa khóa bảo mật).'
              : 'Export or import signed non-secret settings (locale, routing strategy, channel presets).'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExport}
            disabled={isBusy}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary transition hover:bg-primary/90 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {isVi ? 'Xuất cấu hình' : 'Export Settings'}
          </button>
          <button
            type="button"
            onClick={onImport}
            disabled={isBusy || !bundleJson.trim()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            {isVi ? 'Kiểm tra & Nhập cấu hình' : 'Verify & Import'}
          </button>
        </div>
      </div>

      <textarea
        rows={6}
        value={bundleJson}
        onChange={(e) => setBundleJson(e.target.value)}
        aria-label={isVi ? 'Nội dung tệp cấu hình không gian làm việc (JSON)' : 'Workspace configuration bundle JSON'}
        placeholder='{"config":{"schemaVersion":"sophia-workspace-v1",...},"checksumHex":"..."}'
        className="w-full rounded-xl border border-outline-variant/25 bg-surface-container-low p-3 font-mono text-xs text-on-surface"
      />
      {notice && <p role="status" className="text-xs font-medium text-secondary">{notice}</p>}
    </div>
  );
}
