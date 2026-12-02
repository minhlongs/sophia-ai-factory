'use client';

/**
 * @file lead-stream-feed.tsx
 * @description Real-time inbound lead feed component.
 * @layer forest
 */

import React from 'react';
import { Clock } from 'lucide-react';
import type { RecentGrowthLeadItem } from '@/seed/types/solutions-types';

interface LeadStreamFeedProps {
  filteredLeads: RecentGrowthLeadItem[];
  isVi: boolean;
}

export function LeadStreamFeed({ filteredLeads, isVi }: LeadStreamFeedProps) {
  const numLocale = isVi ? 'vi-VN' : 'en-US';

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'converted':
        return 'bg-secondary/15 text-secondary border-secondary/30';
      case 'checkout_opened':
        return 'bg-tertiary/15 text-tertiary border-tertiary/30';
      case 'demo_sent':
        return 'bg-primary-container text-on-primary-container border-outline-variant/25';
      case 'qualified':
        return 'bg-surface-container-highest text-on-surface border-outline-variant/25';
      default:
        return 'bg-surface-container-high text-on-surface-variant border-outline-variant/25';
    }
  };

  return (
    <div className="lg:col-span-5 rounded-2xl border border-outline-variant/25 bg-surface-container p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-outline-variant/25">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-tertiary" aria-hidden="true" />
            <h3 className="font-bold text-on-surface text-base">
              {isVi ? 'Dòng Khách Hàng Tiềm Năng Mới' : 'Recent Inbound Leads'}
            </h3>
          </div>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary">
            {isVi ? 'Trực tiếp' : 'Live Feed'}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {filteredLeads.length === 0 ? (
            <div className="py-8 text-center text-xs text-on-surface-variant">
              {isVi ? 'Không có khách hàng nào trong bộ lọc này.' : 'No leads matching active filter.'}
            </div>
          ) : (
            filteredLeads.map((lead) => (
              <div
                key={lead.id}
                className="p-3 rounded-xl border border-outline-variant/25 bg-surface-container-low flex items-center justify-between hover:border-outline-variant/50 transition text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface font-semibold text-xs border border-outline-variant/25">
                    {lead.nameOrChat.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-medium text-on-surface truncate max-w-[140px] sm:max-w-[180px]">
                      {lead.nameOrChat}
                    </div>
                    <div className="text-[11px] text-on-surface-variant capitalize">
                      {lead.niche} • {lead.source.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold capitalize ${getStatusBadge(lead.status)}`}>
                    {lead.status.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-mono tabular-nums">
                    {isVi ? 'Điểm:' : 'Score:'} {lead.score.toLocaleString(numLocale)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="mt-5 pt-3 border-t border-outline-variant/20 text-center">
        <span className="text-[11px] text-on-surface-variant">
          {isVi ? 'Tự động đồng bộ từ Telegram Bot & D1 Database' : 'Synced live from Telegram Bot & D1'}
        </span>
      </div>
    </div>
  );
}
