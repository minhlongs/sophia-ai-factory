'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Check, Copy, KeyRound, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

const YOUTUBE_REDIRECT_URI = 'https://aff.mekongmind.com/api/oauth/youtube/callback';

interface ByokListResponse {
  providers?: string[];
  error?: string;
}

function RedirectUriBox({
  isVi,
  copied,
  onCopy,
}: {
  isVi: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
      <span className="block text-[11px] font-medium text-muted-foreground">
        {isVi
          ? 'Authorized Redirect URI (dán vào Google Cloud Console)'
          : 'Authorized Redirect URI (paste into Google Cloud Console)'}
      </span>
      <div className="flex items-center justify-between gap-2">
        <code
          data-testid="youtube-byok-redirect-uri"
          className="text-xs font-mono text-foreground break-all"
        >
          {YOUTUBE_REDIRECT_URI}
        </code>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Sao chép' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

function OauthCredentialFields({
  isVi,
  clientId,
  clientSecret,
  onClientIdChange,
  onClientSecretChange,
}: {
  isVi: boolean;
  clientId: string;
  clientSecret: string;
  onClientIdChange: (v: string) => void;
  onClientSecretChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1">
        <label htmlFor="youtube-byok-client-id" className="block text-xs font-medium text-foreground">
          Google OAuth Client ID
        </label>
        <input
          id="youtube-byok-client-id"
          type="text"
          autoComplete="off"
          value={clientId}
          onChange={(e) => onClientIdChange(e.target.value)}
          placeholder="1234567890-abc.apps.googleusercontent.com"
          className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="youtube-byok-client-secret" className="block text-xs font-medium text-foreground">
          {isVi
            ? 'Google OAuth Client Secret (Mã hóa AES-256-GCM)'
            : 'Google OAuth Client Secret (AES-256-GCM Encrypted)'}
        </label>
        <input
          id="youtube-byok-client-secret"
          type="password"
          autoComplete="off"
          value={clientSecret}
          onChange={(e) => onClientSecretChange(e.target.value)}
          placeholder="GOCSPX-..."
          className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground"
        />
      </div>
    </div>
  );
}

function getSaveButtonLabel(isSaving: boolean, configured: boolean, isVi: boolean): string {
  if (isSaving) return isVi ? 'Đang lưu…' : 'Saving…';
  if (configured) return isVi ? 'Cập nhật YouTube OAuth' : 'Replace YouTube OAuth';
  return isVi ? 'Lưu YouTube OAuth BYOK' : 'Save YouTube OAuth BYOK';
}

export interface YouTubeByokOauthCardProps {
  onChange?: () => void;
}

export function YouTubeByokOauthCard({ onChange }: YouTubeByokOauthCardProps = {}) {
  const isVi = useLocale() === 'vi';
  const [configured, setConfigured] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/user/byok', { credentials: 'include' })
      .then(async (res) => (res.ok ? ((await res.json()) as ByokListResponse) : null))
      .then((data) => {
        if (active && Array.isArray(data?.providers) && data.providers.includes('youtube_oauth')) {
          setConfigured(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleCopyRedirectUri() {
    try {
      await navigator.clipboard.writeText(YOUTUBE_REDIRECT_URI);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg(
        isVi
          ? 'Không thể sao chép tự động — vui lòng bôi đen URL bên cạnh.'
          : 'Could not copy automatically — please select the URI manually.',
      );
    }
  }

  async function handleSave() {
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedId = clientId.trim();
    const trimmedSecret = clientSecret.trim();
    if (!trimmedId || !trimmedSecret) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập đầy đủ Client ID và Client Secret từ Google Cloud Console.'
          : 'Please enter both Client ID and Client Secret from Google Cloud Console.',
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/user/byok', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          provider: 'youtube_oauth',
          key: JSON.stringify({ clientId: trimmedId, clientSecret: trimmedSecret }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (isVi ? 'Không thể lưu khóa YouTube OAuth BYOK.' : 'Failed to save YouTube OAuth BYOK credentials.'),
        );
        return;
      }
      setConfigured(true);
      setClientId('');
      setClientSecret('');
      setSuccessMsg(
        isVi
          ? 'Đã lưu & mã hóa YouTube OAuth riêng (10.000 quota/ngày). Nhấn "Kết nối" YouTube bên trên để cấp quyền.'
          : 'Personal YouTube OAuth saved & encrypted (10,000 daily quota). Click Connect YouTube above to authorize.',
      );
      onChange?.();
    } catch {
      setErrorMsg(isVi ? 'Lỗi kết nối khi lưu YouTube OAuth BYOK.' : 'Network error while saving YouTube OAuth credentials.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRemove() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);
    try {
      const res = await fetch('/api/user/byok', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({ provider: 'youtube_oauth' }),
      });
      if (!res.ok) {
        setErrorMsg(isVi ? 'Không thể gỡ khóa YouTube OAuth BYOK.' : 'Failed to remove YouTube OAuth credentials.');
        return;
      }
      setConfigured(false);
      setClientId('');
      setClientSecret('');
      setSuccessMsg(isVi ? 'Đã gỡ Google Cloud YouTube OAuth riêng của workspace.' : 'Removed workspace personal YouTube OAuth credentials.');
      onChange?.();
    } catch {
      setErrorMsg(isVi ? 'Lỗi kết nối khi gỡ YouTube OAuth BYOK.' : 'Network error while removing YouTube OAuth credentials.');
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <section data-testid="youtube-byok-oauth-card" className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <h4 className="text-sm font-semibold text-foreground leading-relaxed">
              {isVi
                ? 'YouTube OAuth Riêng (BYOK · 10.000 Quota Miễn Phí/Ngày)'
                : 'Personal YouTube OAuth App (BYOK · 10,000 Free Quota/Day)'}
            </h4>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isVi
              ? 'Dán Google Cloud OAuth Client ID & Secret riêng để nhận 10.000 đơn vị quota/ngày (~6 YouTube Shorts/ngày) dành riêng cho workspace, không chung hạn mức.'
              : 'Paste your Google Cloud OAuth Client ID & Secret to unlock 10,000 dedicated free quota units/day (~6 YouTube Shorts/day) isolated to your workspace.'}
          </p>
        </div>
        {configured && (
          <span
            data-testid="youtube-byok-configured-badge"
            className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-xs font-medium text-primary shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isVi ? 'Đã cấu hình BYOK' : 'BYOK Configured'}
          </span>
        )}
      </div>

      <RedirectUriBox isVi={isVi} copied={copied} onCopy={() => void handleCopyRedirectUri()} />
      <OauthCredentialFields
        isVi={isVi}
        clientId={clientId}
        clientSecret={clientSecret}
        onClientIdChange={setClientId}
        onClientSecretChange={setClientSecret}
      />

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="rounded-lg border border-border bg-primary/10 px-3 py-2 text-xs text-foreground">
          {successMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving || isRemoving}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {getSaveButtonLabel(isSaving, configured, isVi)}
        </button>

        {configured && (
          <button
            type="button"
            onClick={() => void handleRemove()}
            disabled={isSaving || isRemoving}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {isRemoving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            {isRemoving ? (isVi ? 'Đang gỡ…' : 'Removing…') : isVi ? 'Gỡ khóa OAuth' : 'Remove OAuth Key'}
          </button>
        )}
      </div>
    </section>
  );
}
