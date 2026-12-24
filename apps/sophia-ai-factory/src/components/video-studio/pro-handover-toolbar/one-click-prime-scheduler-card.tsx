/**
 * 1-Click Geo-Prime Social Scheduler Card (`+0m YT`, `+32m TikTok`, `+64m Reels`).
 *
 * Computes buyer-locale prime conversion windows via `computeGeoPrimeStaggerSchedule`
 * and either schedules directly via `POST /api/publish/quick-schedule` (when `channelId`
 * is connected) or copies a ready-to-post multi-channel prime schedule pack in 1 click.
 *
 * Zen Design OS V2: semantic tokens only (zero raw hex), bilingual VI/EN,
 * 4 visible async states (`idle`, `loading`, `success`, `error`), `>= 44px` touch target.
 *
 * @module components/video-studio/pro-handover-toolbar/one-click-prime-scheduler-card
 */

'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import {
  computeGeoPrimeStaggerSchedule,
  type GeoPrimeStaggerSchedule,
} from '@/tree/publishing/viral-distribution/geo-prime-stagger-scheduler';

export interface OneClickPrimeTimeSchedulerCardProps {
  readonly runId: string;
  readonly videoId?: string;
  readonly channelId?: string | null;
  readonly productName: string;
  readonly trackedUrl?: string | null;
  readonly vanityCoupon?: string | null;
  readonly videoLocale?: GlobalVideoLocale;
  readonly locale: 'vi' | 'en';
  readonly nowUnixSec?: number;
}

type SchedulerState = 'idle' | 'loading' | 'success' | 'error';

function formatLocalSlot(unixSec: number, utcOffsetMinutes: number): string {
  const shiftedMs = (unixSec + utcOffsetMinutes * 60) * 1000;
  const date = new Date(shiftedMs);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function toSafeHttpUrl(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function buildMultiChannelPackText(
  schedule: GeoPrimeStaggerSchedule,
  productName: string,
  trackedUrl: string | undefined,
  vanityCoupon: string | null | undefined,
  isVi: boolean,
): string {
  const ytTime = formatLocalSlot(schedule.youtubeUnixSec, schedule.utcOffsetMinutes);
  const ttTime = formatLocalSlot(schedule.tiktokUnixSec, schedule.utcOffsetMinutes);
  const igTime = formatLocalSlot(schedule.instagramUnixSec, schedule.utcOffsetMinutes);
  const couponLine = vanityCoupon?.trim() ? ` | Code: ${vanityCoupon.trim()}` : '';
  const linkLine = trackedUrl ? `\nLink: ${trackedUrl}` : '';

  if (isVi) {
    return [
      `Lịch Giờ Vàng Đa Kênh — ${productName} (${schedule.localWindowLabel})`,
      `• YouTube Shorts (+0p): ${ytTime}`,
      `• TikTok (+32p): ${ttTime}`,
      `• Instagram Reels (+64p): ${igTime}`,
      `Caption: Trải nghiệm ${productName}${couponLine} #ad${linkLine}`,
    ].join('\n');
  }

  return [
    `Geo-Prime Multi-Channel Schedule — ${productName} (${schedule.localWindowLabel})`,
    `• YouTube Shorts (+0m): ${ytTime}`,
    `• TikTok (+32m): ${ttTime}`,
    `• Instagram Reels (+64m): ${igTime}`,
    `Caption: Try ${productName}${couponLine} #ad${linkLine}`,
  ].join('\n');
}

async function submitQuickScheduleRequest(params: {
  readonly videoId: string;
  readonly channelId: string;
  readonly productName: string;
  readonly vanityCoupon?: string | null;
  readonly safeTrackedUrl?: string;
  readonly schedule: GeoPrimeStaggerSchedule;
  readonly isVi: boolean;
}): Promise<{ readonly ok: boolean; readonly message: string }> {
  const { videoId, channelId, productName, vanityCoupon, safeTrackedUrl, schedule, isVi } = params;
  const caption = isVi
    ? `Trải nghiệm ${productName}${vanityCoupon ? ` · Mã ${vanityCoupon}` : ''} #ad`
    : `Try ${productName}${vanityCoupon ? ` · Code ${vanityCoupon}` : ''} #ad`;

  try {
    const res = await fetch('/api/publish/quick-schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoId,
        channelId,
        scheduledAt: schedule.youtubeUnixSec,
        caption,
        hashtags: ['shorts', 'affiliate', 'ad'],
        ...(safeTrackedUrl ? { productLink: safeTrackedUrl } : {}),
      }),
    });

    const payload = (await res.json().catch(() => null)) as {
      message?: string;
      error?: string;
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        message:
          payload?.message ||
          payload?.error ||
          (isVi
            ? 'Không thể lên lịch tự động lúc này. Vui lòng thử lại.'
            : 'Unable to auto-schedule right now. Please retry.'),
      };
    }

    return {
      ok: true,
      message: isVi
        ? `Đã lên lịch khung giờ vàng ${schedule.localWindowLabel}.`
        : `Scheduled for prime window ${schedule.localWindowLabel}.`,
    };
  } catch {
    return {
      ok: false,
      message: isVi
        ? 'Lỗi kết nối khi gửi lịch đăng tự động.'
        : 'Network error while scheduling auto-publish.',
    };
  }
}

