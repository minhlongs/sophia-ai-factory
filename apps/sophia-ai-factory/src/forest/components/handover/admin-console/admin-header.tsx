/**
 * Admin Console Submodule: Header and Action Toolbar.
 * Layer: forest/components (UI presentation; imports from @/seed and @/tree)
 *
 * @module forest/components/handover/admin-console/admin-header
 */

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ShieldCheck, RefreshCw, Play, Layers, Download, X } from 'lucide-react';
import { cn } from '@/seed/utils/cn';

interface AdminHeaderProps {
  isVerifying: boolean;
  isDrilling: boolean;
  isExportingEnv: boolean;
  exportNotice: string | null;
  onDismissExportNotice: () => void;
  onRunVerification: () => void;
  onRunDrDrill: () => void;
  onExportEnv: () => void;
}

export function AdminHeader({
  isVerifying,
  isDrilling,
  isExportingEnv,
  exportNotice,
  onDismissExportNotice,
  onRunVerification,
  onRunDrDrill,
  onExportEnv,
}: AdminHeaderProps) {
  const t = useTranslations('admin.handover');
  const locale = useLocale();
  const isVi = locale !== 'en';

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-outline-variant/25 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary-container text-on-primary-container border border-outline-variant/20">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {isVi ? 'BẢNG ĐIỀU HÀNH' : 'OPERATOR COCKPIT'}
            </span>
            <span className="text-xs font-medium text-on-surface-variant">
              {isVi ? 'Quy Trình Bàn Giao & Nghiệm Thu' : 'Handover Closeout Engine'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-on-surface">
            {t('title')}
          </h2>
          <p className="text-sm text-on-surface-variant mt-1 max-w-3xl">
            {t('subtitle')}
          </p>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunVerification}
            disabled={isVerifying}
            className={cn(
              'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold shadow-xs transition-colors',
              isVerifying
                ? 'bg-surface-container-high text-on-surface-variant cursor-not-allowed'
                : 'bg-primary-container text-on-primary-container hover:opacity-90',
            )}
          >
            {isVerifying ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            )}
            {isVerifying ? t('actions.runningVerification') : t('actions.runVerification')}
          </button>

          <button
            type="button"
            onClick={onRunDrDrill}
            disabled={isDrilling}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-surface-container-high text-on-surface hover:bg-surface-container-highest border border-outline-variant/30 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isDrilling ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Layers className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            )}
            {isDrilling ? t('actions.runningDrill') : t('actions.runDrill')}
          </button>

          <button
            type="button"
            onClick={onExportEnv}
            disabled={isExportingEnv}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-surface-container-high text-on-surface hover:bg-surface-container-highest border border-outline-variant/30 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {isExportingEnv ? t('actions.exportingEnv') : t('actions.exportEnv')}
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-tertiary-container border border-outline-variant/25 text-on-tertiary-container text-xs font-medium flex items-center justify-between gap-3"
        >
          <span>{exportNotice}</span>
          <button
            type="button"
            onClick={onDismissExportNotice}
            aria-label={t('actions.dismiss') || (isVi ? 'Đóng' : 'Dismiss')}
            className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-full hover:bg-surface-container-high/40 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
