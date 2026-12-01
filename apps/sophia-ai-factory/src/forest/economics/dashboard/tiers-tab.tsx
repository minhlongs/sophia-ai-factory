/**
 * Unit Economics Dashboard Submodule: Tiers Tab.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/tiers-tab
 */

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { TierMarginItem } from '@/seed/types/unit-economics-types';
import {
  formatDashboardCurrencyUsd,
  formatDashboardInteger,
  formatDashboardPercent,
} from './formatters';

interface TiersTabProps {
  tierEconomics: TierMarginItem[];
  locale: 'vi' | 'en';
}

const TIER_LABELS: Record<'vi' | 'en', Record<TierMarginItem['tier'], string>> = {
  vi: {
    BASIC: 'Cơ Bản',
    PREMIUM: 'Cao Cấp',
    ENTERPRISE: 'Doanh Nghiệp',
    MASTER: 'Chủ Sở Hữu',
  },
  en: {
    BASIC: 'Basic',
    PREMIUM: 'Premium',
    ENTERPRISE: 'Enterprise',
    MASTER: 'Master',
  },
};

const STATUS_LABELS: Record<'vi' | 'en', Record<TierMarginItem['status'], string>> = {
  vi: {
    OPTIMAL: 'Tối Ưu',
    HEALTHY: 'Ổn Định',
    COMPRESSED: 'Cần Tối Ưu',
  },
  en: {
    OPTIMAL: 'Optimal',
    HEALTHY: 'Healthy',
    COMPRESSED: 'Compressed',
  },
};

const STATUS_CLASSES: Record<TierMarginItem['status'], string> = {
  OPTIMAL: 'text-secondary',
  HEALTHY: 'text-secondary',
  COMPRESSED: 'text-error',
};

export function TiersTab({ tierEconomics, locale }: TiersTabProps) {
  const isVi = locale === 'vi';

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6 space-y-5">
      <div>
        <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" aria-hidden="true" />
          {isVi ? 'Bảng Hiệu Quả Kinh Tế Theo Gói Dịch Vụ' : 'Subscription Tier Unit Economics'}
        </h3>
        <p className="font-body text-xs text-on-surface-variant mt-1">
          {isVi
            ? 'Đánh giá biên lợi nhuận thực tế theo hạn ngạch và giá vốn hạ tầng trên từng gói'
            : 'Evaluate gross margins across subscription tiers based on quota consumption'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {tierEconomics.map((t) => (
          <div
            key={t.tier}
            className="bg-surface-container-lowest border border-outline-variant/20 rounded-2xl p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  {TIER_LABELS[locale][t.tier]}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container border border-primary/20">
                  {formatDashboardPercent(t.grossMarginPct, locale)}{' '}
                  {isVi ? 'Biên' : 'Margin'}
                </span>
              </div>

              <div className="mt-4">
                <div className="font-headline text-3xl font-bold text-on-surface tabular-nums lining-nums">
                  {formatDashboardCurrencyUsd(t.monthlyPriceUsd, locale, 0)}
                </div>
                <div className="font-body text-xs text-on-surface-variant">
                  {isVi ? 'mỗi tháng / khách' : 'per month'}
                </div>
              </div>

              <div className="mt-5 space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-outline-variant/20">
                  <span className="text-on-surface-variant">
                    {isVi ? 'Hạn ngạch video:' : 'Est. Video Quota:'}
                  </span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {formatDashboardInteger(t.estimatedVideoQuota, locale)}{' '}
                    {isVi ? 'video' : 'videos'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-outline-variant/20">
                  <span className="text-on-surface-variant">
                    {isVi ? 'Khách hoạt động:' : 'Active Clients:'}
                  </span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {formatDashboardInteger(t.activeSubscribers, locale)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-outline-variant/20">
                  <span className="text-on-surface-variant">
                    {isVi ? 'Doanh thu tháng:' : 'Monthly Revenue:'}
                  </span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {formatDashboardCurrencyUsd(t.monthlyRevenueUsd, locale, 0)}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-on-surface-variant">
                    {isVi ? 'Giá vốn ước tính:' : 'Est. Infra COGS:'}
                  </span>
                  <span className="font-medium text-secondary tabular-nums">
                    {formatDashboardCurrencyUsd(t.estimatedCogsUsd, locale, 2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-outline-variant/20">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface-variant">{isVi ? 'Đánh giá:' : 'Status:'}</span>
                <span className={`font-semibold ${STATUS_CLASSES[t.status]}`}>
                  {STATUS_LABELS[locale][t.status]}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
