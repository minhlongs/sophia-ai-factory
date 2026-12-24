'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Check } from 'lucide-react';
import { Card, Badge } from '@/components/stitch';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import type { Tier } from '@/seed/types';
import { type BillingPeriod, TIER_ORDER } from './types';

interface PlanSelectorProps {
  selectedTier: Tier;
  onSelectTier: (tier: Tier) => void;
  billingPeriod: BillingPeriod;
  onChangeBillingPeriod: (period: BillingPeriod) => void;
  isMaster: boolean;
}

const PLAN_SELECTOR_COPY = {
  vi: {
    heading: '1. Chọn gói dịch vụ',
    monthly: 'Theo tháng',
    yearly: 'Theo năm',
    lifetimeSuffix: 'trọn đời',
    yearlySuffix: '/năm',
    monthlySuffix: '/tháng',
    popular: 'Phổ biến',
    lifetime: 'Trọn đời',
    mcuUnit: 'MCU / tháng',
  },
  en: {
    heading: '1. Choose Your Plan',
    monthly: 'Monthly',
    yearly: 'Yearly',
    lifetimeSuffix: 'lifetime',
    yearlySuffix: '/yr',
    monthlySuffix: '/mo',
    popular: 'Popular',
    lifetime: 'Lifetime',
    mcuUnit: 'MCU / mo',
  },
} as const;

function getTierDisplayPrice(
  tierKey: Tier,
  billingPeriod: BillingPeriod,
  copy: (typeof PLAN_SELECTOR_COPY)['vi'] | (typeof PLAN_SELECTOR_COPY)['en'],
) {
  const cfg = UNIFIED_TIERS[tierKey];
  if (tierKey === 'MASTER') {
    return { price: cfg.price, periodSuffix: copy.lifetimeSuffix };
  }
  return billingPeriod === 'yearly'
    ? { price: cfg.yearlyPrice, periodSuffix: copy.yearlySuffix }
    : { price: cfg.price, periodSuffix: copy.monthlySuffix };
}

export function PlanSelector({
  selectedTier,
  onSelectTier,
  billingPeriod,
  onChangeBillingPeriod,
  isMaster,
}: PlanSelectorProps) {
  const localeKey = useLocale() === 'vi' ? 'vi' : 'en';
  const copy = PLAN_SELECTOR_COPY[localeKey];
  const intlLocale = localeKey === 'vi' ? 'vi-VN' : 'en-US';
  const usdFormatter = new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  const numberFormatter = new Intl.NumberFormat(intlLocale);

  return (
    <Card padding="lg">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-on-surface">{copy.heading}</h2>
        {!isMaster && (
          <div className="flex items-center p-1 rounded-xl bg-muted text-xs font-medium">
            <button
              type="button"
              aria-pressed={billingPeriod === 'monthly'}
              onClick={() => onChangeBillingPeriod('monthly')}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                billingPeriod === 'monthly'
                  ? 'bg-background text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {copy.monthly}
            </button>
            <button
              type="button"
              aria-pressed={billingPeriod === 'yearly'}
              onClick={() => onChangeBillingPeriod('yearly')}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg transition-all flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                billingPeriod === 'yearly'
                  ? 'bg-background text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{copy.yearly}</span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                -17%
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {TIER_ORDER.map((tierKey) => {
          const cfg = UNIFIED_TIERS[tierKey];
          const isSelected = selectedTier === tierKey;
          const { price, periodSuffix } = getTierDisplayPrice(tierKey, billingPeriod, copy);

          return (
            <button
              key={tierKey}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectTier(tierKey)}
              className={`
                w-full min-h-[44px] p-4 rounded-xl cursor-pointer border-2 transition-all flex flex-col justify-between text-left
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                ${
                  isSelected
                    ? 'border-primary bg-primary/10 shadow-sm'
                    : 'border-border bg-card/50 hover:bg-muted/50'
                }
              `}
            >
              <div className="w-full">
                <div className="flex items-center justify-between mb-1 gap-2">
                  <span className="font-bold text-on-surface text-sm">{cfg.name}</span>
                  {tierKey === 'PREMIUM' && (
                    <Badge
                      variant="soft"
                      color="primary"
                      className="text-[10px] bg-primary-container text-on-primary-container border-0"
                    >
                      {copy.popular}
                    </Badge>
                  )}
                  {tierKey === 'MASTER' && (
                    <Badge
                      variant="soft"
                      color="warning"
                      className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 border-0"
                    >
                      {copy.lifetime}
                    </Badge>
                  )}
                </div>
                <p className="text-2xl font-black text-on-surface tabular-nums">
                  {usdFormatter.format(price)}
                  <span className="text-xs font-normal text-on-surface-variant ml-1">
                    {periodSuffix}
                  </span>
                </p>
              </div>

              <div className="w-full mt-3 pt-3 border-t border-border/50 text-xs text-on-surface-variant flex items-center justify-between">
                <span className="tabular-nums">
                  {numberFormatter.format(cfg.mcuMonthly)} {copy.mcuUnit}
                </span>
                {isSelected && <Check className="w-4 h-4 text-primary" aria-hidden="true" />}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
