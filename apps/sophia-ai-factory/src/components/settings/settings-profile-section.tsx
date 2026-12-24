'use client';

import React, { useState, useTransition } from 'react';
import { useLocale } from 'next-intl';
import { User, Upload, CheckCircle, Loader2 } from 'lucide-react';
import { Input } from '@/seed/components/ui/input';
import { updateUserProfileAction } from '@/land/account/actions';

interface SettingsProfileSectionProps {
  initialName?: string;
  email?: string;
}

export function SettingsProfileSection({ initialName = '', email = '' }: SettingsProfileSectionProps) {
  const isVi = useLocale() === 'vi';
  const [userName, setUserName] = useState(initialName);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    startTransition(async () => {
      const result = await updateUserProfileAction({ name: userName });
      if (result.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      } else {
        setError(
          result.error ||
            (isVi ? 'Không thể cập nhật hồ sơ.' : 'Failed to update profile.'),
        );
      }
    });
  };

  return (
    <section className="bg-surface-container rounded-2xl p-6 shadow-sm border border-outline-variant/25">
      <h3 className="text-lg font-bold text-on-surface mb-6 flex items-center gap-2">
        <User className="w-5 h-5 text-primary" />
        {isVi ? 'Thông tin hồ sơ' : 'Profile Details'}
      </h3>
      <div className="flex flex-col md:flex-row gap-8">
        <div className="relative group cursor-pointer w-20 h-20 shrink-0">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-primary/30 group-hover:border-primary transition-all bg-primary/15 flex items-center justify-center text-primary font-bold text-xl">
            {userName ? userName.charAt(0).toUpperCase() : '?'}
          </div>
          <div className="absolute inset-0 bg-scrim/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Upload className="w-5 h-5 text-on-primary" />
          </div>
        </div>

        <form onSubmit={handleSave} className="flex-1 grid grid-cols-1 gap-4">
          <div>
            <label htmlFor="settings-display-name" className="block text-xs font-semibold text-on-surface-variant mb-1.5">
              {isVi ? 'Tên hiển thị' : 'Display Name'}
            </label>
            <Input
              id="settings-display-name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              disabled={isPending}
              className="min-h-[44px] bg-surface-container-low border-outline-variant/25 text-on-surface text-xs"
            />
          </div>
          <div>
            <label htmlFor="settings-email-address" className="block text-xs font-semibold text-on-surface-variant mb-1.5">
              {isVi ? 'Địa chỉ Email' : 'Email Address'}
            </label>
            <div className="relative">
              <Input
                id="settings-email-address"
                type="email"
                value={email}
                disabled
                className="min-h-[44px] pr-32 bg-surface-container-low/60 border-outline-variant/25 text-on-surface-variant cursor-not-allowed text-xs font-mono"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-emerald-500/20">
                <CheckCircle className="w-3 h-3" />
                {isVi ? 'Đã xác thực' : 'Verified'}
              </div>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] bg-primary hover:bg-primary/90 disabled:opacity-50 text-on-primary font-bold px-5 py-2 rounded-xl text-xs transition-all shadow-sm active:scale-95 flex items-center gap-2"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isPending
                ? isVi
                  ? 'Đang lưu…'
                  : 'Saving…'
                : isVi
                  ? 'Lưu hồ sơ'
                  : 'Save Profile'}
            </button>
            {saved && (
              <span role="status" className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                {isVi ? 'Đã lưu thay đổi thành công.' : 'Changes saved successfully.'}
              </span>
            )}
            {error && (
              <span role="alert" className="text-xs text-rose-700 dark:text-rose-400 font-semibold">
                {error}
              </span>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