async function copySchedulePackToClipboard(
  schedule: GeoPrimeStaggerSchedule,
  productName: string,
  safeTrackedUrl: string | undefined,
  vanityCoupon: string | null | undefined,
  isVi: boolean,
): Promise<{ readonly ok: boolean; readonly message: string }> {
  try {
    if (!navigator.clipboard?.writeText) {
      throw new Error('Clipboard unavailable');
    }
    const pack = buildMultiChannelPackText(
      schedule,
      productName,
      safeTrackedUrl,
      vanityCoupon,
      isVi,
    );
    await navigator.clipboard.writeText(pack);
    return {
      ok: true,
      message: isVi
        ? 'Đã sao chép Lịch Giờ Vàng & Bộ Đăng Đa Kênh vào clipboard.'
        : 'Copied Geo-Prime Schedule & Multi-Channel Pack to clipboard.',
    };
  } catch {
    return {
      ok: false,
      message: isVi
        ? 'Trình duyệt chặn Clipboard. Vui lòng sao chép khung giờ ở trên.'
        : 'Clipboard access blocked. Please copy the prime windows shown above.',
    };
  }
}

function resolveCtaLabel(status: SchedulerState, hasConnectedChannel: boolean, isVi: boolean): string {
  if (status === 'loading') {
    return isVi ? 'Đang xử lý lịch giờ vàng…' : 'Scheduling prime window…';
  }
  if (hasConnectedChannel) {
    return isVi ? '📅 Lên Lịch Giờ Vàng Tự Động' : '📅 Auto-Schedule Prime Time';
  }
  return isVi
    ? 'Sao chép Lịch Giờ Vàng & Bộ Đăng Đa Kênh'
    : 'Copy Prime Schedule & Multi-Channel Pack';
}

function renderActionIcon(status: SchedulerState, hasConnectedChannel: boolean) {
  if (status === 'loading') {
    return <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />;
  }
  if (status === 'success') {
    return <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />;
  }
  if (hasConnectedChannel) {
    return <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />;
  }
  return <Copy className="h-4 w-4 text-primary" aria-hidden="true" />;
}

