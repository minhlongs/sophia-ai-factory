/**
 * Admin Console Submodule: Stats Overview Cards.
 * Layer: forest/components (UI presentation; imports from @/seed and @/tree)
 *
 * @module forest/components/handover/admin-console/admin-stats-overview
 */

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Card } from '@/seed/components/ui/card';
import type { CustomerHandoverRecord } from '@/seed/handover/handover-types';
import type { HandoverAdminConsoleStats } from './types';

interface AdminStatsOverviewProps {
  stats: HandoverAdminConsoleStats;
  handovers: CustomerHandoverRecord[];
}

export function AdminStatsOverview({ stats, handovers }: AdminStatsOverviewProps) {
  const t = useTranslations('admin.handover');
  const locale = useLocale();
  const isVi = locale !== 'en';
  const numberLocale = isVi ? 'vi-VN' : 'en-US';
  const atRiskCount = handovers.filter((h) => h.status === 'at_risk').length;
  const acceptanceRate = stats.total > 0 ? Math.round((stats.accepted / stats.total) * 100) : 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <Card className="p-5 rounded-2xl border-outline-variant/25 bg-surface-container-low shadow-none">
        <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
          {t('stats.total')}
        </span>
        <div className="text-2xl font-black text-on-surface tabular-nums">
          {stats.total.toLocaleString(numberLocale)}
        </div>
        <span className="text-xs text-on-surface-variant mt-1 block">
          {isVi ? 'Studio đã cấp phát' : 'Provisioned Studios'}
        </span>
      </Card>

      <Card className="p-5 rounded-2xl border-outline-variant/25 bg-surface-container-low shadow-none">
        <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
          {t('stats.accepted')}
        </span>
        <div className="text-2xl font-black text-tertiary tabular-nums">
          {stats.accepted.toLocaleString(numberLocale)}
        </div>
        <span className="text-xs text-tertiary font-medium mt-1 block tabular-nums">
          {isVi
            ? `Tỷ lệ nghiệm thu ${acceptanceRate.toLocaleString(numberLocale)}%`
            : `${acceptanceRate.toLocaleString(numberLocale)}% Acceptance Rate`}
        </span>
      </Card>

      <Card className="p-5 rounded-2xl border-outline-variant/25 bg-surface-container-low shadow-none">
        <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
          {t('stats.pending')}
        </span>
        <div className="text-2xl font-black text-secondary tabular-nums">
          {stats.pending.toLocaleString(numberLocale)}
        </div>
        <span className="text-xs text-on-surface-variant mt-1 block">
          {isVi ? 'Chờ khách hàng ký nhận' : 'Awaiting Customer Sign'}
        </span>
      </Card>

      <Card className="p-5 rounded-2xl border-outline-variant/25 bg-surface-container-low shadow-none">
        <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
          {t('stats.active')}
        </span>
        <div className="text-2xl font-black text-on-surface tabular-nums">
          {stats.active.toLocaleString(numberLocale)}
        </div>
        <span className="text-xs text-on-surface-variant mt-1 block">
          {isVi ? 'Đang vận hành thực tế' : 'Active In Production'}
        </span>
      </Card>

      <Card className="p-5 rounded-2xl border-outline-variant/25 bg-surface-container-low shadow-none col-span-2 lg:col-span-1">
        <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider block mb-1">
          {t('stats.atRisk')}
        </span>
        <div className="text-2xl font-black text-on-surface tabular-nums">
          {atRiskCount.toLocaleString(numberLocale)}
        </div>
        <span className="text-xs text-on-surface-variant mt-1 block">
          {isVi ? 'Cần quản trị viên rà soát' : 'Needs Operator Review'}
        </span>
      </Card>
    </div>
  );
}
