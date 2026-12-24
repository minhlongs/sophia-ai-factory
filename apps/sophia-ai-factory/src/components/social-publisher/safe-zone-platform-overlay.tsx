'use client';

import React from 'react';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import type { SocialPublisherLocale } from './social-publisher-types';

export function SafeZonePlatformOverlay({
  locale = 'vi',
  activePlatform,
  caption,
}: {
  locale?: SocialPublisherLocale;
  activePlatform: SocialPlatform;
  caption?: string;
}) {
  const isVi = locale === 'vi';

  const platformHeader =
    activePlatform === 'TIKTOK_V2'
      ? isVi
        ? 'Đang theo dõi | Dành cho bạn'
        : 'Following | For You'
      : activePlatform === 'YOUTUBE_SHORTS'
        ? 'Shorts'
        : 'Reels';

  return (
    <>
      <div className="absolute inset-x-4 top-12 bottom-24 border border-dashed border-tertiary rounded-lg pointer-events-none z-10 bg-tertiary-container/10">
        <span className="absolute -top-2.5 left-2 px-1.5 py-0.5 bg-tertiary-container text-on-tertiary-container text-[9px] font-bold rounded uppercase tracking-wider">
          {isVi ? 'Vùng an toàn' : 'Safe Zone'}
        </span>
      </div>

      <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-3 text-on-surface">
        <div className="h-10 bg-surface-container/85 backdrop-blur-sm rounded border border-outline-variant/25 flex items-center justify-between px-2 text-[9px] font-mono text-on-surface-variant">
          <span>{platformHeader}</span>
          <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[8px] font-body font-semibold">
            {isVi ? 'Vùng giao diện trên' : 'Top UI Zone'}
          </span>
        </div>

        <div className="flex justify-end my-auto">
          <div className="flex flex-col items-center gap-2 p-1.5 rounded bg-surface-container/85 backdrop-blur-sm border border-outline-variant/25 text-[9px] font-body text-on-surface-variant">
            <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[8px] font-semibold">
              {isVi ? 'Thích' : 'Like'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[8px] font-semibold">
              {isVi ? 'Bình luận' : 'Comment'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[8px] font-semibold">
              {isVi ? 'Chia sẻ' : 'Share'}
            </span>
          </div>
        </div>

        <div className="p-2 rounded bg-surface-container/90 backdrop-blur-sm border border-outline-variant/25 text-[9px] space-y-1">
          <div className="flex items-center justify-between text-on-surface-variant font-mono gap-1">
            <span className="font-semibold text-on-surface truncate">
              {isVi ? 'Tên kênh của bạn' : 'Your channel'}
            </span>
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[8px] font-body font-semibold">
              {isVi ? 'Vùng giao diện dưới' : 'Bottom UI Zone'}
            </span>
          </div>
          <p className="text-[10px] text-on-surface-variant line-clamp-2 leading-tight font-body">
            {caption || (isVi ? '#video #tudonghoa' : '#video #automation')}
          </p>
          <div className="text-[8px] text-on-surface-variant font-body">
            {isVi ? 'Âm thanh gốc' : 'Original Audio'}
          </div>
        </div>
      </div>
    </>
  );
}
