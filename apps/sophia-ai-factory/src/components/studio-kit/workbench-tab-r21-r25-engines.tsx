'use client';

/**
 * Step 5 — Scale, Geo-Routing, Cadence & Integer-Cent Payouts (Rounds 21–25).
 * Styled with Google MD3 Expressive tonal cards and zero developer jargon.
 */

import { useMemo, useState } from 'react';
import { scoreFrame1VisualHook, type ShortFormPlatform } from '@/seed/video/frame1-hook-scorer';
import { resolveGeoFailoverOffer } from '@/seed/affiliate/geo-failover-router';
import { evaluateCreatorCadence } from '@/seed/growth/creator-cadence-engine';
import { allocateIntegerCentWaterfall } from '@/seed/finance/integer-cent-waterfall';

function pickLocale(locale: 'vi' | 'en', vi: string, en: string): string {
  return locale === 'vi' ? vi : en;
}

export function WorkbenchTabR21R25Engines({ locale }: { readonly locale: 'vi' | 'en' }) {
  const [country, setCountry] = useState<'VN' | 'US' | 'UK' | 'SG'>('VN');
  const [platform, setPlatform] = useState<ShortFormPlatform>('tiktok');
  const [postsToday, setPostsToday] = useState(2);
  const [grossUsd, setGrossUsd] = useState(999.99);

  const frame1 = useMemo(
    () =>
      scoreFrame1VisualHook({
        platform,
        headline: pickLocale(locale, 'Giảm 40% Phí Giao Dịch 2026', 'Cut Trading Fees 40% in 2026'),
        textHex: `${String.fromCharCode(35)}FFFFFF`,
        bgHex: `${String.fromCharCode(35)}090A10`,
        textBox: { x: 100, y: 280, width: 700, height: 180 },
      }),
    [platform, locale],
  );

  const geo = useMemo(
    () =>
      resolveGeoFailoverOffer(
        [
          { id: 'Bybit Global Rebate', url: 'https://partner.bybit.com/b/sophia', blockedCountries: ['US', 'UK'], consecutiveHardFailures: 0, breakerState: 'closed' },
          { id: 'TradingView SaaS Pro', url: 'https://www.tradingview.com/?aff_id=sophia', blockedCountries: [], consecutiveHardFailures: 0, breakerState: 'closed' },
        ],
        country,
      ),
    [country],
  );

  const cadence = useMemo(
    () =>
      evaluateCreatorCadence({
        postsToday,
        dailyCap: 3,
        currentStreakDays: 8,
        graceTokensRemaining: 2,
        actionBlockTripped: false,
      }),
    [postsToday],
  );

  const split = useMemo(() => {
    const safeGrossUsd = Number.isFinite(grossUsd)
      ? Math.min(1_000_000_000, Math.max(0, grossUsd))
      : 0;
    const cents = BigInt(Math.round(safeGrossUsd * 100));
    return allocateIntegerCentWaterfall(cents, [
      { participantId: 'Creator (70%)', role: 'creator', basisPoints: 7000 },
      { participantId: 'VA Editor (20%)', role: 'va_editor', basisPoints: 2000 },
      { participantId: 'Agency (10%)', role: 'agency', basisPoints: 1000 },
    ]);
  }, [grossUsd]);

  const frame1Message = frame1.safeZoneClear
    ? pickLocale(locale, '✅ Chữ nằm gọn trong vùng an toàn (không bị che nút Like/Share)', '✅ Text sits safely inside UI clear zone')
    : frame1.warnings[0];

  const cadenceMessage = cadence.status === 'ready'
    ? pickLocale(locale, `✅ Còn ${cadence.remainingSlotsToday} suất đăng an toàn hôm nay`, `✅ ${cadence.remainingSlotsToday} safe slot(s) remaining today`)
    : pickLocale(locale, '⏳ Đã đủ ngưỡng ngày — tự động dời sang ngày mai để tránh bị bóp reach', '⏳ Daily cap reached — deferring burst to tomorrow');

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* R22: Frame-1 Safe-Zone & Contrast */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-text">
            {pickLocale(locale, 'Khung Hình Đầu (Frame-1)', 'Frame-1 Visual Hook')}
          </span>
          <select
            value={platform}
            aria-label={pickLocale(locale, 'Chọn nền tảng video ngắn', 'Select short-form platform')}
            onChange={(e) => setPlatform(e.target.value as ShortFormPlatform)}
            className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="tiktok">TikTok</option>
            <option value="youtube_shorts">YouTube Shorts</option>
            <option value="instagram_reels">Instagram Reels</option>
          </select>
        </div>
        <div className="md3-tabular-nums text-xl font-bold text-foreground">
          {frame1.score100}/100 • {frame1.contrastRatio}:1 WCAG
        </div>
        <p className="text-xs text-muted-foreground">{frame1Message}</p>
      </div>

      {/* R23: Geo-Routing & Failover */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-text">
            {pickLocale(locale, 'Chuyển Hướng Theo Quốc Gia', 'Edge Geo-Routing & Failover')}
          </span>
          <select
            value={country}
            aria-label={pickLocale(locale, 'Chọn quốc gia người xem', 'Select viewer country')}
            onChange={(e) => setCountry(e.target.value as 'VN' | 'US' | 'UK' | 'SG')}
            className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="VN">Vietnam (VN)</option>
            <option value="US">United States (US)</option>
            <option value="UK">United Kingdom (UK)</option>
            <option value="SG">Singapore (SG)</option>
          </select>
        </div>
        <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
          {geo.selectedOfferId ?? 'Fallback'}
        </div>
        <p className="text-xs text-muted-foreground">{geo.reason}</p>
      </div>

      {/* R24: Anti-Burnout Publishing Cadence */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-primary-text">
          {pickLocale(locale, 'Nhịp Đăng Bài Chống Spam', 'Anti-Burnout Publishing Cadence')}
        </div>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {pickLocale(locale, `Số bài đã đăng hôm nay: ${postsToday} / 3`, `Posts today: ${postsToday} / 3`)}
          <input
            type="range"
            min={0}
            max={5}
            value={postsToday}
            onChange={(e) => setPostsToday(Number(e.target.value))}
          />
        </label>
        <p className="text-xs font-medium text-foreground">{cadenceMessage}</p>
      </div>

      {/* R25: Integer-Cent 70/20/10 Revenue Split */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary-text">
            {pickLocale(locale, 'Chia Hoa Hồng 70/20/10 (0 Sai Số)', '70/20/10 Integer-Cent Split')}
          </span>
          <input
            type="number"
            min={0}
            max={1000000000}
            step={10}
            aria-label={pickLocale(locale, 'Tổng doanh thu USD để chia hoa hồng', 'Gross USD revenue to split')}
            value={grossUsd}
            onChange={(e) => setGrossUsd(Number(e.target.value) || 0)}
            className="w-24 rounded-lg border border-border bg-background px-2 py-1 text-right text-xs font-mono"
          />
        </div>
        <ul className="space-y-1 text-xs">
          {split.allocations.map((a) => (
            <li key={a.participantId} className="flex justify-between">
              <span className="text-muted-foreground">{a.participantId}</span>
              <span className="md3-tabular-nums font-mono font-semibold text-foreground">{a.formattedUsd}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
