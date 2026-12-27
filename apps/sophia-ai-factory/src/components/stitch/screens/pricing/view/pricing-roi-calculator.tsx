'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { CLOUD_VIDEO_QUOTA_BY_TIER } from '@/seed/config/tiers/video-quota-tiers';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import { AFFILIATE_RATE_BY_TIER } from '@/seed/config/revenue-share';
import {
  PricingRoiCalculatorHeader,
  PricingRoiSummaryCard,
} from './pricing-roi-summary-card';

export { PricingRoiCalculatorHeader, PricingRoiSummaryCard };

const GROWTH_VIDEO_LIMIT = CLOUD_VIDEO_QUOTA_BY_TIER.PREMIUM;
const VIDEO_PRESETS = [12, 18, 24, GROWTH_VIDEO_LIMIT].filter((n) => n <= GROWTH_VIDEO_LIMIT);

const STARTER_COMMISSION_PER_REFERRAL_USD =
  (UNIFIED_TIERS.BASIC.price * AFFILIATE_RATE_BY_TIER.BASIC) / 100;
const STARTER_BREAKEVEN_REFERRALS = Math.ceil(
  UNIFIED_TIERS.BASIC.price / STARTER_COMMISSION_PER_REFERRAL_USD,
);
const STARTER_BREAKEVEN_EARNINGS_USD =
  STARTER_BREAKEVEN_REFERRALS * STARTER_COMMISSION_PER_REFERRAL_USD;

const MASTER_COMMISSION_PER_REFERRAL_USD =
  (UNIFIED_TIERS.MASTER.price * AFFILIATE_RATE_BY_TIER.MASTER) / 100;
const MASTER_BREAKEVEN_REFERRALS = Math.ceil(
  UNIFIED_TIERS.MASTER.price / MASTER_COMMISSION_PER_REFERRAL_USD,
);
const MASTER_BREAKEVEN_EARNINGS_USD =
  MASTER_BREAKEVEN_REFERRALS * MASTER_COMMISSION_PER_REFERRAL_USD;

