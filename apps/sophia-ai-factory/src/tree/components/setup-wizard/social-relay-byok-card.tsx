"use client";

import React, { useEffect, useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { SocialRelayProvider } from '@/tree/publishing/social-relay-adapter';

interface SocialRelayStatusResponse {
  configured?: boolean;
  provider?: SocialRelayProvider | null;
  maskedKey?: string | null;
  profileId?: string | null;
  error?: string;
}

export function SocialRelayByokCard() {
  const [provider, setProvider] = useState<SocialRelayProvider>('upload_post');
  const [apiKey, setApiKey] = useState('');
  const [profileId, setProfileId] = useState('');
  const [configured, setConfigured] = useState(false);
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/setup-wizard/social-relay')
      .then(async (res) => (res.ok ? ((await res.json()) as SocialRelayStatusResponse) : null))
      .then((data) => {
        if (!active || !data?.configured) return;
        setConfigured(true);
        if (data.provider) setProvider(data.provider);
        setMaskedKey(data.maskedKey ?? null);
        setProfileId(data.profileId ?? '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (apiKey.trim().length < 8) {
      setErrorMsg('Khóa API cần tối thiểu 8 ký tự / API key must be at least 8 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/setup-wizard/social-relay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          provider,
          apiKey: apiKey.trim(),
          ...(profileId.trim() ? { profileId: profileId.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as SocialRelayStatusResponse;
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể lưu khóa Social Relay / Failed to save Social Relay key.');
        return;
      }
      setConfigured(true);
      setMaskedKey(data.maskedKey ?? null);
      setApiKey('');
      setSuccessMsg('Đã lưu & mã hóa Social Relay BYOK / Social Relay BYOK key saved & encrypted.');
    } catch {
      setErrorMsg('Lỗi kết nối khi lưu Social Relay / Network error saving Social Relay key.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRemove() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);
    try {
      const res = await fetch('/api/setup-wizard/social-relay', {
        method: 'DELETE',
        headers: { ...getCsrfHeaders() },
      });
      if (!res.ok) {
        setErrorMsg('Không thể xóa Social Relay / Failed to remove Social Relay key.');
        return;
      }
      setConfigured(false);
      setMaskedKey(null);
      setApiKey('');
      setProfileId('');
      setSuccessMsg('Đã gỡ khóa Social Relay / Social Relay key removed.');
    } catch {
      setErrorMsg('Lỗi kết nối khi xóa Social Relay / Network error removing Social Relay key.');
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <section
      data-testid="social-relay-byok-card"
      className="rounded-xl border border-border bg-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-foreground">
            Social Relay BYOK — Upload-Post / Late API (Tùy chọn / Optional)
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Đăng đa kênh YouTube Shorts, TikTok &amp; Instagram Reels bằng khóa API riêng của bạn (hỗ trợ từ gói BASIC).
            {' · '}Publish to YouTube, TikTok &amp; Instagram using your own relay key (all tiers including BASIC).
          </p>
        </div>
        {configured && (
          <span
            data-testid="social-relay-connected-badge"
            className="inline-flex items-center rounded-md border border-border bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground"
          >
            Đã kết nối / Relay Connected{maskedKey ? ` (${maskedKey})` : ''}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="social-relay-provider" className="block text-xs font-medium text-foreground">
            Nhà cung cấp / Relay Provider
          </label>
          <select
            id="social-relay-provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as SocialRelayProvider)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="upload_post">Upload-Post (api.upload-post.com)</option>
            <option value="late">Late API (getlate.dev)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="social-relay-profile" className="block text-xs font-medium text-foreground">
            Profile / Account ID (Tùy chọn / Optional)
          </label>
          <input
            id="social-relay-profile"
            type="text"
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            placeholder="creator-profile-id"
            className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="social-relay-api-key" className="block text-xs font-medium text-foreground">
          Social Relay API Key (Mã hóa AES-256-GCM / Encrypted at rest)
        </label>
        <input
          id="social-relay-api-key"
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={provider === 'upload_post' ? 'up_live_...' : 'late_...'}
          className="w-full min-h-[44px] rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground"
        />
      </div>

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
          onClick={handleSave}
          disabled={isSaving || isRemoving}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          {isSaving ? 'Đang lưu... / Saving...' : 'Lưu khóa Relay / Save Relay Key'}
        </button>

        {configured && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={isSaving || isRemoving}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            {isRemoving ? 'Đang gỡ... / Removing...' : 'Gỡ khóa / Remove Relay'}
          </button>
        )}
      </div>
    </section>
  );
}
