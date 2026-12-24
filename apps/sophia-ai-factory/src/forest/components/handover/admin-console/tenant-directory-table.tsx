/**
 * Admin Console Submodule: Tenant Directory Table.
 * Layer: forest/components (UI presentation; imports from @/seed and @/tree)
 *
 * @module forest/components/handover/admin-console/tenant-directory-table
 */

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { Card } from '@/seed/components/ui/card';
import { cn } from '@/seed/utils/cn';
import type { CustomerHandoverRecord } from '@/seed/handover/handover-types';
import type { StatusFilterType } from './types';
import { TenantDirectoryRow } from './tenant-directory-row';

interface TenantDirectoryTableProps {
  handovers: CustomerHandoverRecord[];
  filteredHandovers: CustomerHandoverRecord[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: StatusFilterType;
  setStatusFilter: (filter: StatusFilterType) => void;
  onSelectRecord: (record: CustomerHandoverRecord) => void;
}

export function TenantDirectoryTable({
  handovers,
  filteredHandovers,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onSelectRecord,
}: TenantDirectoryTableProps) {
  const t = useTranslations('admin.handover');
  const locale = useLocale();
  const isVi = locale !== 'en';
  const numberLocale = isVi ? 'vi-VN' : 'en-US';

  const pendingCount = handovers.filter((h) => h.acceptance_status === 'pending').length;
  const acceptedCount = handovers.filter((h) => h.acceptance_status === 'accepted').length;

  return (
    <Card className="p-6 rounded-2xl border-outline-variant/25 shadow-none bg-surface-container-low">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-bold text-on-surface">{t('table.title')}</h2>
          <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
            {isVi
              ? `Đang hiển thị ${filteredHandovers.length.toLocaleString(numberLocale)} / ${handovers.length.toLocaleString(numberLocale)} hồ sơ`
              : `Showing ${filteredHandovers.length.toLocaleString(numberLocale)} of ${handovers.length.toLocaleString(numberLocale)} records`}
          </p>
        </div>

        {/* Search & Filter Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('table.searchPlaceholder')}
              aria-label={t('table.searchPlaceholder')}
              className="min-h-[44px] pl-9 pr-3 py-2 rounded-xl text-xs bg-surface-container text-on-surface placeholder:text-on-surface-variant border border-outline-variant/30 focus:ring-2 focus:ring-primary outline-none w-full sm:w-60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/25 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={cn(
                'min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-lg font-medium transition-colors tabular-nums',
                statusFilter === 'all'
                  ? 'bg-primary-container text-on-primary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high',
              )}
            >
              {t('table.filterAll', { count: handovers.length.toLocaleString(numberLocale) })}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('pending')}
              className={cn(
                'min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-lg font-medium transition-colors tabular-nums',
                statusFilter === 'pending'
                  ? 'bg-primary-container text-on-primary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high',
              )}
            >
              {t('table.filterPending', { count: pendingCount.toLocaleString(numberLocale) })}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('accepted')}
              className={cn(
                'min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-lg font-medium transition-colors tabular-nums',
                statusFilter === 'accepted'
                  ? 'bg-primary-container text-on-primary-container font-semibold'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high',
              )}
            >
              {t('table.filterAccepted', { count: acceptedCount.toLocaleString(numberLocale) })}
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/25 bg-surface-container">
            <tr>
              <th className="py-3 px-3">{t('table.agency')}</th>
              <th className="py-3 px-3">{t('table.tier')}</th>
              <th className="py-3 px-3">{t('table.status')}</th>
              <th className="py-3 px-3">{t('table.acceptance')}</th>
              <th className="py-3 px-3">{t('table.signer')}</th>
              <th className="py-3 px-3">{t('table.certHash')}</th>
              <th className="py-3 px-3 text-right">{t('table.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {filteredHandovers.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-on-surface-variant">
                  {t('table.noHandovers')}
                </td>
              </tr>
            ) : (
              filteredHandovers.map((record) => (
                <TenantDirectoryRow
                  key={record.id}
                  record={record}
                  onSelectRecord={onSelectRecord}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
