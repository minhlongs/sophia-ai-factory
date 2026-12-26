'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { ShieldAlert } from 'lucide-react';

type FallbackProvider = 'youtube' | 'tiktok' | 'instagram';

const PROVIDER_LABELS: Record<FallbackProvider, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
};

function detectFallbackProvider(search: string): FallbackProvider | null {
  const params = new URLSearchParams(search);
  if (params.get('youtube') === 'byok_fallback') return 'youtube';
  if (params.get('tiktok') === 'byok_fallback') return 'tiktok';
  if (params.get('instagram') === 'byok_fallback') return 'instagram';
  return null;
}

export function ByokFallbackBanner() {
  const isVi = useLocale() === 'vi';
  const [provider, setProvider] = useState<FallbackProvider | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setProvider(detectFallbackProvider(window.location.search));
  }, []);

  if (!provider) return null;

  const label = PROVIDER_LABELS[provider];

  return (
    <div
      role="status"
      data-testid="byok-fallback-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-foreground"
    >
      <ShieldAlert className="h-4 w-4 text-primary shrink-0 mt-0.5" />
      <div className="space-y-1 leading-relaxed">
        <p className="font-semibold text-foreground">
          {isVi
            ? `Cần cấu hình ${label} OAuth BYOK riêng trước khi kết nối`
            : `Personal ${label} OAuth BYOK credentials required before connecting`}
        </p>
        <p className="text-muted-foreground">
          {isVi
            ? `Vui lòng dán OAuth Client ID/Key & Secret cá nhân của ${label} vào thẻ BYOK bên dưới (không giới hạn quota dùng chung, mã hóa AES-256-GCM), sau đó nhấn Kết nối lại.`
            : `Paste your personal ${label} OAuth Client ID/Key & Secret into the BYOK card below (zero shared quota limits, AES-256-GCM encrypted), then click Connect again.`}
        </p>
      </div>
    </div>
  );
}
