'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Check, Copy, ExternalLink, KeyRound, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

const TIKTOK_REDIRECT_URI = 'https://aff.mekongmind.com/api/oauth/tiktok/callback';
const TIKTOK_CONNECT_BASE = '/api/oauth/tiktok/connect';

interface ByokListResponse {
  providers?: string[];
  error?: string;
}

function getSaveLabel(isSaving: boolean, configured: boolean, isVi: boolean): string {
  if (isSaving) return isVi ? 'Đang lưu…' : 'Saving…';
  if (configured) return isVi ? 'Cập nhật TikTok OAuth' : 'Replace TikTok OAuth';
  return isVi ? 'Lưu TikTok OAuth BYOK' : 'Save TikTok OAuth BYOK';
}

function TikTokRedirectUriBox({ isVi, copied, onCopy }: { isVi: boolean; copied: boolean; onCopy: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
      <span className="block text-[11px] font-medium text-muted-foreground">
        {isVi
          ? 'Redirect URI (dán vào TikTok for Developers Portal)'
          : 'Redirect URI (paste into TikTok for Developers Portal)'}
      </span>
      <div className="flex items-center justify-between gap-2">
        <code data-testid="tiktok-byok-redirect-uri" className="text-xs font-mono text-foreground break-all">
          {TIKTOK_REDIRECT_URI}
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

function TikTokCredentialFields({
  clientKey, clientSecret, onClientKeyChange, onClientSecretChange,
}: {
  clientKey: string; clientSecret: string;
  onClientKeyChange: (v: string) => void; onClientSecretChange: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1">
        <label htmlFor="tiktok-byok-client-key" className="block text-xs font-medium text-foreground">
          TikTok Client Key
        </label>
        <input id="tiktok-byok-client-key" type="text" autoComplete="off" value={clientKey} onChange={(e) => onClientKeyChange(e.target.value)} placeholder="aw1234567890abcd" className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground" />
      </div>
      <div className="space-y-1">
        <label htmlFor="tiktok-byok-client-secret" className="block text-xs font-medium text-foreground">
          TikTok Client Secret (AES-256-GCM)
        </label>
        <input id="tiktok-byok-client-secret" type="password" autoComplete="off" value={clientSecret} onChange={(e) => onClientSecretChange(e.target.value)} placeholder="••••••••••••••••" className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground" />
      </div>
    </div>
  );
}

function TikTokQuickConnectLinks({ isVi }: { isVi: boolean }) {
  const inboxDraftHref = `${TIKTOK_CONNECT_BASE}?mode=inbox_draft`;
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/60">
      <a
        href={inboxDraftHref}
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        {isVi
          ? 'Kết nối TikTok Chế độ Nháp Hộp Thư (1-Chạm, không cần chờ duyệt Direct Post)'
          : 'Connect TikTok Inbox Draft Mode (1-Tap, no Direct Post audit wait)'}
      </a>
      <a
        href={TIKTOK_CONNECT_BASE}
        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        {isVi ? 'Kết nối TikTok Direct Post' : 'Connect TikTok Direct Post'}
      </a>
    </div>
  );
}

async function mutateTikTokByok(
  method: 'POST' | 'DELETE',
  payload: Record<string, string>,
  fallbackError: string,
  networkError: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/user/byok', {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify(payload),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error || fallbackError };
  } catch {
    return { ok: false, error: networkError };
  }
}

export interface TikTokByokOauthCardProps {
  onChange?: () => void;
}

export function TikTokByokOauthCard({ onChange }: TikTokByokOauthCardProps = {}) {
  const isVi = useLocale() === 'vi';
  const [configured, setConfigured] = useState(false);
  const [clientKey, setClientKey] = useState('');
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
        if (active && Array.isArray(data?.providers) && data.providers.includes('tiktok_oauth')) setConfigured(true);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  async function handleCopyRedirectUri() {
    try {
      await navigator.clipboard.writeText(TIKTOK_REDIRECT_URI);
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
    const trimmedKey = clientKey.trim();
    const trimmedSecret = clientSecret.trim();
    if (!trimmedKey || !trimmedSecret) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập đầy đủ TikTok Client Key và Client Secret.'
          : 'Please enter both TikTok Client Key and Client Secret.',
      );
      return;
    }
    setIsSaving(true);
    const result = await mutateTikTokByok(
      'POST',
      { provider: 'tiktok_oauth', key: JSON.stringify({ clientKey: trimmedKey, clientSecret: trimmedSecret }) },
      isVi ? 'Không thể lưu khóa TikTok OAuth BYOK.' : 'Failed to save TikTok OAuth BYOK credentials.',
      isVi ? 'Lỗi kết nối khi lưu TikTok OAuth BYOK.' : 'Network error while saving TikTok OAuth credentials.',
    );
    setIsSaving(false);
    if (!result.ok) {
      setErrorMsg(result.error ?? null);
      return;
    }
    setConfigured(true);
    setClientKey('');
    setClientSecret('');
    setSuccessMsg(
      isVi
        ? 'Đã lưu & mã hóa TikTok OAuth riêng. Nhấn nút kết nối bên dưới để cấp quyền.'
        : 'Personal TikTok OAuth saved & encrypted. Click a Connect button below to authorize.',
    );
    onChange?.();
  }

  async function handleRemove() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);
    const result = await mutateTikTokByok(
      'DELETE',
      { provider: 'tiktok_oauth' },
      isVi ? 'Không thể gỡ khóa TikTok OAuth BYOK.' : 'Failed to remove TikTok OAuth credentials.',
      isVi ? 'Lỗi kết nối khi gỡ TikTok OAuth BYOK.' : 'Network error while removing TikTok OAuth credentials.',
    );
    setIsRemoving(false);
    if (!result.ok) {
      setErrorMsg(result.error ?? null);
      return;
    }
    setConfigured(false);
    setClientKey('');
    setClientSecret('');
    setSuccessMsg(
      isVi ? 'Đã gỡ TikTok OAuth riêng của workspace.' : 'Removed workspace personal TikTok OAuth credentials.',
    );
    onChange?.();
  }

  return (
    <section data-testid="tiktok-byok-oauth-card" className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <h4 className="text-sm font-semibold text-foreground leading-relaxed">
              {isVi ? 'TikTok OAuth Riêng (BYOK)' : 'Personal TikTok OAuth App (BYOK)'}
            </h4>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isVi
              ? 'Dán TikTok Client Key & Secret riêng để đẩy video qua Inbox Draft (không cần chờ duyệt) hoặc Direct Post mà không dùng chung hạn mức.'
              : 'Paste your TikTok Client Key & Secret to publish via Inbox Draft (no audit wait) or Direct Post with dedicated workspace quota.'}
          </p>
        </div>
        {configured && (
          <span
            data-testid="tiktok-byok-configured-badge"
            className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-xs font-medium text-primary shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isVi ? 'Đã cấu hình BYOK' : 'BYOK Configured'}
          </span>
        )}
      </div>

      <TikTokRedirectUriBox isVi={isVi} copied={copied} onCopy={() => void handleCopyRedirectUri()} />
      <TikTokCredentialFields
        clientKey={clientKey}
        clientSecret={clientSecret}
        onClientKeyChange={setClientKey}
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

      <TikTokQuickConnectLinks isVi={isVi} />
    </section>
  );
}
