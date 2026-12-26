'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Check, Copy, KeyRound, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

const INSTAGRAM_REDIRECT_URI = 'https://aff.mekongmind.com/api/oauth/instagram/callback';

interface ByokListResponse {
  providers?: string[];
  error?: string;
}

function getSaveLabel(isSaving: boolean, configured: boolean, isVi: boolean): string {
  if (isSaving) return isVi ? 'Đang lưu…' : 'Saving…';
  if (configured) return isVi ? 'Cập nhật Instagram OAuth' : 'Replace Instagram OAuth';
  return isVi ? 'Lưu Instagram OAuth BYOK' : 'Save Instagram OAuth BYOK';
}

function InstagramRedirectUriBox({ isVi, copied, onCopy }: { isVi: boolean; copied: boolean; onCopy: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
      <span className="block text-[11px] font-medium text-muted-foreground">
        {isVi
          ? 'Valid OAuth Redirect URI (dán vào Meta for Developers)'
          : 'Valid OAuth Redirect URI (paste into Meta for Developers)'}
      </span>
      <div className="flex items-center justify-between gap-2">
        <code data-testid="instagram-byok-redirect-uri" className="text-xs font-mono text-foreground break-all">
          {INSTAGRAM_REDIRECT_URI}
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

function InstagramCredentialFields({
  appId,
  appSecret,
  onAppIdChange,
  onAppSecretChange,
}: {
  appId: string;
  appSecret: string;
  onAppIdChange: (v: string) => void;
  onAppSecretChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1">
        <label htmlFor="instagram-byok-app-id" className="block text-xs font-medium text-foreground">
          Meta / Instagram App ID
        </label>
        <input
          id="instagram-byok-app-id"
          type="text"
          autoComplete="off"
          value={appId}
          onChange={(e) => onAppIdChange(e.target.value)}
          placeholder="123456789012345"
          className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="instagram-byok-app-secret" className="block text-xs font-medium text-foreground">
          Meta / Instagram App Secret (AES-256-GCM)
        </label>
        <input
          id="instagram-byok-app-secret"
          type="password"
          autoComplete="off"
          value={appSecret}
          onChange={(e) => onAppSecretChange(e.target.value)}
          placeholder="••••••••••••••••"
          className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground"
        />
      </div>
    </div>
  );
}

async function saveInstagramByokKey(appId: string, appSecret: string, isVi: boolean): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/user/byok', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify({ provider: 'instagram_oauth', key: JSON.stringify({ appId, appSecret }) }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.ok) return { ok: true };
    return { ok: false, error: data.error || (isVi ? 'Không thể lưu khóa Instagram OAuth BYOK.' : 'Failed to save Instagram OAuth BYOK credentials.') };
  } catch {
    return { ok: false, error: isVi ? 'Lỗi kết nối khi lưu Instagram OAuth BYOK.' : 'Network error while saving Instagram OAuth credentials.' };
  }
}

async function removeInstagramByokKey(isVi: boolean): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/user/byok', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify({ provider: 'instagram_oauth' }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: isVi ? 'Không thể gỡ khóa Instagram OAuth BYOK.' : 'Failed to remove Instagram OAuth credentials.' };
  } catch {
    return { ok: false, error: isVi ? 'Lỗi kết nối khi gỡ Instagram OAuth BYOK.' : 'Network error while removing Instagram OAuth credentials.' };
  }
}

export interface InstagramByokOauthCardProps {
  onChange?: () => void;
}

export function InstagramByokOauthCard({ onChange }: InstagramByokOauthCardProps = {}) {
  const isVi = useLocale() === 'vi';
  const [configured, setConfigured] = useState(false);
  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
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
        if (active && Array.isArray(data?.providers) && data.providers.includes('instagram_oauth')) {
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
      await navigator.clipboard.writeText(INSTAGRAM_REDIRECT_URI);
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
    const trimmedId = appId.trim();
    const trimmedSecret = appSecret.trim();
    if (!trimmedId || !trimmedSecret) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập đầy đủ Meta / Instagram App ID và App Secret.'
          : 'Please enter both Meta / Instagram App ID and App Secret.',
      );
      return;
    }
    setIsSaving(true);
    const result = await saveInstagramByokKey(trimmedId, trimmedSecret, isVi);
    setIsSaving(false);
    if (!result.ok) {
      setErrorMsg(result.error ?? null);
      return;
    }
    setConfigured(true);
    setAppId('');
    setAppSecret('');
    setSuccessMsg(
      isVi
        ? 'Đã lưu & mã hóa Instagram OAuth riêng. Nhấn "Kết nối" Instagram bên trên để cấp quyền.'
        : 'Personal Instagram OAuth saved & encrypted. Click Connect Instagram above to authorize.',
    );
    onChange?.();
  }

  async function handleRemove() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);
    const result = await removeInstagramByokKey(isVi);
    setIsRemoving(false);
    if (!result.ok) {
      setErrorMsg(result.error ?? null);
      return;
    }
    setConfigured(false);
    setAppId('');
    setAppSecret('');
    setSuccessMsg(
      isVi
        ? 'Đã gỡ Meta / Instagram OAuth riêng của workspace.'
        : 'Removed workspace personal Instagram OAuth credentials.',
    );
    onChange?.();
  }

  return (
    <section data-testid="instagram-byok-oauth-card" className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <h4 className="text-sm font-semibold text-foreground leading-relaxed">
              {isVi ? 'Meta / Instagram OAuth Riêng (BYOK)' : 'Personal Meta / Instagram OAuth App (BYOK)'}
            </h4>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isVi
              ? 'Dán Meta / Instagram App ID & App Secret riêng để đăng Instagram Reels trực tiếp với hạn mức tách biệt cho workspace.'
              : 'Paste your Meta / Instagram App ID & App Secret to publish Instagram Reels with dedicated workspace quota.'}
          </p>
        </div>
        {configured && (
          <span
            data-testid="instagram-byok-configured-badge"
            className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-xs font-medium text-primary shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isVi ? 'Đã cấu hình BYOK' : 'BYOK Configured'}
          </span>
        )}
      </div>

      <InstagramRedirectUriBox isVi={isVi} copied={copied} onCopy={() => void handleCopyRedirectUri()} />
      <InstagramCredentialFields
        appId={appId}
        appSecret={appSecret}
        onAppIdChange={setAppId}
        onAppSecretChange={setAppSecret}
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
          {getSaveLabel(isSaving, configured, isVi)}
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
