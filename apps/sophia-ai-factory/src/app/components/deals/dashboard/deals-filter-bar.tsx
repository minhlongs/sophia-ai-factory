'use client';

/**
 * Deals Admin Dashboard Filter & View Controls Bar
 *
 * Layer: forest/deals
 *
 * @module app/components/deals/dashboard/deals-filter-bar
 */

import React from 'react';
import { useLocale } from 'next-intl';
import { Search, LayoutGrid, Table as TableIcon } from 'lucide-react';

export interface DealsFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  stageFilter: string;
  onStageFilterChange: (val: string) => void;
  tierFilter: string;
  onTierFilterChange: (val: string) => void;
  viewMode: 'kanban' | 'table';
  onViewModeChange: (val: 'kanban' | 'table') => void;
  isVi?: boolean;
}

const FILTER_LABELS = {
  vi: {
    searchLabel: 'Tìm kiếm thương vụ',
    searchPlaceholder: 'Tìm kiếm theo tên công ty, domain, liên hệ...',
    stageLabel: 'Lọc theo giai đoạn',
    tierLabel: 'Lọc theo mức BANT',
    viewModeLabel: 'Chế độ hiển thị',
    stages: [
      { value: 'all', label: 'Tất cả giai đoạn' },
      { value: 'new_lead', label: 'Khách hàng mới' },
      { value: 'qualified', label: 'Đã thẩm định' },
      { value: 'demo_prepared', label: 'Đã chuẩn bị Demo' },
      { value: 'demo_active', label: 'Đang dùng thử Demo' },
      { value: 'proposal_sent', label: 'Đã gửi đề xuất' },
      { value: 'negotiating', label: 'Đang đàm phán' },
      { value: 'closed_won', label: 'Đã chốt thành công' },
      { value: 'closed_lost', label: 'Đã mất cơ hội' },
    ],
    tiers: [
      { value: 'all', label: 'Tất cả mức BANT' },
      { value: 'hot', label: 'Deal nóng (≥75)' },
      { value: 'warm', label: 'Deal ấm (50–74)' },
      { value: 'cold', label: 'Deal lạnh (<50)' },
    ],
    kanban: 'Bảng Kanban',
    table: 'Dạng bảng',
  },
  en: {
    searchLabel: 'Search deals',
    searchPlaceholder: 'Search company, domain, contact...',
    stageLabel: 'Filter by stage',
    tierLabel: 'Filter by BANT tier',
    viewModeLabel: 'View mode',
    stages: [
      { value: 'all', label: 'All Stages' },
      { value: 'new_lead', label: 'New Lead' },
      { value: 'qualified', label: 'Qualified' },
      { value: 'demo_prepared', label: 'Demo Prepared' },
      { value: 'demo_active', label: 'Demo Active' },
      { value: 'proposal_sent', label: 'Proposal Sent' },
      { value: 'negotiating', label: 'Negotiating' },
      { value: 'closed_won', label: 'Closed Won' },
      { value: 'closed_lost', label: 'Closed Lost' },
    ],
    tiers: [
      { value: 'all', label: 'All BANT Tiers' },
      { value: 'hot', label: 'Hot Deals (≥75)' },
      { value: 'warm', label: 'Warm Deals (50–74)' },
      { value: 'cold', label: 'Cold Deals (<50)' },
    ],
    kanban: 'Kanban',
    table: 'Table',
  },
} as const;

export function DealsFilterBar({
  search,
  onSearchChange,
  stageFilter,
  onStageFilterChange,
  tierFilter,
  onTierFilterChange,
  viewMode,
  onViewModeChange,
  isVi,
}: DealsFilterBarProps) {
  const activeLocale = useLocale();
  const copy = (isVi ?? activeLocale === 'vi') ? FILTER_LABELS.vi : FILTER_LABELS.en;

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-3 rounded-2xl bg-surface-container-low border border-outline-variant/25 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label={copy.searchLabel}
            placeholder={copy.searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-surface-container border border-outline-variant/25 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={copy.stageLabel}
            value={stageFilter}
            onChange={(e) => onStageFilterChange(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/25 text-on-surface focus:outline-none focus:border-primary"
          >
            {copy.stages.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label={copy.tierLabel}
            value={tierFilter}
            onChange={(e) => onTierFilterChange(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/25 text-on-surface focus:outline-none focus:border-primary"
          >
            {copy.tiers.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label={copy.viewModeLabel}
          className="inline-flex rounded-xl border border-outline-variant/25 bg-surface-container p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'kanban'}
            onClick={() => onViewModeChange('kanban')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium transition ${
              viewMode === 'kanban'
                ? 'bg-primary-container text-on-primary-container shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            {copy.kanban}
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => onViewModeChange('table')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium transition ${
              viewMode === 'table'
                ? 'bg-primary-container text-on-primary-container shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" aria-hidden="true" />
            {copy.table}
          </button>
        </div>
      </div>
    </div>
  );
}
