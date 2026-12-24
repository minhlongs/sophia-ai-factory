'use client';

/**
 * @file channel-attribution-table.tsx
 * @description Channel attribution table with metrics for visitors, leads, paid, and MRR.
 * @layer forest
 */

import React from 'react';
import { Target, Video, Send, Search, Share2, Layers } from 'lucide-react';
import type { GrowthAnalyticsSummary } from '@/seed/types/solutions-types';

interface ChannelAttributionTableProps {
  channelAttribution: GrowthAnalyticsSummary['channelAttribution'];
  isVi: boolean;
}

export function ChannelAttributionTable({
  channelAttribution,
  isVi,
}: ChannelAttributionTableProps) {
  const numLocale = isVi ? 'vi-VN' : 'en-US';
  const formatUsd = (value: number) =>
    isVi ? `${value.toLocaleString('vi-VN')} USD` : `$${value.toLocaleString('en-US')}`;

  const getIcon = (channel: string) => {
    switch (channel) {
      case 'viral_videos':
        return <Video className="w-4 h-4 text-error" aria-hidden="true" />;
      case 'telegram_bot':
        return <Send className="w-4 h-4 text-secondary" aria-hidden="true" />;
      case 'programmatic_seo':
        return <Search className="w-4 h-4 text-secondary" aria-hidden="true" />;
      case 'affiliate_partners':
        return <Share2 className="w-4 h-4 text-tertiary" aria-hidden="true" />;
      default:
        return <Layers className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />;
    }
  };

  return (
    <div className="lg:col-span-7 rounded-2xl border border-outline-variant/25 bg-surface-container p-6">
      <div className="flex items-center justify-between pb-4 border-b border-outline-variant/25">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-secondary" aria-hidden="true" />
          <h3 className="font-bold text-on-surface text-base">
            {isVi ? 'Phân Bổ Kênh Thu Hút Doanh Thu' : 'Channel Attribution Breakdown'}
          </h3>
        </div>
        <span className="text-xs text-on-surface-variant">
          {isVi ? 'Nguồn gốc lưu lượng' : 'Acquisition Source'}
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs text-on-surface">
          <thead className="bg-surface-container-high text-on-surface-variant font-semibold uppercase text-[10px] tracking-wider border-b border-outline-variant/25">
            <tr>
              <th className="py-3 px-3">{isVi ? 'Kênh tiếp cận' : 'Channel'}</th>
              <th className="py-3 px-3 text-right">{isVi ? 'Lượt xem' : 'Visitors'}</th>
              <th className="py-3 px-3 text-right">{isVi ? 'Khách tiềm năng' : 'Leads'}</th>
              <th className="py-3 px-3 text-right">{isVi ? 'Trả phí' : 'Paid'}</th>
              <th className="py-3 px-3 text-right">{isVi ? 'Tỉ lệ chuyển đổi' : 'CR %'}</th>
              <th className="py-3 px-3 text-right">{isVi ? 'Doanh thu định kỳ' : 'MRR'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {channelAttribution.map((ch) => (
              <tr key={ch.channel} className="hover:bg-surface-container-high/50 transition">
                <td className="py-3 px-3 font-medium text-on-surface flex items-center gap-2">
                  {getIcon(ch.channel)}
                  <span>{isVi ? ch.channelLabelVi : ch.channelLabelEn}</span>
                </td>
                <td className="py-3 px-3 text-right font-mono text-on-surface-variant tabular-nums">
                  {ch.visitors.toLocaleString(numLocale)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-on-surface-variant tabular-nums">
                  {ch.leads.toLocaleString(numLocale)}
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-secondary tabular-nums">
                  {ch.paid.toLocaleString(numLocale)}
                </td>
                <td className="py-3 px-3 text-right font-mono text-on-surface-variant tabular-nums">
                  {ch.conversionRatePct.toLocaleString(numLocale)}%
                </td>
                <td className="py-3 px-3 text-right font-mono font-semibold text-on-surface tabular-nums">
                  {formatUsd(ch.mrrContributionUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
