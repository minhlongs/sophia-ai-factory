'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link2, Unlink, CheckCircle2, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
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
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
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

function getProviderCountLabel(count: number, isVi: boolean): string {
  if (count === 0) {
    return isVi ? 'Chưa kết nối' : 'NOT_CONNECTED';
  }
  if (isVi) {
    return `${count} tài khoản đã kết nối`;
  }
  return `${count} account${count > 1 ? 's' : ''} connected`;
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
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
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
  isVi: boolean;
}

function ProviderConnectCard({ id, label, count, isVi }: ProviderConnectCardProps) {
  return (
    <div
      data-testid={`connection-card-${id}`}
      className="flex items-center justify-between rounded-2xl border border-border bg-background p-4"
    >
      <div>
        <span className="text-sm font-semibold text-foreground">{label}</span>
        <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
          {getProviderCountLabel(count, isVi)}
        </p>
      </div>

      <a
        href={`/api/oauth/${id}/connect`}
        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 min-h-[44px] text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Link2 className="h-3.5 w-3.5" />
        {getProviderActionLabel(count, isVi)}
      </a>
    </div>
  );
}

function ByokPublishingCards({ isVi }: { isVi: boolean }) {
  return (
    <div className="space-y-3 pt-2 border-t border-border/70">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {isVi
          ? 'Xuất bản BYOK & Social Relay (0 Băng thông)'
          : 'BYOK Publishing & Zero-Bandwidth Social Relay'}
      </h3>
      <YouTubeByokOauthCard />
      <TikTokByokOauthCard />
      <InstagramByokOauthCard />
      <SocialRelayByokCard />
    </div>
  );
}

export function SettingsConnectionsSection() {
  const locale = useLocale();
  const isVi = locale === 'vi';

  const [accounts, setAccounts] = useState<ChannelAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyChannelId, setBusyChannelId] = useState<string | null>(null);
  const [accountErrors, setAccountErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
  }, [loadChannels]);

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {isVi ? 'Kết nối kênh mạng xã hội & xuất bản' : 'Social & Publishing Connections'}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            {isVi
              ? 'Kết nối các tài khoản OAuth cho phân phối đa kênh (YouTube, Facebook, TikTok, Instagram). Hỗ trợ nhiều tài khoản cho mỗi nền tảng.'
              : 'Connect authorized OAuth accounts for Omnichannel Distribution (YouTube, Facebook, TikTok, Instagram). Multiple accounts per provider are supported.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadChannels()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-muted/40 px-4 min-h-[44px] text-xs font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isVi ? 'Làm mới' : 'Refresh'}
        </button>
      </div>

      <ByokFallbackBanner />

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
          className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SOCIAL_PROVIDERS.map(({ id, label }) => (
                <ProviderConnectCard
                  key={id}
                  id={id}
                  label={label}
                  count={accounts.filter((a) => a.provider.toLowerCase() === id).length}
                  isVi={isVi}
                />
              ))}
            </div>
          </div>

          <ByokPublishingCards isVi={isVi} />
        </div>
      )}
    </section>
  );
}
