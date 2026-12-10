'use client';

import React, { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { ShieldCheck, KeyRound, Loader2 } from 'lucide-react';
import { authClient } from '@/seed/auth/better-auth-client';
import { PasskeysCard } from './settings-passkeys-card';
import type { PasskeyItem } from './settings-security-types';

interface SecurityCopy {
  passkeyEnrollFailed: string;
  passkeyEnrolled: string;
  passkeyEnrollUnreachable: string;
  passkeyRemoved: string;
  passkeyRemoveFailed: string;
  passwordRequiredFor2FA: string;
  enable2FAFailed: string;
  missingTotpUri: string;
  enable2FANetworkError: string;
  invalidTotpCode: string;
  totpActivated: string;
  verify2FANetworkError: string;
  twoFactorTitle: string;
  twoFactorSubtitle: string;
  enabledBadge: string;
  disabledBadge: string;
  passwordPlaceholder: string;
  workingLabel: string;
  enable2FALabel: string;
  totpPlaceholder: string;
  verifyLabel: string;
}

const SECURITY_COPY: Record<'vi' | 'en', SecurityCopy> = {
  vi: {
    passkeyEnrollFailed: 'Đăng ký khóa đăng nhập thất bại.',
    passkeyEnrolled: 'Đã đăng ký khóa đăng nhập thành công.',
    passkeyEnrollUnreachable: 'Không thể kết nối dịch vụ đăng ký khóa.',
    passkeyRemoved: 'Đã xóa khóa đăng nhập.',
    passkeyRemoveFailed: 'Không thể xóa khóa đăng nhập.',
    passwordRequiredFor2FA: 'Nhập mật khẩu tài khoản để cấu hình xác thực hai lớp (2FA).',
    enable2FAFailed: 'Không thể bật xác thực hai lớp (2FA).',
    missingTotpUri: 'Hệ thống xác thực không trả về mã thiết lập TOTP.',
    enable2FANetworkError: 'Lỗi kết nối khi bật 2FA.',
    invalidTotpCode: 'Mã TOTP không hợp lệ.',
    totpActivated: 'Đã kích hoạt xác thực hai lớp (2FA TOTP).',
    verify2FANetworkError: 'Lỗi kết nối khi xác minh mã 2FA.',
    twoFactorTitle: 'Xác thực hai lớp (2FA TOTP)',
    twoFactorSubtitle: 'Bảo vệ các thao tác quan trọng bằng mã xác thực 6 chữ số.',
    enabledBadge: 'ĐANG BẬT',
    disabledBadge: 'CHƯA BẬT',
    passwordPlaceholder: 'Nhập mật khẩu để bật 2FA',
    workingLabel: 'Đang xử lý…',
    enable2FALabel: 'Bật 2FA',
    totpPlaceholder: 'Mã TOTP 6 số',
    verifyLabel: 'Xác minh',
  },
  en: {
    passkeyEnrollFailed: 'Passkey enrollment failed.',
    passkeyEnrolled: 'Passkey enrolled successfully.',
    passkeyEnrollUnreachable: 'Unable to reach passkey enrollment.',
    passkeyRemoved: 'Passkey removed.',
    passkeyRemoveFailed: 'Failed to remove passkey.',
    passwordRequiredFor2FA: 'Enter your account password to configure 2FA.',
    enable2FAFailed: 'Failed to enable 2FA.',
    missingTotpUri: '2FA provider did not return a TOTP setup URI.',
    enable2FANetworkError: 'Network error while enabling 2FA.',
    invalidTotpCode: 'Invalid TOTP code.',
    totpActivated: 'Two-Factor Authentication (TOTP) activated.',
    verify2FANetworkError: 'Network error while verifying 2FA code.',
    twoFactorTitle: 'Two-Factor Authentication (2FA TOTP)',
    twoFactorSubtitle: 'Protect sensitive actions with a 6-digit authenticator code.',
    enabledBadge: 'ENABLED',
    disabledBadge: 'DISABLED',
    passwordPlaceholder: 'Confirm password to enable 2FA',
    workingLabel: 'Working…',
    enable2FALabel: 'Enable 2FA',
    totpPlaceholder: '6-digit TOTP',
    verifyLabel: 'Verify',
  },
};

function extractTotpUri(data: unknown): string | null {
  if (data && typeof data === 'object' && 'totpURI' in data) {
    const uri = (data as { totpURI?: unknown }).totpURI;
    if (typeof uri === 'string') {
      return uri;
    }
  }
  return null;
}

interface TwoFactorCardProps {
  copy: SecurityCopy;
  mfaEnabled: boolean;
  password: string;
  totpUri: string | null;
  totpCode: string;
  loading: boolean;
  onPasswordChange: (value: string) => void;
  onTotpCodeChange: (value: string) => void;
  onEnable2FA: () => void;
  onVerify2FA: () => void;
}

function TwoFactorCard({
  copy,
  mfaEnabled,
  password,
  totpUri,
  totpCode,
  loading,
  onPasswordChange,
  onTotpCodeChange,
  onEnable2FA,
  onVerify2FA,
}: TwoFactorCardProps) {
  return (
    <section className="bg-surface-container rounded-2xl p-6 border border-outline-variant/25 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-on-surface flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {copy.twoFactorTitle}
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">{copy.twoFactorSubtitle}</p>
        </div>
        <span
          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${
            mfaEnabled
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
          }`}
        >
          {mfaEnabled ? copy.enabledBadge : copy.disabledBadge}
        </span>
      </div>
      {!mfaEnabled && !totpUri && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-md">
          <input
            type="password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder={copy.passwordPlaceholder}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-outline-variant/25 bg-surface-container-low text-on-surface text-xs"
          />
          <button
            type="button"
            onClick={onEnable2FA}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-primary hover:bg-primary/90 disabled:opacity-50 text-on-primary text-xs font-bold px-4 py-2 rounded-xl transition-colors"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {loading ? copy.workingLabel : copy.enable2FALabel}
          </button>
        </div>
      )}
      {totpUri && (
        <div className="space-y-3 p-4 rounded-xl bg-surface-container-low border border-outline-variant/25">
          <p className="text-xs font-mono break-all text-on-surface-variant">{totpUri}</p>
          <div className="flex items-center gap-2 max-w-xs">
            <KeyRound className="w-4 h-4 shrink-0 text-primary" />
            <input
              type="text"
              maxLength={6}
              value={totpCode}
              onChange={(e) => onTotpCodeChange(e.target.value.replace(/\D/g, ''))}
              placeholder={copy.totpPlaceholder}
              className="flex-1 min-h-[44px] px-3 py-1.5 rounded-lg border border-outline-variant/25 bg-surface-container text-on-surface text-xs font-mono"
            />
            <button
              type="button"
              onClick={onVerify2FA}
              disabled={loading || totpCode.length !== 6}
              className="inline-flex min-h-[44px] items-center justify-center bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition-colors"
            >
              {copy.verifyLabel}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function SettingsSecuritySection() {
  const copy = SECURITY_COPY[useLocale() === 'vi' ? 'vi' : 'en'];
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [password, setPassword] = useState('');
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const loadSecurityState = async () => {
    try {
      const pkRes = await authClient.passkey.listUserPasskeys();
      if (Array.isArray(pkRes?.data)) setPasskeys(pkRes.data as PasskeyItem[]);
      const mfaRes = await fetch('/api/auth/mfa/status');
      if (mfaRes.ok) {
        const body = (await mfaRes.json().catch(() => ({}))) as { enabled?: boolean };
        setMfaEnabled(Boolean(body.enabled));
      }
    } catch { /* non-fatal */ }
  };

  useEffect(() => { void loadSecurityState(); }, []);

  const handleAddPasskey = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await authClient.passkey.addPasskey({ name: 'Sophia Hardware Key' });
      if (res?.error) {
        setNotice({ tone: 'error', text: res.error.message || copy.passkeyEnrollFailed });
      } else {
        setNotice({ tone: 'info', text: copy.passkeyEnrolled });
        await loadSecurityState();
      }
    } catch {
      setNotice({ tone: 'error', text: copy.passkeyEnrollUnreachable });
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    setLoading(true);
    setNotice(null);
    try {
      await authClient.passkey.deletePasskey({ id });
      await loadSecurityState();
      setNotice({ tone: 'info', text: copy.passkeyRemoved });
    } catch {
      setNotice({ tone: 'error', text: copy.passkeyRemoveFailed });
    } finally {
      setLoading(false);
    }
  };

  const handleEnable2FA = async () => {
    if (!password) {
      setNotice({ tone: 'error', text: copy.passwordRequiredFor2FA });
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      const res = await authClient.twoFactor.enable({ password });
      if (res?.error) {
        setNotice({ tone: 'error', text: res.error.message || copy.enable2FAFailed });
        return;
      }
      // better-auth 1.7 models enable() as a discriminated union: only the
      // `totp` method carries a provisioning URI and backup codes.
      const uri = extractTotpUri(res?.data);
      if (uri) {
        setTotpUri(uri);
      } else {
        setNotice({ tone: 'error', text: copy.missingTotpUri });
      }
    } catch {
      setNotice({ tone: 'error', text: copy.enable2FANetworkError });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async () => {
    if (totpCode.length !== 6) return;
    setLoading(true);
    setNotice(null);
    try {
      const res = await authClient.twoFactor.verifyTotp({ code: totpCode });
      if (res?.error) {
        setNotice({ tone: 'error', text: res.error.message || copy.invalidTotpCode });
      } else {
        setMfaEnabled(true);
        setTotpUri(null);
        setNotice({ tone: 'info', text: copy.totpActivated });
      }
    } catch {
      setNotice({ tone: 'error', text: copy.verify2FANetworkError });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs font-semibold ${
            notice.tone === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-primary/10 border-primary/20 text-primary'
          }`}
        >
          {notice.text}
        </div>
      )}
      <PasskeysCard
        passkeys={passkeys}
        loading={loading}
        onAddPasskey={handleAddPasskey}
        onDeletePasskey={handleDeletePasskey}
      />
      <TwoFactorCard
        copy={copy}
        mfaEnabled={mfaEnabled}
        password={password}
        totpUri={totpUri}
        totpCode={totpCode}
        loading={loading}
        onPasswordChange={setPassword}
        onTotpCodeChange={setTotpCode}
        onEnable2FA={handleEnable2FA}
        onVerify2FA={handleVerify2FA}
      />
    </div>
  );
}
