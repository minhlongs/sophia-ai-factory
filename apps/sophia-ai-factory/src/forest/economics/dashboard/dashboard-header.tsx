/**
 * Unit Economics Dashboard Submodule: Dashboard Header.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/dashboard-header
 */

import React from 'react';
import { Calculator } from 'lucide-react';
import type { DashboardTab } from './types';

interface DashboardHeaderProps {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  locale: 'vi' | 'en';
}

export function DashboardHeader({
  activeTab,
  onTabChange,
  locale,
}: DashboardHeaderProps) {
  const isVi = locale === 'vi';

  const tabs: { id: DashboardTab; labelVi: string; labelEn: string }[] = [
    { id: 'overview', labelVi: 'Tổng Quan', labelEn: 'Overview' },
    { id: 'providers', labelVi: 'Nhà Cung Cấp', labelEn: 'AI Providers' },
    { id: 'tiers', labelVi: 'Gói Dịch Vụ', labelEn: 'Tier Margins' },
    { id: 'simulator', labelVi: 'Mô Phỏng Giá Vốn', labelEn: 'Arbitrage Simulator' },
  ];

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/25 pb-5">
      <div>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary shrink-0">
            <Calculator className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-headline text-xl sm:text-2xl font-bold tracking-tight text-on-surface">
              {isVi ? 'Quản Trị Hiệu Quả Kinh Tế Đơn Vị' : 'Unit Economics & Margin Dashboard'}
            </h2>
            <p className="font-body text-sm text-on-surface-variant mt-0.5">
              {isVi
                ? 'Theo dõi biên lợi nhuận gộp thực tế, giá vốn video, tỷ lệ LTV:CAC và tối ưu hóa hạ tầng đa mô hình'
                : 'Real-time gross margin, infrastructure COGS per video, LTV:CAC and multi-model arbitrage'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label={isVi ? 'Mục phân tích kinh tế đơn vị' : 'Unit economics views'}
          className="flex flex-wrap items-center gap-1.5 bg-surface-container-low border border-outline-variant/25 rounded-2xl p-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-xl transition-colors ${
                activeTab === tab.id
                  ? 'bg-primary-container text-on-primary-container shadow-sm font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              {isVi ? tab.labelVi : tab.labelEn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
