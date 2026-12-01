/**
 * Vertical Safe Zone Player Component
 * 9:16 aspect ratio preview with native platform safe zone overlays
 * (TikTok, YouTube Shorts, Instagram Reels) to prevent UI occlusion.
 *
 * Layer: UI Component | File size: < 200 LOC | Zero :any.
 * @module components/social-publisher/vertical-safe-zone-player
 */

'use client';

import React, { useState } from 'react';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { Play, Pause, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { SafeZonePlatformOverlay } from './safe-zone-platform-overlay';
import type { SocialPublisherLocale } from './social-publisher-types';

export interface VerticalSafeZonePlayerProps {
  locale?: SocialPublisherLocale;
  videoUrl?: string;
  activePlatform: SocialPlatform;
  onPlatformChange: (platform: SocialPlatform) => void;
  title?: string;
  caption?: string;
}

export function VerticalSafeZonePlayer({
  locale = 'vi',
  videoUrl,
  activePlatform,
  onPlatformChange,
  title,
  caption,
}: VerticalSafeZonePlayerProps) {
  const isVi = locale === 'vi';
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(true);

  const safeZoneToggleTitle = isVi ? 'Bật hoặc tắt khung vùng an toàn' : 'Toggle safe zone guide';

  return (
    <div className="flex flex-col items-center gap-3 w-full font-body">
      <div className="flex flex-wrap items-center justify-between w-full max-w-[320px] px-1 gap-2">
        <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-full border border-outline-variant/25 text-xs font-medium">
          {(
            [
              { id: 'TIKTOK_V2', label: 'TikTok' },
              { id: 'YOUTUBE_SHORTS', label: 'Shorts' },
              { id: 'INSTAGRAM_REELS', label: 'Reels' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activePlatform === item.id}
              onClick={() => onPlatformChange(item.id)}
              className={`min-h-[44px] px-3 py-1.5 rounded-full transition-colors ${
                activePlatform === item.id
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowSafeZone(!showSafeZone)}
          className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            showSafeZone
              ? 'bg-tertiary-container text-on-tertiary-container border-outline-variant/25'
              : 'bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:text-on-surface'
          }`}
          title={safeZoneToggleTitle}
        >
          {showSafeZone ? (
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {showSafeZone
              ? isVi
                ? 'Vùng an toàn 9:16'
                : 'Safe 9:16'
              : isVi
                ? 'Khung gốc'
                : 'Raw'}
          </span>
        </button>
      </div>

      <div className="relative w-full max-w-[280px] aspect-[9/16] rounded-2xl bg-surface-container-highest border-4 border-outline-variant/40 overflow-hidden select-none flex flex-col justify-between">
        {videoUrl ? (
          <video
            src={videoUrl}
            className="absolute inset-0 w-full h-full object-cover"
            loop
            muted
            playsInline
            autoPlay={isPlaying}
          />
        ) : (
          <div className="absolute inset-0 bg-surface-container-lowest flex flex-col items-center justify-center p-4 text-center">
            <div className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-2">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="font-headline text-xs font-semibold text-on-surface">
              {title || (isVi ? 'Chưa chọn video' : 'No video selected')}
            </p>
            <p className="text-[11px] text-on-surface-variant mt-1 max-w-[180px] line-clamp-2">
              {caption || (isVi ? 'Xem trước vùng hiển thị an toàn 9:16' : '9:16 safe-zone preview')}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          aria-label={
            isPlaying
              ? isVi
                ? 'Tạm dừng video'
                : 'Pause video'
              : isVi
                ? 'Phát video'
                : 'Play video'
          }
          className="absolute inset-0 m-auto min-h-[44px] min-w-[44px] w-11 h-11 rounded-full bg-surface-container/90 border border-outline-variant/40 flex items-center justify-center text-on-surface hover:scale-105 active:scale-95 transition-transform z-20"
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Play className="w-5 h-5 ml-0.5" aria-hidden="true" />
          )}
        </button>

        {showSafeZone && (
          <SafeZonePlatformOverlay
            locale={locale}
            activePlatform={activePlatform}
            caption={caption}
          />
        )}

        <div className="absolute bottom-1 right-2 text-[9px] font-mono text-on-surface-variant z-30">
          9:16 (1080×1920)
        </div>
      </div>

      <p className="text-[11px] text-on-surface-variant text-center max-w-[260px]">
        {isVi
          ? 'Đặt phụ đề và sản phẩm trong khung viền đánh dấu để tránh bị che khuất bởi giao diện ứng dụng.'
          : 'Keep captions and products inside the highlighted frame to avoid app UI overlap.'}
      </p>
    </div>
  );
}
