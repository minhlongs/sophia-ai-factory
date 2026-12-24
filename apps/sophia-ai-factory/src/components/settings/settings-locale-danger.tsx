'use client';

import React, { useState, useTransition } from 'react';
import { useLocale } from 'next-intl';
import { Languages, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/seed/utils/cn';
import { usePathname, useRouter } from '@/navigation';

interface LocaleOption {
  id: 'vi' | 'en';
  label: string;
  flag: string;
}

const LOCALE_OPTIONS: LocaleOption[] = [
  { id: 'vi', label: 'Tiếng Việt (Vietnamese)', flag: '🇻🇳' },
  { id: 'en', label: 'English (US)', flag: '🇺🇸' },
];

export function SettingsLocaleDangerSection() {
  const activeLocale = useLocale() === 'en' ? 'en' : 'vi';
  const isVi = activeLocale === 'vi';
  const router = useRouter();
  const pathname = usePathname();
  const [isSwitching, startTransition] = useTransition();
  const [localeNotice, setLocaleNotice] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);

  const handleSelectLocale = (targetLocale: 'vi' | 'en') => {
    if (targetLocale === activeLocale) {
      setLocaleNotice(
        targetLocale === 'vi'
          ? 'Bạn đang sử dụng Tiếng Việt.'
          : 'English (US) is already active.',
      );
      return;
    }

    setLocaleNotice(
      targetLocale === 'vi'
        ? 'Đang chuyển sang Tiếng Việt…'
        : 'Switching workspace language to English…',
    );
    startTransition(() => {
      router.replace(pathname, { locale: targetLocale });
    });
  };

  return (
    <div className="space-y-6">
      {/* Locale & Language */}
      <section className="bg-surface-container rounded-2xl p-6 shadow-sm border border-outline-variant/25">
        <h3 className="text-lg font-bold text-on-surface mb-6 flex items-center gap-2">
          <Languages className="w-5 h-5 text-primary" />
          {isVi ? 'Ngôn ngữ hiển thị' : 'Language & Localization'}
        </h3>
        <div
          role="radiogroup"
          aria-label={isVi ? 'Ngôn ngữ hiển thị' : 'Language & Localization'}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {LOCALE_OPTIONS.map((option) => {
            const isSelected = activeLocale === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={isSwitching}
                onClick={() => handleSelectLocale(option.id)}
                className={cn(
                  'min-h-[50px] flex items-center justify-between px-4 rounded-xl transition-all disabled:opacity-60',
                  isSelected
                    ? 'border-2 border-primary bg-primary/10'
                    : 'border border-outline-variant/25 bg-surface-container-low hover:bg-surface-container-high',
                )}
                role="radio"
                aria-checked={isSelected}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl" aria-hidden="true">{option.flag}</span>
                  <span className="text-xs font-bold text-on-surface">{option.label}</span>
                </div>
                {isSwitching && !isSelected ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                ) : (
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full transition-all',
                      isSelected
                        ? 'border-4 border-primary bg-surface'
                        : 'border-2 border-outline-variant/50',
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
        {localeNotice && (
          <p role="status" className="mt-3 text-xs font-medium text-primary">
            {localeNotice}
          </p>
        )}
      </section>

      {/* Danger Zone */}
      <section className="bg-surface-container rounded-2xl p-6 border-t-4 border-red-500/60 shadow-sm border border-outline-variant/25 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-destructive mb-2 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            {isVi ? 'Vùng thao tác nhạy cảm' : 'Danger Zone'}
          </h3>
          <p className="text-xs text-on-surface-variant">
            {isVi
              ? 'Các thao tác không thể hoàn tác đối với không gian làm việc và tài khoản cá nhân của bạn.'
              : 'Irreversible and destructive actions for your workspace and personal account.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-red-500/25 bg-red-500/5">
          <div>
            <h4 className="text-sm font-bold text-on-surface mb-1">
              {isVi ? 'Xóa tài khoản & Dữ liệu' : 'Delete Account & Data'}
            </h4>
            <p className="text-xs text-on-surface-variant">
              {isVi
                ? 'Xóa vĩnh viễn tài khoản, quy trình tạo video và toàn bộ khóa dịch vụ đã lưu.'
                : 'Permanently delete your account, pipelines, and stored credentials.'}
            </p>
          </div>
          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => {
                setDeleteNotice(null);
                setConfirmingDelete(true);
              }}
              className="min-h-[44px] border border-red-500 text-red-700 dark:text-red-400 hover:bg-red-600 hover:text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 active:scale-95"
            >
              {isVi ? 'Xóa tài khoản' : 'Delete Account'}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="min-h-[44px] border border-outline-variant/30 bg-surface-container-low text-on-surface hover:bg-surface-container-high px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              >
                {isVi ? 'Hủy bỏ' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(false);
                  setDeleteNotice(
                    isVi
                      ? 'Để bảo vệ dữ liệu và các khóa AI đã mã hóa, yêu cầu xóa tài khoản cần xác minh qua đội ngũ hỗ trợ Sophia.'
                      : 'To protect your workspace and encrypted BYOK vault, permanent account deletion is verified via Sophia Support.',
                  );
                }}
                className="min-h-[44px] bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors"
              >
                {isVi ? 'Xác nhận yêu cầu xóa' : 'Confirm Deletion Request'}
              </button>
            </div>
          )}
        </div>

        {deleteNotice && (
          <div
            role="status"
            className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-medium text-amber-700 dark:text-amber-400"
          >
            {deleteNotice}
          </div>
        )}
      </section>
    </div>
  );
}