function PartnerOffsetCards({ isVi }: { readonly isVi: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
      <div className="rounded-xl border border-[#1E2235] bg-[#121722]/90 p-4 space-y-1">
        <p className="font-mono text-xs text-slate-400">
          {isVi ? 'MỐC HÒA VỐN STARTER ($199/THÁNG)' : 'STARTER LICENSE BREAK-EVEN ($199/MO)'}
        </p>
        <p className="font-headline text-lg font-bold tabular-nums text-emerald-400">
          {STARTER_BREAKEVEN_REFERRALS} {isVi ? 'khách Starter' : 'referred Starter users'} = $
          {STARTER_BREAKEVEN_EARNINGS_USD.toFixed(2)}/mo USD
        </p>
        <p className="text-xs text-slate-300">
          {isVi
            ? `${AFFILIATE_RATE_BY_TIER.BASIC}% định kỳ ($${STARTER_COMMISSION_PER_REFERRAL_USD.toFixed(2)}/tháng × ${STARTER_BREAKEVEN_REFERRALS}) phủ 100% chi phí gói Starter.`
            : `${AFFILIATE_RATE_BY_TIER.BASIC}% recurring ($${STARTER_COMMISSION_PER_REFERRAL_USD.toFixed(2)}/mo × ${STARTER_BREAKEVEN_REFERRALS}) covers 100% of your $199/mo Starter license.`}
        </p>
      </div>

      <div className="rounded-xl border border-[#1E2235] bg-[#121722]/90 p-4 space-y-1">
        <p className="font-mono text-xs text-slate-400">
          {isVi ? 'MỐC HÒA VỐN VIP MASTER (TRỌN ĐỜI)' : 'VIP MASTER HANDOVER BREAK-EVEN'}
        </p>
        <p className="font-headline text-lg font-bold tabular-nums text-amber-300">
          {MASTER_BREAKEVEN_REFERRALS} {isVi ? 'bàn giao MASTER' : 'referred MASTER handovers'} = $
          {MASTER_BREAKEVEN_EARNINGS_USD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
        </p>
        <p className="text-xs text-slate-300">
          {isVi
            ? `${AFFILIATE_RATE_BY_TIER.MASTER}% một lần ($${MASTER_COMMISSION_PER_REFERRAL_USD.toFixed(2)} USD × ${MASTER_BREAKEVEN_REFERRALS}) hoàn 100% phí bản quyền VIP MASTER.`
            : `${AFFILIATE_RATE_BY_TIER.MASTER}% one-time ($${MASTER_COMMISSION_PER_REFERRAL_USD.toFixed(2)} USD × ${MASTER_BREAKEVEN_REFERRALS}) covers 100% of VIP MASTER.`}
        </p>
      </div>
    </div>
  );
}

function PartnerOffsetPanel({
  isVi,
  showPartnerOffset,
  onToggle,
}: {
  readonly isVi: boolean;
  readonly showPartnerOffset: boolean;
  readonly onToggle: () => void;
}) {
  const toggleLabel = showPartnerOffset
    ? isVi
      ? 'Ẩn Bảng Hòa Vốn Đối Tác'
      : 'Hide Partner Break-Even'
    : isVi
      ? 'Hiện Bảng Hòa Vốn Đối Tác'
      : 'Show Partner Break-Even';

  return (
    <div
      data-testid="pricing-partner-offset-panel"
      className="mt-6 rounded-xl border border-indigo-400/30 bg-[#0B0E14]/90 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-indigo-300">
            {isVi ? 'BÙ ĐẮP CHI PHÍ BẰNG CHƯƠNG TRÌNH ĐỐI TÁC PURE USD' : 'SELF-SELLING PURE-USD PARTNER OFFSET MATH'}
          </p>
          <p className="text-xs text-slate-300 mt-1">
            {isVi
              ? 'So sánh bộ 4K Shared-Spine (~$2.17 BYOK vs $12.40 rời / $400+ agency) và mốc hòa vốn bản quyền từ hoa hồng giới thiệu chuẩn D1:'
              : 'Pair ~$2.17 4K Shared-Spine BYOK packs (vs $12.40 naive / $400+ agency) with deterministic D1 Partner Program break-even math:'}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={showPartnerOffset}
          onClick={onToggle}
          className="inline-flex min-h-[44px] items-center justify-center rounded-pill border border-indigo-400/40 bg-indigo-500/15 px-4 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors"
        >
          {toggleLabel}
        </button>
      </div>

      {showPartnerOffset ? <PartnerOffsetCards isVi={isVi} /> : null}
    </div>
  );
}

export function PricingRoiCalculator() {
  const locale = useLocale();
  const isVi = locale === 'vi';
  const [videosPerMonth, setVideosPerMonth] = useState<number>(GROWTH_VIDEO_LIMIT);
  const [showPartnerOffset, setShowPartnerOffset] = useState<boolean>(true);

  const traditionalAgencyCost = videosPerMonth * 150;
  // Video rendering requires Growth (PREMIUM) or higher — never Starter (BASIC).
  const growthMonthlyCost = UNIFIED_TIERS.PREMIUM.price;
  const netMonthlySavings = Math.max(0, traditionalAgencyCost - growthMonthlyCost);
  const savingsPct = Math.min(98, Math.round((netMonthlySavings / Math.max(1, traditionalAgencyCost)) * 100));

  return (
    <section
      role="region"
      aria-labelledby="stitch-roi-calculator-heading"
      data-testid="stitch-pricing-roi-calculator"
      className="mb-24 overflow-x-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#121722] via-[#11131F] to-[#0B0E14] p-5 text-[#F8FAFC] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] sm:p-6 md:p-8"
    >
      <PricingRoiCalculatorHeader isVi={isVi} />
      <p className="mt-2 text-sm text-slate-300">{isVi ? 'Ước tính minh họa cho Growth, không phải cam kết ROI hoặc phạm vi Pilot. Pilot có 0 lượt dựng video Cloud; phí BYOK tính riêng.' : 'Illustrative Growth estimate, not an ROI guarantee or Pilot entitlement. Pilot includes 0 Cloud video renders; BYOK costs are separate.'}</p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 rounded-xl border border-[#1E2235] bg-[#121722]/90 p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="stitch-video-volume-slider"
              className="font-sans text-sm font-medium text-[#E3E1EB]"
            >
              {isVi
                ? 'Số lượng video 9:16 & 16:9 dựng mỗi tháng:'
                : 'Monthly 9:16 & 16:9 Video Renders:'}
            </label>
            <span className="font-mono text-xl font-bold text-amber-400">
              {videosPerMonth} {isVi ? 'video/tháng' : 'videos/mo'}
            </span>
          </div>

          <div
            role="group"
            aria-label={isVi ? 'Mức sản lượng video cài sẵn' : 'Preset monthly video volumes'}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {VIDEO_PRESETS.map((preset) => {
              const isSelected = videosPerMonth === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setVideosPerMonth(preset)}
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 motion-reduce:transition-none ${
                    isSelected
                      ? 'border-amber-400 bg-amber-400/20 text-amber-300 shadow-[inset_0_1px_0_0_rgba(245,158,11,0.25)]'
                      : 'border-[#1E2235] bg-[#0B0E14] text-[#94A3B8] hover:border-amber-400/40 hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset} {isVi ? 'video' : 'vids'}
                </button>
              );
            })}
          </div>

          <input
            id="stitch-video-volume-slider"
            type="range"
            min={10}
            max={GROWTH_VIDEO_LIMIT}
            step={1}
            value={videosPerMonth}
            onChange={(e) => setVideosPerMonth(Number(e.target.value))}
            className="mt-4 min-h-[44px] w-full cursor-pointer appearance-none rounded-lg bg-transparent accent-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          />

          <div className="mt-3 overflow-hidden rounded-xl border border-[#1E2235] bg-[#0B0E14] p-3">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
              <span>{isVi ? 'Tỷ lệ tiết kiệm chi phí ước tính' : 'Estimated cost reduction ratio'}</span>
              <span className="font-semibold text-emerald-400">-{savingsPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1E2235]">
              <div
                style={{ width: `${savingsPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300 motion-reduce:transition-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-2 font-mono text-xs text-[#94A3B8]">
            <span>
              {isVi ? 'Thuê Editor truyền thống (~$150/video):' : 'Traditional Editor (~$150/video):'}{' '}
              <strong className="text-[#F8FAFC]">${traditionalAgencyCost.toLocaleString()}</strong>
            </span>
            <span>
              {isVi ? 'Gói Growth Sophia (có dựng video):' : 'Sophia Growth tier (video-enabled):'}{' '}
              <strong className="text-emerald-400">${growthMonthlyCost}/mo</strong>
            </span>
          </div>
        </div>

        <PricingRoiSummaryCard isVi={isVi} netMonthlySavings={netMonthlySavings} growthMonthlyCost={growthMonthlyCost} />
      </div>

      <PartnerOffsetPanel
        isVi={isVi}
        showPartnerOffset={showPartnerOffset}
        onToggle={() => setShowPartnerOffset((prev) => !prev)}
      />
    </section>
  );
}
