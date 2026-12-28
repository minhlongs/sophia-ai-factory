'use client';

import React, { useState } from 'react';

export interface TierTrapRoiCalculatorProps {
  locale: 'vi' | 'en';
  incumbentSeatUsd?: number;
  partnerSeatUsd?: number;
  defaultSeats?: number;
  minSeats?: number;
  maxSeats?: number;
}

const DEFAULT_INCUMBENT_SEAT_USD = 49;
const DEFAULT_PARTNER_SEAT_USD = 19;

export function TierTrapRoiCalculator({
  locale,
  incumbentSeatUsd = DEFAULT_INCUMBENT_SEAT_USD,
  partnerSeatUsd = DEFAULT_PARTNER_SEAT_USD,
  defaultSeats = 5,
  minSeats = 1,
  maxSeats = 50,
}: TierTrapRoiCalculatorProps) {
  const safeMin = Math.max(1, Math.floor(minSeats));
  const safeMax = Math.max(safeMin + 1, Math.floor(maxSeats));
  const initialSeats = Math.min(safeMax, Math.max(safeMin, Math.floor(defaultSeats)));
  const [seats, setSeats] = useState<number>(initialSeats);

  const isVi = locale === 'vi';
  const incumbentMonthly = seats * incumbentSeatUsd;
  const partnerMonthly = seats * partnerSeatUsd;
  const monthlySavings = Math.max(0, incumbentMonthly - partnerMonthly);
  const annualSavings = monthlySavings * 12;

  const formatUsd = (amount: number) =>
    `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

  return (
    <section
      aria-label={isVi ? 'Công cụ ước tính tiết kiệm gói SaaS' : 'Interactive SaaS Savings Estimator'}
      className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {isVi ? 'Ước Tính Tiết Kiệm Tương Tác' : 'Interactive Savings Estimator'}
          </p>
          <h2 className="text-sm font-bold leading-relaxed text-foreground">
            {isVi
              ? 'So sánh chi phí gói cũ vs ưu đãi đối tác'
              : 'Compare Legacy Tier Cost vs Partner Offer'}
          </h2>
        </div>
        <span className="rounded-lg border border-border bg-background/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-foreground">
          {seats} {isVi ? 'ghế' : seats === 1 ? 'seat' : 'seats'}
        </span>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="tier-trap-seats-slider"
          className="block text-xs leading-relaxed text-muted-foreground"
        >
          {isVi
            ? 'Kéo chọn quy mô đội ngũ / gói sử dụng hàng tháng:'
            : 'Adjust team seats / monthly usage volume:'}
        </label>
        <input
          id="tier-trap-seats-slider"
          type="range"
          min={safeMin}
          max={safeMax}
          step={1}
          value={seats}
          onChange={(e) => setSeats(Number(e.target.value))}
          aria-label={isVi ? 'Số lượng ghế sử dụng hàng tháng' : 'Monthly active seats'}
          className="min-h-[44px] w-full cursor-pointer accent-primary"
        />
        <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
          <span>
            {safeMin} {isVi ? 'ghế' : 'seat'}
          </span>
          <span>
            {safeMax} {isVi ? 'ghế' : 'seats'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {isVi ? 'Tiết kiệm mỗi tháng' : 'Estimated Monthly Savings'}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary">
            {formatUsd(monthlySavings)}
            <span className="text-xs font-medium text-muted-foreground">
              {isVi ? '/tháng' : '/mo'}
            </span>
          </p>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {isVi ? 'Tiết kiệm mỗi năm' : 'Estimated Annual Savings'}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {formatUsd(annualSavings)}
            <span className="text-xs font-medium text-muted-foreground">
              {isVi ? '/năm' : '/yr'}
            </span>
          </p>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {isVi
          ? `Ước tính minh họa: ${formatUsd(incumbentMonthly)}/tháng (gói cũ) so với ${formatUsd(partnerMonthly)}/tháng (gói đối tác).`
          : `Illustrative estimate: ${formatUsd(incumbentMonthly)}/mo (legacy tier) vs ${formatUsd(partnerMonthly)}/mo (partner offer).`}
      </p>
    </section>
  );
}
