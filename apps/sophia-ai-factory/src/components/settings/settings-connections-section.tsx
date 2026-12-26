'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import {
  Link2,
  Unlink,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ArrowDown,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { SocialRelayByokCard } from '@/tree/components/setup-wizard/social-relay-byok-card';
import { ByokFallbackBanner } from './byok-fallback-banner';
import { InstagramByokOauthCard } from './instagram-byok-oauth-card';
import { TikTokByokOauthCard } from './tiktok-byok-oauth-card';
import { YouTubeByokOauthCard } from './youtube-byok-oauth-card';

interface ChannelAccount {
  channelId: string;
  provider: string;
  externalAccountId: string | null;
  displayName: string | null;
  status: string;
  expiresAt: number | null;
}

const SOCIAL_PROVIDERS = [
  { id: 'youtube', label: 'YouTube Shorts', byokProvider: 'youtube_oauth' },
  { id: 'tiktok', label: 'TikTok', byokProvider: 'tiktok_oauth' },
  { id: 'instagram', label: 'Instagram Reels', byokProvider: 'instagram_oauth' },
] as const;

function getAccountStatusLabel(status: string, isVi: boolean): string {
  if (status === 'active') {
    return isVi ? 'Đang hoạt động' : 'ACTIVE';
  }
  if (status === 'expired') {
    return isVi ? 'Cần ủy quyền lại' : 'REAUTHORIZATION_REQUIRED';
  }
  return status.toUpperCase();
}

function getProviderStatusLabel(count: number, hasByokOauth: boolean, isVi: boolean): string {
  if (count > 0) {
    if (isVi) {
      return `${count} tài khoản đã kết nối`;
    }
    return `${count} account${count > 1 ? 's' : ''} connected`;
  }
  if (hasByokOauth) {
    return isVi ? 'Khóa BYOK sẵn sàng • Nhấn Kết nối' : 'BYOK ready • Click Connect';
  }
  return isVi
    ? 'Chưa kết nối • Cần khóa BYOK hoặc dùng Social Relay'
    : 'NOT_CONNECTED • Configure BYOK or use Social Relay';
}

function getProviderActionLabel(count: number, isVi: boolean): string {
  if (count > 0) {
    return isVi ? 'Thêm tài khoản' : 'Add Account';
  }
  return isVi ? 'Kết nối' : 'Connect';
}

interface ConnectedAccountCardProps {
  account: ChannelAccount;
  isBusy: boolean;
  inlineError?: string;
  isVi: boolean;
  onDisconnect: (account: ChannelAccount) => void;
}

function ConnectedAccountCard({
  account,
  isBusy,
  inlineError,
  isVi,
  onDisconnect,
}: ConnectedAccountCardProps) {
  const isActive = account.status === 'active';
  const statusLabel = getAccountStatusLabel(account.status, isVi);

  return (
    <div
      data-testid={`connected-account-${account.channelId}`}
      className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground truncate">
              {account.displayName || account.externalAccountId || account.provider}
            </span>
            {isActive ? (
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
            )}
          </div>
          <p className="text-[11px] font-mono text-muted-foreground mt-0.5 truncate">
            {account.provider.toUpperCase()} • {statusLabel}
          </p>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => onDisconnect(account)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/5 px-4 min-h-[44px] text-xs font-semibold text-destructive hover:bg-destructive/15 transition-colors disabled:opacity-50 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {isVi ? 'Đang xử lý…' : 'Working…'}
            </>
          ) : (
            <>
              <Unlink className="h-3.5 w-3.5" />
              {isVi ? 'Ngắt kết nối' : 'Disconnect'}
            </>
          )}
        </button>
      </div>

      {inlineError && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] text-destructive"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{inlineError}</span>
        </div>
      )}
    </div>
  );
}

interface ProviderConnectCardProps {
  id: string;
  label: string;
  count: number;
  hasByokOauth: boolean;
  isVi: boolean;
  onScrollToByok: (providerId: string) => void;
}

