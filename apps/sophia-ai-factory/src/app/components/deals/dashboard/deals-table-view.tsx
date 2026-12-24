'use client';

/**
 * Deals Admin Dashboard Table View Component
 *
 * Layer: forest/deals
 *
 * @module app/components/deals/dashboard/deals-table-view
 */

import React from 'react';
import { useLocale } from 'next-intl';
import { Building2, Sparkles, FileText, Cpu } from 'lucide-react';
import type { EnterpriseDeal } from '@/seed/types/enterprise-deal';

export interface DealsTableViewProps {
  deals: EnterpriseDeal[];
  isVi?: boolean;
  onSelectDeal: (deal: EnterpriseDeal) => void;
  onOpenMeetingPrep: (deal: EnterpriseDeal) => void;
  onOpenProposal: (deal: EnterpriseDeal) => void;
  onOpenSandbox: (deal: EnterpriseDeal) => void;
}

export function DealsTableView({
  deals,
  isVi,
  onSelectDeal,
  onOpenMeetingPrep,
  onOpenProposal,
  onOpenSandbox,
}: DealsTableViewProps) {
  const activeLocale = useLocale();
  const effectiveIsVi = isVi ?? activeLocale === 'vi';
  const numberLocale = effectiveIsVi ? 'vi-VN' : 'en-US';

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container-lowest overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-container-low border-b border-outline-variant/25 text-on-surface-variant uppercase text-[10px] tracking-wider">
            <tr>
              <th className="px-4 py-3">{effectiveIsVi ? 'Công ty & Tên miền' : 'Company & Domain'}</th>
              <th className="px-4 py-3">{effectiveIsVi ? 'Người liên hệ' : 'Lead Contact'}</th>
              <th className="px-4 py-3">{effectiveIsVi ? 'Điểm BANT' : 'BANT Score'}</th>
              <th className="px-4 py-3">{effectiveIsVi ? 'Phân nhóm' : 'Tier'}</th>
              <th className="px-4 py-3">{effectiveIsVi ? 'Giai đoạn' : 'Stage'}</th>
              <th className="px-4 py-3">{effectiveIsVi ? 'Giá trị ước tính' : 'Est. Value'}</th>
              <th className="px-4 py-3 text-right">{effectiveIsVi ? 'Thao tác' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/20">
            {deals.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-on-surface-variant">
                  {effectiveIsVi
                    ? 'Không tìm thấy thương vụ doanh nghiệp phù hợp.'
                    : 'No matching enterprise deals found.'}
                </td>
              </tr>
            ) : (
              deals.map((deal) => (
                <tr
                  key={deal.id}
                  onClick={() => onSelectDeal(deal)}
                  className="hover:bg-surface-container-low cursor-pointer transition"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-on-surface flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                      {deal.companyName}
                    </div>
                    <div className="text-[11px] text-on-surface-variant font-mono">
                      {deal.companyDomain}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-on-surface">{deal.leadName}</div>
                    <div className="text-[11px] text-on-surface-variant">{deal.leadEmail}</div>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-on-surface tabular-nums">
                    {deal.bantScore}/100
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        deal.pipelineTier === 'hot'
                          ? 'bg-error-container text-on-error-container'
                          : deal.pipelineTier === 'warm'
                          ? 'bg-tertiary-container text-on-tertiary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {deal.pipelineTier}
                    </span>
                  </td>
                  <td className="px-4 py-3 capitalize text-on-surface">
                    {deal.dealStage.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 font-semibold text-secondary tabular-nums">
                    ${((deal.dealValueEstimateCents || 0) / 100).toLocaleString(numberLocale)}
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title={effectiveIsVi ? 'Hồ sơ AI' : 'AI Dossier'}
                        aria-label={effectiveIsVi ? 'Hồ sơ AI' : 'AI Dossier'}
                        onClick={() => onOpenMeetingPrep(deal)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition"
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title={effectiveIsVi ? 'Tạo đề xuất' : 'Generate Proposal'}
                        aria-label={effectiveIsVi ? 'Tạo đề xuất' : 'Generate Proposal'}
                        onClick={() => onOpenProposal(deal)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition"
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title={effectiveIsVi ? 'Môi trường Demo' : 'Demo Sandbox'}
                        aria-label={effectiveIsVi ? 'Môi trường Demo' : 'Demo Sandbox'}
                        onClick={() => onOpenSandbox(deal)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition"
                      >
                        <Cpu className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
