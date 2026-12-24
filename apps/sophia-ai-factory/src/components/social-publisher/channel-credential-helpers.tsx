'use client';

import React from 'react';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import type { ChannelCardData } from './channel-credentials-grid';
import type { SocialPublisherLocale } from './social-publisher-types';

export const PLATFORM_META: Record<SocialPlatform, { title: string; badgeColor: string }> = {
  YOUTUBE_SHORTS: {
    title: 'YouTube Shorts',
    badgeColor: 'bg-error-container text-on-error-container',
  },
  TIKTOK_V2: {
    title: 'TikTok',
    badgeColor: 'bg-secondary-container text-on-secondary-container',
  },
  INSTAGRAM_REELS: {
    title: 'Instagram Reels',
    badgeColor: 'bg-tertiary-container text-on-tertiary-container',
  },
};

export function formatExpiryDays(
  expiresAt: number,
  locale: SocialPublisherLocale = 'vi',
): string {
  const isVi = locale === 'vi';
  const diffHours = Math.max(0, Math.floor((expiresAt - Date.now()) / (1000 * 60 * 60)));
  if (diffHours <= 0) return isVi ? 'Đã hết hạn' : 'Expired';
  const days = Math.floor(diffHours / 24);
  const hours = diffHours % 24;
  if (isVi) {
    return days > 0 ? `${days} ngày ${hours} giờ` : `${hours} giờ`;
  }
  return days > 0 ? `${days}d ${hours}h` : `${hours}h`;
}

export function ChannelStatusBadge({
  channel: ch,
  locale = 'vi',
}: {
  channel: ChannelCardData;
  locale?: SocialPublisherLocale;
}) {
  const isVi = locale === 'vi';

  if (ch.killSwitchActive) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-error-container text-on-error-container">
        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
        {isVi ? 'Đang tạm dừng' : 'Paused'}
      </span>
    );
  }
  if (ch.status === 'HEALTHY') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
        {isVi ? 'Đang hoạt động' : 'Connected'}
      </span>
    );
  }
  if (ch.status === 'EXPIRING_SOON') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-tertiary-container text-on-tertiary-container">
        <Clock className="w-3 h-3" aria-hidden="true" />
        {isVi ? 'Sắp hết hạn' : 'Expiring Soon'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container-high text-on-surface-variant">
      {isVi ? 'Chưa kết nối' : 'Not Connected'}
    </span>
  );
}