function ProviderConnectCard({
  id,
  label,
  count,
  hasByokOauth,
  isVi,
  onScrollToByok,
}: ProviderConnectCardProps) {
  const canConnectDirectly = hasByokOauth || count > 0;

  return (
    <div
      data-testid={`connection-card-${id}`}
      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4"
    >
      <div className="min-w-0">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
          {getProviderStatusLabel(count, hasByokOauth, isVi)}
        </p>
      </div>

      {canConnectDirectly ? (
        <a
          href={`/api/oauth/${id}/connect`}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 min-h-[44px] text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Link2 className="h-3.5 w-3.5" />
          {getProviderActionLabel(count, isVi)}
        </a>
      ) : (
        <button
          type="button"
          data-testid={`scroll-to-byok-${id}`}
          onClick={() => onScrollToByok(id)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-4 min-h-[44px] text-xs font-semibold text-primary hover:bg-primary/15 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          {isVi ? 'Nhập khóa BYOK ↓' : 'Set BYOK Key ↓'}
        </button>
      )}
    </div>
  );
}

function ByokPublishingCards({
  isVi,
  onByokChange,
}: {
  isVi: boolean;
  onByokChange: () => void;
}) {
  return (
    <div className="space-y-5 pt-2 border-t border-border/70">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
              {isVi
                ? 'Lộ trình 1 — Khuyên dùng cho CEO (60 giây · Không cần xin duyệt Google/TikTok/Meta App)'
                : 'Path 1 — Recommended for CEOs (60s · No Google/TikTok/Meta App Review)'}
            </h3>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isVi
              ? 'Dán 1 khóa Social Relay duy nhất (Upload-Post / Late / Postiz / n8n Webhook) để tự động đăng đồng loạt YouTube Shorts, TikTok & Instagram Reels.'
              : 'Paste 1 Social Relay key (Upload-Post / Late / Postiz / n8n Webhook) to auto-publish across YouTube Shorts, TikTok & Instagram Reels with zero app review.'}
          </p>
        </div>
        <SocialRelayByokCard />
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-muted-foreground shrink-0" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {isVi
              ? 'Lộ trình 2 — Kết nối OAuth Riêng Từng Kênh (BYOK Direct OAuth · 10.000 Quota YouTube/ngày)'
              : 'Path 2 — Per-Channel Direct OAuth (BYOK Direct OAuth · 10,000 YouTube Quota/Day)'}
          </h3>
        </div>
        <div id="byok-oauth-anchor-youtube">
          <YouTubeByokOauthCard onChange={onByokChange} />
        </div>
        <div id="byok-oauth-anchor-tiktok">
          <TikTokByokOauthCard onChange={onByokChange} />
        </div>
        <div id="byok-oauth-anchor-instagram">
          <InstagramByokOauthCard onChange={onByokChange} />
        </div>
      </div>
    </div>
  );
}

function ConnectionsSectionHeader({
  isVi,
  loading,
  onRefresh,
}: {
  isVi: boolean;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-foreground">
          {isVi ? 'Kết nối kênh mạng xã hội & xuất bản' : 'Social & Publishing Connections'}
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          {isVi
            ? 'Kết nối 3 kênh video ngắn chủ lực (YouTube Shorts, TikTok, Instagram Reels) qua 1-Key Social Relay hoặc BYOK Direct OAuth.'
            : 'Connect the 3 canonical short-form channels (YouTube Shorts, TikTok, Instagram Reels) via 1-Key Social Relay or BYOK Direct OAuth.'}
        </p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-muted/40 px-4 min-h-[44px] text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        {isVi ? 'Làm mới' : 'Refresh'}
      </button>
    </div>
  );
}

function ConnectionsStatusAlerts({
  loadError,
  successMessage,
}: {
  loadError: string | null;
  successMessage: string | null;
}) {
  return (
    <>
      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
    </>
  );
}

