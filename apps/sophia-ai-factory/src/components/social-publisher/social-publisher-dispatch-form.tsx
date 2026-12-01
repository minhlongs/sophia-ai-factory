'use client';

/**
 * Dispatch form for SocialPublisherCockpit.
 * @module components/social-publisher/social-publisher-dispatch-form
 */

import React from 'react';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { Send, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import type { SocialPublisherLocale } from './social-publisher-types';

export interface SocialPublisherDispatchFormProps {
  locale?: SocialPublisherLocale;
  title: string;
  setTitle: (v: string) => void;
  caption: string;
  setCaption: (v: string) => void;
  videoUrl: string;
  setVideoUrl: (v: string) => void;
  selectedPlatforms: SocialPlatform[];
  togglePlatform: (p: SocialPlatform) => void;
  useJitter: boolean;
  setUseJitter: (v: boolean) => void;
  isSubmitting: boolean;
  alert: { type: 'ok' | 'err'; text: string } | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function SocialPublisherDispatchForm({
  locale = 'vi',
  title,
  setTitle,
  caption,
  setCaption,
  videoUrl,
  setVideoUrl,
  selectedPlatforms,
  togglePlatform,
  useJitter,
  setUseJitter,
  isSubmitting,
  alert,
  onSubmit,
}: SocialPublisherDispatchFormProps) {
  const isVi = locale === 'vi';

  return (
    <form
      onSubmit={onSubmit}
      className="lg:col-span-7 space-y-4 p-5 rounded-xl bg-surface-container border border-outline-variant/25 font-body"
    >
      <h3 className="font-headline text-sm font-bold text-on-surface flex items-center gap-1.5">
        <Sparkles className="w-4 h-4 text-tertiary" aria-hidden="true" />
        {isVi ? 'Cấu hình bài đăng' : 'Post Configuration'}
      </h3>

      {alert && (
        <div
          role={alert.type === 'err' ? 'alert' : 'status'}
          className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
            alert.type === 'ok'
              ? 'bg-secondary-container text-on-secondary-container border-outline-variant/25'
              : 'bg-error-container text-on-error-container border-error/30'
          }`}
        >
          {alert.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="sp-title" className="block text-xs font-semibold text-on-surface">
          {isVi ? 'Tiêu đề video *' : 'Video Title *'}
        </label>
        <input
          id="sp-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            isVi
              ? 'VD: 3 bí quyết xây dựng kênh video tự động'
              : 'e.g. 3 tips for automated video channels'
          }
          className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-lg border border-outline-variant/25 bg-surface-container-low text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sp-caption" className="block text-xs font-semibold text-on-surface">
          {isVi ? 'Mô tả & thẻ chủ đề' : 'Caption & Hashtags'}
        </label>
        <textarea
          id="sp-caption"
          rows={3}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={
            isVi
              ? '#video #tudonghoa #sangtaonoidung'
              : '#video #automation #contentcreator'
          }
          className="w-full min-h-[88px] px-3.5 py-2.5 text-sm rounded-lg border border-outline-variant/25 bg-surface-container-low text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sp-video-url" className="block text-xs font-semibold text-on-surface">
          {isVi ? 'Đường dẫn video (MP4)' : 'Video URL (MP4)'}
        </label>
        <input
          id="sp-video-url"
          type="url"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="https://example.com/videos/clip-916.mp4"
          className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-lg border border-outline-variant/25 bg-surface-container-low text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="space-y-2 pt-1">
        <span className="block text-xs font-semibold text-on-surface">
          {isVi ? 'Nền tảng đăng bài' : 'Target Platforms'}
        </span>
        <div className="flex flex-wrap gap-2">
          {(['YOUTUBE_SHORTS', 'TIKTOK_V2', 'INSTAGRAM_REELS'] as const).map((p) => {
            const selected = selectedPlatforms.includes(p);
            const label =
              p === 'YOUTUBE_SHORTS'
                ? 'YouTube Shorts'
                : p === 'TIKTOK_V2'
                  ? 'TikTok'
                  : 'Instagram Reels';
            return (
              <button
                key={p}
                type="button"
                aria-pressed={selected}
                onClick={() => togglePlatform(p)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  selected
                    ? 'bg-primary-container text-on-primary-container border-primary/40'
                    : 'bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <label
        htmlFor="sp-jitter"
        className="flex items-center justify-between gap-3 min-h-[44px] p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/25 cursor-pointer"
      >
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-on-surface">
            {isVi ? 'Giãn cách thời gian tự nhiên' : 'Natural Publishing Spacing'}
          </span>
          <p className="text-[11px] text-on-surface-variant">
            {isVi
              ? 'Thêm khoảng nghỉ ngẫu nhiên 3–15 phút giữa các nền tảng để bảo vệ tài khoản.'
              : 'Add a random 3–15 minute delay between platforms to protect your accounts.'}
          </p>
        </div>
        <input
          id="sp-jitter"
          type="checkbox"
          checked={useJitter}
          onChange={(e) => setUseJitter(e.target.checked)}
          className="h-5 w-5 shrink-0 rounded accent-primary"
        />
      </label>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[44px] py-2.5 px-5 rounded-full bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
      >
        <Send className="w-4 h-4" aria-hidden="true" />
        <span>
          {isSubmitting
            ? isVi
              ? 'Đang gửi yêu cầu...'
              : 'Scheduling...'
            : isVi
              ? 'Lên lịch đăng bài (+3–15 phút)'
              : 'Schedule Publish (+3–15 min)'}
        </span>
      </button>
    </form>
  );
}
