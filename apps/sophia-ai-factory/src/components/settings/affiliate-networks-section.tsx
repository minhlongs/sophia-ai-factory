'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Link2, CheckCircle2, AlertCircle, Trash2, KeyRound, Loader2 } from 'lucide-react';

interface AffiliateNetworkStatus {
  network: string;
  connected: boolean;
  status?: string;
  updatedAt?: string | null;
}

const SUPPORTED_NETWORKS = [
  { id: 'accesstrade', label: 'AccessTrade', fieldKey: 'api_key', placeholder: 'AccessTrade API Key' },
  { id: 'cj', label: 'CJ Affiliate', fieldKey: 'api_key', placeholder: 'CJ Personal Access Token' },
  { id: 'partnerstack', label: 'PartnerStack', fieldKey: 'api_key', placeholder: 'PartnerStack API Key' },
  { id: 'rewardful', label: 'Rewardful', fieldKey: 'api_key', placeholder: 'Rewardful API Key' },
  { id: 'awin', label: 'Awin', fieldKey: 'api_token', placeholder: 'Awin API Token' },
] as const;

function readCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)csrf-token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

type SupportedNetwork = (typeof SUPPORTED_NETWORKS)[number];

interface NetworkFeedback {
  type: 'ok' | 'err';
  msg: string;
}

interface AffiliateNetworkCardProps {
  net: SupportedNetwork;
  isConnected: boolean;
  isBusy: boolean;
  isVi: boolean;
  inputValue: string;
  feedback?: NetworkFeedback;
  onInputChange: (value: string) => void;
  onSave: () => void;
  onDisconnect: () => void;
}

function getNetworkStatusBadgeLabel(isConnected: boolean, isVi: boolean): string {
  if (isConnected) {
    return isVi ? 'Đã kết nối' : 'Connected';
  }
  return isVi ? 'Chưa kết nối' : 'Not connected';
}

function getSaveActionLabel(isBusy: boolean, isVi: boolean): string {
  if (isBusy) {
    return isVi ? 'Đang lưu…' : 'Saving…';
  }
  return isVi ? 'Lưu' : 'Save';
}