export function SettingsConnectionsSection() {
  const locale = useLocale();
  const isVi = locale === 'vi';

  const [accounts, setAccounts] = useState<ChannelAccount[]>([]);
  const [byokProviders, setByokProviders] = useState<ReadonlySet<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyChannelId, setBusyChannelId] = useState<string | null>(null);
  const [accountErrors, setAccountErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadByokProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/user/byok', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as { providers?: unknown };
      if (Array.isArray(data.providers)) {
        setByokProviders(
          new Set(data.providers.filter((item): item is string => typeof item === 'string')),
        );
      }
    } catch {
      // Non-blocking: BYOK cards still render and user can configure credentials below
    }
  }, []);

  const loadChannels = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/v1/integrations/channels', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        accounts?: ChannelAccount[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isVi
              ? `Không thể tải danh sách kênh (HTTP ${res.status})`
              : `Failed to load connections (HTTP ${res.status})`),
        );
      }
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể tải danh sách kênh'
            : 'Failed to load connections',
      );
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void loadChannels();
    void loadByokProviders();
  }, [loadChannels, loadByokProviders]);

  const handleRefresh = useCallback(() => {
    void loadChannels();
    void loadByokProviders();
  }, [loadChannels, loadByokProviders]);

  const handleScrollToByok = useCallback((providerId: string) => {
    const anchor = document.getElementById(`byok-oauth-anchor-${providerId}`);
    if (!anchor) return;
    anchor.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    const firstInput = anchor.querySelector<HTMLInputElement>('input');
    firstInput?.focus();
  }, []);

  const handleDisconnect = async (account: ChannelAccount) => {
    setBusyChannelId(account.channelId);
    setSuccessMessage(null);
    setAccountErrors((prev) => {
      const next = { ...prev };
      delete next[account.channelId];
      return next;
    });

    try {
      const res = await fetch(
        `/api/v1/integrations/channels?channelId=${encodeURIComponent(account.channelId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers: { ...getCsrfHeaders() },
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isVi
              ? `Ngắt kết nối thất bại (HTTP ${res.status})`
              : `Disconnect failed (HTTP ${res.status})`),
        );
      }
      setSuccessMessage(
        isVi
          ? `Đã ngắt kết nối ${account.displayName || account.provider}.`
          : `Disconnected ${account.displayName || account.provider}.`,
      );
      await loadChannels();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isVi
            ? 'Ngắt kết nối thất bại'
            : 'Disconnect failed';
      setAccountErrors((prev) => ({ ...prev, [account.channelId]: msg }));
    } finally {
      setBusyChannelId(null);
    }
  };

  return (
    <section
      data-testid="settings-connections-panel"
      className="bg-card rounded-[28px] p-6 shadow-sm border border-border/80 space-y-6"
    >
      <ConnectionsSectionHeader isVi={isVi} loading={loading} onRefresh={handleRefresh} />
      <ByokFallbackBanner />
      <ConnectionsStatusAlerts loadError={loadError} successMessage={successMessage} />

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{isVi ? 'Đang tải kết nối kênh…' : 'Loading channel connections…'}</span>
        </div>
      ) : (
        <div className="space-y-5">
          {accounts.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? 'Tài khoản đã kết nối' : 'Connected Accounts'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {accounts.map((account) => (
                  <ConnectedAccountCard
                    key={account.channelId}
                    account={account}
                    isBusy={busyChannelId === account.channelId}
                    inlineError={accountErrors[account.channelId]}
                    isVi={isVi}
                    onDisconnect={(acc) => void handleDisconnect(acc)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? 'Thêm kết nối nền tảng' : 'Connect a Provider'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SOCIAL_PROVIDERS.map(({ id, label, byokProvider }) => (
                <ProviderConnectCard
                  key={id}
                  id={id}
                  label={label}
                  count={accounts.filter((a) => a.provider.toLowerCase() === id).length}
                  hasByokOauth={byokProviders.has(byokProvider)}
                  isVi={isVi}
                  onScrollToByok={handleScrollToByok}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <ByokPublishingCards
        isVi={isVi}
        onByokChange={() => void loadByokProviders()}
      />
    </section>
  );
}
