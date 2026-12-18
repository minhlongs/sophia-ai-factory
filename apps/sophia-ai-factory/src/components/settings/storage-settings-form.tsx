'use client';

/**
 * Storage Settings Form Component (Cloudflare R2 BYOS)
 * Allows users to configure R2 credentials for media asset offloading.
 *
 * @module components/settings/storage-settings-form
 */

import React from 'react';
import { useLocale } from 'next-intl';
import { HardDrive, Loader2, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { useStorageSettings } from './use-storage-settings';
import { StorageCredentialsFields } from './storage-credentials-fields';
import { StorageByosQuickGuide } from './storage-byos-quick-guide';

const STORAGE_COPY = {
  vi: {
    loading: 'Đang tải cấu hình lưu trữ...',
    title: 'Lưu trữ đám mây Cloudflare R2 (BYOS)',
    subtitle: 'Lưu video, bản xem trước và tệp âm thanh trực tiếp vào kho lưu trữ Cloudflare R2 của riêng bạn.',
    consoleLink: 'Bảng điều khiển R2',
    toggleLabel: 'Bật lưu trữ riêng (BYOS)',
    toggleDescription: 'Tự động chuyển tệp đa phương tiện đã tạo sang kho Cloudflare R2 của bạn.',
    saving: 'Đang lưu cấu hình lưu trữ...',
    save: 'Lưu cấu hình lưu trữ',
  },
  en: {
    loading: 'Loading storage configuration...',
    title: 'Cloudflare R2 Storage (BYOS)',
    subtitle: 'Store generated videos, previews, and audio assets in your own Cloudflare R2 bucket.',
    consoleLink: 'R2 Console',
    toggleLabel: 'Enable BYOS Object Storage',
    toggleDescription: 'Offload synthesized media directly to your Cloudflare R2 bucket.',
    saving: 'Saving Storage Settings...',
    save: 'Save Storage Configuration',
  },
} as const;

function useIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return false;
  }
}

export function StorageSettingsForm() {
  const isVi = useIsVi();
  const copy = isVi ? STORAGE_COPY.vi : STORAGE_COPY.en;
  const {
    formData,
    isMasked,
    isLoading,
    isSaving,
    statusMessage,
    updateField,
    toggleMask,
    saveSettings,
  } = useStorageSettings();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        <span>{copy.loading}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-start justify-between pb-4 border-b border-border dark:border-white/10">
        <div>
          <h2 className="text-xl font-semibold text-foreground dark:text-white flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-primary dark:text-indigo-400" />
            {copy.title}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{copy.subtitle}</p>
        </div>
        <a
          href="https://dash.cloudflare.com/?to=/:account/r2"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1 text-xs text-primary dark:text-indigo-400 hover:underline"
        >
          {copy.consoleLink} <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {statusMessage && (
        <div
          role="alert"
          className={`p-4 rounded-lg flex items-center gap-3 text-sm ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
              : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <StorageByosQuickGuide isVi={isVi} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex items-center justify-between p-4 rounded-xl bg-background/60 dark:bg-white/[0.02] border border-border dark:border-white/10">
          <div>
            <label htmlFor="use-tenant-storage-toggle" className="text-sm font-medium text-foreground dark:text-white cursor-pointer">
              {copy.toggleLabel}
            </label>
            <p className="text-xs text-muted-foreground mt-0.5">{copy.toggleDescription}</p>
          </div>
          <button
            id="use-tenant-storage-toggle"
            type="button"
            role="switch"
            aria-checked={formData.useTenantStorage}
            aria-label={copy.toggleLabel}
            onClick={() => updateField('useTenantStorage', !formData.useTenantStorage)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                formData.useTenantStorage ? 'bg-indigo-600' : 'bg-muted dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  formData.useTenantStorage ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </div>

        <StorageCredentialsFields
          formData={formData}
          isMasked={isMasked}
          updateField={updateField}
          toggleMask={toggleMask}
        />

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex min-h-[44px] items-center px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> : null}
          {isSaving ? copy.saving : copy.save}
        </button>
      </form>
    </div>
  );
}
