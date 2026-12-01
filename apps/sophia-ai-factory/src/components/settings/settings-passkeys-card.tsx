'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Fingerprint, Plus, Trash2, Loader2 } from 'lucide-react';
import type { PasskeyItem } from './settings-security-types';

interface PasskeysCardProps {
  passkeys: PasskeyItem[];
  loading: boolean;
  onAddPasskey: () => void;
  onDeletePasskey: (id: string) => void;
}

export function PasskeysCard({
  passkeys,
  loading,
  onAddPasskey,
  onDeletePasskey,
}: PasskeysCardProps) {
  const isVi = useLocale() === 'vi';

  return (
    <section className="bg-surface-container rounded-2xl p-6 border border-outline-variant/25 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-on-surface flex items-center gap-2">
            <Fingerprint className="w-5 h-5 text-primary" />
            {isVi
              ? 'Khóa đăng nhập sinh trắc học (Passkeys)'
              : 'Passkeys (WebAuthn / FaceID / TouchID)'}
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {isVi
              ? 'Đăng nhập không cần mật khẩu bằng FaceID, TouchID hoặc khóa phần cứng.'
              : 'Passwordless cryptographic sign-in bound to your device.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddPasskey}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-primary text-on-primary text-xs font-bold px-4 py-2 rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          {loading
            ? isVi
              ? 'Đang xử lý…'
              : 'Working…'
            : isVi
              ? 'Thêm khóa đăng nhập'
              : 'Add Passkey'}
        </button>
      </div>
      {passkeys.length === 0 ? (
        <p className="text-xs text-on-surface-variant italic">
          {isVi ? 'Chưa có khóa đăng nhập nào được đăng ký.' : 'No passkeys registered yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/20">
          {passkeys.map((pk) => (
            <li key={pk.id} className="py-2.5 flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-on-surface">{pk.name || pk.id}</span>
              <button
                type="button"
                onClick={() => onDeletePasskey(pk.id)}
                disabled={loading}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                aria-label={isVi ? 'Xóa khóa đăng nhập' : 'Delete passkey'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
