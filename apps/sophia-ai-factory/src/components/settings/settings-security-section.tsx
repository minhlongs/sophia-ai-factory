'use client';

import React, { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { ShieldCheck, KeyRound, Loader2 } from 'lucide-react';
import { authClient } from '@/seed/auth/better-auth-client';
import { PasskeysCard } from './settings-passkeys-card';
import type { PasskeyItem } from './settings-security-types';

export function SettingsSecuritySection() {
  const isVi = useLocale() === 'vi';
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
        setNotice({
          tone: 'error',
          text:
            res.error.message ||
            (isVi ? 'Đăng ký khóa đăng nhập thất bại.' : 'Passkey enrollment failed.'),
        });
      } else {
        setNotice({
          tone: 'info',
          text: isVi ? 'Đã đăng ký khóa đăng nhập thành công.' : 'Passkey enrolled successfully.',
        });
        await loadSecurityState();
      }
    } catch {
      setNotice({
        tone: 'error',
        text: isVi ? 'Không thể kết nối dịch vụ đăng ký khóa.' : 'Unable to reach passkey enrollment.',
      });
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
      setNotice({
        tone: 'info',
        text: isVi ? 'Đã xóa khóa đăng nhập.' : 'Passkey removed.',
      });
    } catch {
      setNotice({
        tone: 'error',
        text: isVi ? 'Không thể xóa khóa đăng nhập.' : 'Failed to remove passkey.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEnable2FA = async () => {
    if (!password) {
      setNotice({
        tone: 'error',
        text: isVi
          ? 'Nhập mật khẩu tài khoản để cấu hình xác thực hai lớp (2FA).'
          : 'Enter your account password to configure 2FA.',
      });
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      const res = await authClient.twoFactor.enable({ password });
      if (res?.error) {
        setNotice({
          tone: 'error',
          text:
            res.error.message ||
            (isVi ? 'Không thể bật xác thực hai lớp (2FA).' : 'Failed to enable 2FA.'),
        });
      } else {
        // better-auth 1.7 models enable() as a discriminated union: only the
        // `totp` method carries a provisioning URI and backup codes.
        const data = res?.data;
        if (data && 'totpURI' in data && typeof data.totpURI === 'string') {
          setTotpUri(data.totpURI);
        } else {
          setNotice({
            tone: 'error',
            text: isVi
              ? 'Hệ thống xác thực không trả về mã thiết lập TOTP.'
              : '2FA provider did not return a TOTP setup URI.',
          });
        }
      }
    } catch {
      setNotice({
        tone: 'error',
        text: isVi ? 'Lỗi kết nối khi bật 2FA.' : 'Network error while enabling 2FA.',
      });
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
        setNotice({
          tone: 'error',
          text:
            res.error.message ||
            (isVi ? 'Mã TOTP không hợp lệ.' : 'Invalid TOTP code.'),
        });
      } else {
        setMfaEnabled(true);
        setTotpUri(null);
        setNotice({
          tone: 'info',
          text: isVi
            ? 'Đã kích hoạt xác thực hai lớp (2FA TOTP).'
            : 'Two-Factor Authentication (TOTP) activated.',
        });
      }
    } catch {
      setNotice({
        tone: 'error',
        text: isVi ? 'Lỗi kết nối khi xác minh mã 2FA.' : 'Network error while verifying 2FA code.',
      });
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
      <section className="bg-surface-container rounded-2xl p-6 border border-outline-variant/25 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {isVi ? 'Xác thực hai lớp (2FA TOTP)' : 'Two-Factor Authentication (2FA TOTP)'}
            </h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {isVi
                ? 'Bảo vệ các thao tác quan trọng bằng mã xác thực 6 chữ số.'
                : 'Protect sensitive actions with a 6-digit authenticator code.'}
            </p>
          </div>
          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              mfaEnabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
            }`}
          >
            {isVi ? (mfaEnabled ? 'ĐANG BẬT' : 'CHƯA BẬT') : mfaEnabled ? 'ENABLED' : 'DISABLED'}
          </span>
        </div>
        {!mfaEnabled && !totpUri && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-md">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                isVi ? 'Nhập mật khẩu để bật 2FA' : 'Confirm password to enable 2FA'
              }
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-outline-variant/25 bg-surface-container-low text-on-surface text-xs"
            />
            <button
              type="button"
              onClick={handleEnable2FA}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-primary hover:bg-primary/90 disabled:opacity-50 text-on-primary text-xs font-bold px-4 py-2 rounded-xl transition-colors"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? (isVi ? 'Đang xử lý…' : 'Working…') : isVi ? 'Bật 2FA' : 'Enable 2FA'}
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
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder={isVi ? 'Mã TOTP 6 số' : '6-digit TOTP'}
                className="flex-1 min-h-[44px] px-3 py-1.5 rounded-lg border border-outline-variant/25 bg-surface-container text-on-surface text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleVerify2FA}
                disabled={loading || totpCode.length !== 6}
                className="inline-flex min-h-[44px] items-center justify-center bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition-colors"
              >
                {isVi ? 'Xác minh' : 'Verify'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