function AffiliateNetworkCard({
  net,
  isConnected,
  isBusy,
  isVi,
  inputValue,
  feedback,
  onInputChange,
  onSave,
  onDisconnect,
}: AffiliateNetworkCardProps) {
  const badgeClass = isConnected
    ? 'inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400'
    : 'inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground';

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">{net.label}</span>
        </div>
        <span className={badgeClass}>
          {isConnected && <CheckCircle2 className="w-3 h-3" />}
          {getNetworkStatusBadgeLabel(isConnected, isVi)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="password"
          autoComplete="off"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={isConnected ? '•••••••••••• (write-only)' : net.placeholder}
          className="flex-1 min-h-[44px] rounded-full border border-border bg-background px-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          disabled={isBusy}
        />
        <button
          type="button"
          disabled={isBusy}
          onClick={onSave}
          className="min-h-[44px] rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {getSaveActionLabel(isBusy, isVi)}
        </button>
        {isConnected && (
          <button
            type="button"
            disabled={isBusy}
            onClick={onDisconnect}
            aria-label={isVi ? `Ngắt kết nối ${net.label}` : `Disconnect ${net.label}`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-destructive/30 text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={
            feedback.type === 'err'
              ? 'text-xs text-destructive flex items-center gap-1.5'
              : 'text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5'
          }
        >
          {feedback.type === 'err' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}
    </div>
  );
}

export function AffiliateNetworksSection() {
  const locale = useLocale();
  const isVi = locale === 'vi';

  const [statuses, setStatuses] = useState<Record<string, AffiliateNetworkStatus>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [busyNetwork, setBusyNetwork] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { type: 'ok' | 'err'; msg: string }>>({});

  const fetchNetworks = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/v1/integrations/affiliate-networks', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        networks?: AffiliateNetworkStatus[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error || (isVi ? 'Không thể tải danh sách mạng tiếp thị liên kết.' : 'Failed to load affiliate networks.'));
        return;
      }
      const map: Record<string, AffiliateNetworkStatus> = {};
      for (const item of data.networks ?? []) {
        map[item.network] = item;
      }
      setStatuses(map);
    } catch {
      setLoadError(isVi ? 'Lỗi kết nối khi tải mạng tiếp thị liên kết.' : 'Network error loading affiliate networks.');
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void fetchNetworks();
  }, [fetchNetworks]);

  async function handleSave(networkId: string, fieldKey: string) {
    const rawValue = (inputs[networkId] ?? '').trim();
    if (!rawValue) {
      setFeedback((prev) => ({
        ...prev,
        [networkId]: { type: 'err', msg: isVi ? 'Vui lòng nhập mã xác thực.' : 'Please enter a valid key.' },
      }));
      return;
    }
    setBusyNetwork(networkId);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[networkId];
      return next;
    });
    try {
      const res = await fetch('/api/v1/integrations/affiliate-networks', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-csrf-token': readCsrfToken(),
        },
        body: JSON.stringify({
          network: networkId,
          payload: { [fieldKey]: rawValue },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [networkId]: {
            type: 'err',
            msg: data.error || (isVi ? 'Lưu kết nối thất bại.' : 'Failed to save connection.'),
          },
        }));
        return;
      }
      setInputs((prev) => ({ ...prev, [networkId]: '' }));
      setFeedback((prev) => ({
        ...prev,
        [networkId]: {
          type: 'ok',
          msg: isVi ? 'Đã mã hóa và lưu kết nối thành công.' : 'Encrypted and saved successfully.',
        },
      }));
      await fetchNetworks();
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [networkId]: { type: 'err', msg: isVi ? 'Lỗi mạng khi lưu kết nối.' : 'Network error saving connection.' },
      }));
    } finally {
      setBusyNetwork(null);
    }
  }

  async function handleDisconnect(networkId: string) {
    setBusyNetwork(networkId);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[networkId];
      return next;
    });
    try {
      const res = await fetch(`/api/v1/integrations/affiliate-networks/${encodeURIComponent(networkId)}`, {
        method: 'DELETE',
        headers: { 'x-csrf-token': readCsrfToken() },
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [networkId]: {
            type: 'err',
            msg: data.error || (isVi ? 'Ngắt kết nối thất bại.' : 'Failed to disconnect.'),
          },
        }));
        return;
      }
      setFeedback((prev) => ({
        ...prev,
        [networkId]: { type: 'ok', msg: isVi ? 'Đã ngắt kết nối.' : 'Disconnected.' },
      }));
      await fetchNetworks();
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [networkId]: { type: 'err', msg: isVi ? 'Lỗi mạng khi ngắt kết nối.' : 'Network error disconnecting.' },
      }));
    } finally {
      setBusyNetwork(null);
    }
  }

  return (
    <section className="rounded-3xl border border-border bg-card p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            {isVi ? 'Kết nối Mạng Tiếp Thị Liên Kết (BYOK)' : 'Affiliate Network Connections (BYOK)'}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            {isVi
              ? 'Khóa API được mã hóa chỉ ghi (write-only) theo từng workspace và không bao giờ hiển thị lại.'
              : 'API keys are encrypted write-only per workspace and are never displayed again.'}
          </p>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isVi ? 'Đang tải trạng thái kết nối…' : 'Loading connection status…'}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SUPPORTED_NETWORKS.map((net) => (
            <AffiliateNetworkCard
              key={net.id}
              net={net}
              isConnected={Boolean(statuses[net.id]?.connected)}
              isBusy={busyNetwork === net.id}
              isVi={isVi}
              inputValue={inputs[net.id] ?? ''}
              feedback={feedback[net.id]}
              onInputChange={(value) => setInputs((prev) => ({ ...prev, [net.id]: value }))}
              onSave={() => void handleSave(net.id, net.fieldKey)}
              onDisconnect={() => void handleDisconnect(net.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
