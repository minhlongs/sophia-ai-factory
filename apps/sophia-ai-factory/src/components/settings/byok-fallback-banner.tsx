'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

type FallbackProvider = 'youtube' | 'tiktok' | 'instagram';

const PROVIDER_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
};

interface OauthBannerState {
  fallbackProvider: FallbackProvider | null;
  connectedProvider: string | null;
  oauthError: string | null;
}

const EMPTY_STATE: OauthBannerState = {
  fallbackProvider: null,
  connectedProvider: null,
  oauthError: null,
};

const SAFE_ERROR_CODE_REGEX = /^[a-z0-9_-]{1,48}$/i;

function formatProviderLabel(provider: string): string {
  return PROVIDER_LABELS[provider] ?? 'OAuth';
}

function detectFallbackProvider(params: URLSearchParams): FallbackProvider | null {
  if (params.get('youtube') === 'byok_fallback') return 'youtube';
  if (params.get('tiktok') === 'byok_fallback') return 'tiktok';
  if (params.get('instagram') === 'byok_fallback') return 'instagram';
  return null;
}

function parseOauthBannerState(search: string): OauthBannerState {
  const params = new URLSearchParams(search);
  const rawConnected = params.get('connected')?.trim().toLowerCase() ?? '';
  const connected = Object.prototype.hasOwnProperty.call(PROVIDER_LABELS, rawConnected)
    ? rawConnected
    : null;
  const error = params.get('error')?.trim() || null;
  return {
    fallbackProvider: detectFallbackProvider(params),
    connectedProvider: connected,
    oauthError: error,
  };
}

function getOauthErrorMessage(errorCode: string, isVi: boolean): string {
  const normalized = errorCode.toLowerCase();
  if (normalized === 'oauth_denied' || normalized === 'access_denied') {
    return isVi
      ? 'Bạn đã hủy cấp quyền OAuth. Nhấn Kết nối lại bất cứ lúc nào khi sẵn sàng.'
      : 'OAuth authorization was canceled. Click Connect again whenever you are ready.';
  }
  if (normalized === 'workspace_forbidden' || normalized === 'no_workspace') {
    return isVi
      ? 'Tài khoản hiện tại không có quyền kết nối kênh vào không gian làm việc này.'
      : 'Your account does not have permission to connect channels to this workspace.';
  }
  if (normalized === 'connection_failed') {
    return isVi
      ? 'Kết nối OAuth thất bại. Vui lòng kiểm tra lại Client ID/Secret & Redirect URI rồi thử lại.'
      : 'OAuth connection failed. Please verify your Client ID/Secret & Redirect URI and try again.';
  }
  if (SAFE_ERROR_CODE_REGEX.test(errorCode)) {
    return isVi
      ? `Không thể hoàn tất kết nối OAuth (${errorCode}). Vui lòng kiểm tra cấu hình BYOK và thử lại.`
      : `Could not complete OAuth connection (${errorCode}). Please verify your BYOK configuration and try again.`;
  }
  return isVi
    ? 'Không thể hoàn tất kết nối OAuth. Vui lòng kiểm tra cấu hình BYOK và thử lại.'
    : 'Could not complete OAuth connection. Please verify your BYOK configuration and try again.';
}

export function ByokFallbackBanner() {
  const isVi = useLocale() === 'vi';
  const [bannerState, setBannerState] = useState<OauthBannerState>(EMPTY_STATE);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setBannerState(parseOauthBannerState(window.location.search));
  }, []);

  const { fallbackProvider, connectedProvider, oauthError } = bannerState;
  if (!fallbackProvider && !connectedProvider && !oauthError) return null;

  return (
    <div className="space-y-2.5">
      {fallbackProvider && (
        <div
          role="status"
          data-testid="byok-fallback-banner"
          className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-foreground"
        >
          <ShieldAlert className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-semibold text-foreground">
              {isVi
                ? `Cần cấu hình ${formatProviderLabel(fallbackProvider)} OAuth BYOK riêng trước khi kết nối`
                : `Personal ${formatProviderLabel(fallbackProvider)} OAuth BYOK credentials required before connecting`}
            </p>
            <p className="text-muted-foreground">
              {isVi
                ? `Vui lòng dán OAuth Client ID/Key & Secret cá nhân của ${formatProviderLabel(fallbackProvider)} vào thẻ BYOK bên dưới (không giới hạn quota dùng chung, mã hóa AES-256-GCM), sau đó nhấn Kết nối lại.`
                : `Paste your personal ${formatProviderLabel(fallbackProvider)} OAuth Client ID/Key & Secret into the BYOK card below (zero shared quota limits, AES-256-GCM encrypted), then click Connect again.`}
            </p>
          </div>
        </div>
      )}

      {connectedProvider && (
        <div
          role="status"
          data-testid="oauth-connected-banner"
          className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-semibold text-foreground">
              {isVi
                ? `Đã kết nối kênh ${formatProviderLabel(connectedProvider)} thành công và mã hóa token vào không gian làm việc.`
                : `${formatProviderLabel(connectedProvider)} channel connected and encrypted in your workspace.`}
            </p>
          </div>
        </div>
      )}

      {oauthError && (
        <div
          role="alert"
          data-testid="oauth-error-banner"
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-semibold">
              {isVi ? 'Kết nối OAuth chưa hoàn tất' : 'OAuth connection was not completed'}
            </p>
            <p>{getOauthErrorMessage(oauthError, isVi)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