export function OneClickPrimeTimeSchedulerCard({
  runId,
  videoId,
  channelId,
  productName,
  trackedUrl,
  vanityCoupon,
  videoLocale,
  locale,
  nowUnixSec,
}: OneClickPrimeTimeSchedulerCardProps) {
  const isVi = locale === 'vi';
  const [status, setStatus] = useState<SchedulerState>('idle');
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [mountedUnixSec] = useState<number>(() => Math.floor(Date.now() / 1000));

  const resolvedNowUnixSec = nowUnixSec ?? mountedUnixSec;
  const targetVideoLocale: GlobalVideoLocale = videoLocale ?? locale;
  const trimmedChannelId = channelId?.trim() || null;
  const hasConnectedChannel = Boolean(trimmedChannelId);
  const safeTrackedUrl = toSafeHttpUrl(trackedUrl);

  const schedule = useMemo(
    () =>
      computeGeoPrimeStaggerSchedule({
        videoLocale: targetVideoLocale,
        nowUnixSec: resolvedNowUnixSec,
        seedKey: `${runId}:${productName}`,
      }),
    [targetVideoLocale, resolvedNowUnixSec, runId, productName],
  );

  const slots = [
    {
      id: 'yt',
      platform: 'YouTube Shorts',
      offsetLabel: isVi ? '+0p' : '+0m',
      timeLabel: formatLocalSlot(schedule.youtubeUnixSec, schedule.utcOffsetMinutes),
    },
    {
      id: 'tt',
      platform: 'TikTok',
      offsetLabel: isVi ? '+32p' : '+32m',
      timeLabel: formatLocalSlot(schedule.tiktokUnixSec, schedule.utcOffsetMinutes),
    },
    {
      id: 'ig',
      platform: 'Instagram Reels',
      offsetLabel: isVi ? '+64p' : '+64m',
      timeLabel: formatLocalSlot(schedule.instagramUnixSec, schedule.utcOffsetMinutes),
    },
  ];

  const handleAction = async () => {
    setStatus('loading');
    setStatusDetail(null);
    const outcome = trimmedChannelId
      ? await submitQuickScheduleRequest({
          videoId: videoId?.trim() || runId,
          channelId: trimmedChannelId,
          productName,
          vanityCoupon,
          safeTrackedUrl,
          schedule,
          isVi,
        })
      : await copySchedulePackToClipboard(
          schedule,
          productName,
          safeTrackedUrl,
          vanityCoupon,
          isVi,
        );

    setStatus(outcome.ok ? 'success' : 'error');
    setStatusDetail(outcome.message);
  };

  const title = isVi
    ? 'Lên Lịch Giờ Vàng Theo Múi Giờ Người Mua'
    : '1-Click Geo-Prime Social Scheduler';
  const subtitle = isVi
    ? `Khung giờ vàng kế tiếp: ${schedule.localWindowLabel} — tự động rải lệch pha chống đánh dấu spam.`
    : `Next buyer prime window: ${schedule.localWindowLabel} — staggered to maximize reach.`;

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold leading-[1.4] tracking-tight text-foreground">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            {title}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
        >
          {status === 'success' && <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden="true" />}
          {status === 'error' && <AlertCircle className="h-3 w-3 text-destructive" aria-hidden="true" />}
          {schedule.timezone}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {slots.map((slot) => (
          <div key={slot.id} className="rounded-xl border border-border bg-muted/40 px-3 py-2">
            <div className="flex items-center justify-between gap-1 text-xs font-semibold text-foreground">
              <span>{slot.platform}</span>
              <span className="font-mono text-[11px] text-primary">{slot.offsetLabel}</span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">{slot.timeLabel}</p>
          </div>
        ))}
      </div>

      {status === 'success' && statusDetail && (
        <div
          role="status"
          className="mt-2.5 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{statusDetail}</span>
        </div>
      )}

      {status === 'error' && statusDetail && (
        <div
          role="alert"
          className="mt-2.5 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusDetail}</span>
        </div>
      )}

      <button
        type="button"
        disabled={status === 'loading'}
        onClick={() => void handleAction()}
        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold leading-[1.4] text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        {renderActionIcon(status, hasConnectedChannel)}
        <span>{resolveCtaLabel(status, hasConnectedChannel, isVi)}</span>
      </button>
    </section>
  );
}
