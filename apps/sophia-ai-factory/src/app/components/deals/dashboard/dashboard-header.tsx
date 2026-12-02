'use client';

/**
 * Deals Admin Dashboard Top Header Component
 *
 * Layer: forest/deals
 *
 * @module app/components/deals/dashboard/dashboard-header
 */

import React from 'react';
import { useLocale } from 'next-intl';
import { Briefcase, Plus } from 'lucide-react';

export interface DashboardHeaderProps {
  isVi?: boolean;
  onOpenNewDeal: () => void;
}

export function DashboardHeader({ isVi, onOpenNewDeal }: DashboardHeaderProps) {
  const activeLocale = useLocale();
  const effectiveIsVi = isVi ?? activeLocale === 'vi';

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary-container text-on-primary-container border border-outline-variant/25">
            <Briefcase className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-xl md:text-2xl font-bold tracking-tight text-on-surface">
            {effectiveIsVi
              ? 'Quản Trị Cơ Hội Bán Hàng B2B & Làm Giàu Dữ Liệu AI'
              : 'Autonomous Enterprise Sales & B2B AI Fleet'}
          </h2>
        </div>
        <p className="text-xs text-on-surface-variant mt-1">
          {effectiveIsVi
            ? 'Cỗ máy thu nạp khách hàng doanh nghiệp, chấm điểm BANT 4 yếu tố, tạo đề xuất song ngữ và kích hoạt workspace demo 1-chạm.'
            : 'Enterprise lead ingestion, deterministic BANT scoring, bilingual proposal generation, and 1-click sandboxed demo provisioning.'}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenNewDeal}
          className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-full bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {effectiveIsVi ? 'Thêm Deal Mới' : 'Ingest New Deal'}
        </button>
      </div>
    </div>
  );
}
