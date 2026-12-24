'use client';

import React from 'react';
import {
  Building2,
  DollarSign,
  User,
  Sparkles,
  FileText,
  Cpu,
  Flame,
  Zap,
  Snowflake,
} from 'lucide-react';
import type { EnterpriseDeal, PipelineTier } from '@/seed/types/enterprise-deal';

export interface ColumnConfig {
  tier: PipelineTier;
  title: string;
  titleVi: string;
  subtitle: string;
  subtitleVi: string;
  icon: React.ElementType;
  headerClass: string;
  badgeClass: string;
}

export const KANBAN_COLUMNS: ColumnConfig[] = [
  {
    tier: 'hot',
    title: 'Hot Deals',
    titleVi: 'Deal Nóng',
    subtitle: 'BANT Score ≥ 75 • Priority Executive Outreach',
    subtitleVi: 'Điểm BANT ≥ 75 • Ưu tiên tiếp cận cấp điều hành',
    icon: Flame,
    headerClass: 'border-rose-500/30 bg-rose-500/5 text-rose-400',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  },
  {
    tier: 'warm',
    title: 'Warm Deals',
    titleVi: 'Deal Ấm',
    subtitle: 'BANT Score 50–74 • Discovery & Nurturing',
    subtitleVi: 'Điểm BANT 50–74 • Khám phá & nuôi dưỡng',
    icon: Zap,
    headerClass: 'border-amber-500/30 bg-amber-500/5 text-amber-400',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
  {
    tier: 'cold',
    title: 'Cold Deals',
    titleVi: 'Deal Lạnh',
    subtitle: 'BANT Score < 50 • Automated Educational Drip',
    subtitleVi: 'Điểm BANT < 50 • Chăm sóc tự động theo chuỗi',
    icon: Snowflake,
    headerClass: 'border-blue-500/30 bg-blue-500/5 text-blue-400',
    badgeClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  },
];

const STAGE_LABELS_VI: Record<string, string> = {
  lead: 'Tiềm năng',
  qualified: 'Đạt chuẩn',
  demo_scheduled: 'Đã hẹn demo',
  proposal_sent: 'Đã gửi đề xuất',
  negotiation: 'Đàm phán',
  closed_won: 'Chốt thành công',
  closed_lost: 'Mất deal',
};

export function DealKanbanCard({
  deal,
  badgeClass,
  isVi = false,
  onSelectDeal,
  onOpenMeetingPrep,
  onOpenProposal,
  onOpenSandbox,
}: {
  deal: EnterpriseDeal;
  badgeClass: string;
  isVi?: boolean;
  onSelectDeal: (deal: EnterpriseDeal) => void;
  onOpenMeetingPrep: (deal: EnterpriseDeal) => void;
  onOpenProposal: (deal: EnterpriseDeal) => void;
  onOpenSandbox: (deal: EnterpriseDeal) => void;
}) {
  const stageLabel = isVi
    ? (STAGE_LABELS_VI[deal.dealStage] ?? deal.dealStage.replace('_', ' '))
    : deal.dealStage.replace('_', ' ');
  const dossierLabel = isVi ? 'Tạo hồ sơ AI' : 'Generate AI Dossier';
  const proposalLabel = isVi ? 'Tạo đề xuất' : 'Generate Proposal';
  const sandboxLabel = isVi ? 'Kích hoạt Demo Sandbox' : 'Activate Demo Sandbox';

  return (
    <div
      onClick={() => onSelectDeal(deal)}
      className="p-4 rounded-lg bg-surface-container-lowest border border-outline-variant/30 hover:border-outline-variant/60 hover:shadow-lg transition cursor-pointer group space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold text-on-surface text-sm group-hover:text-emerald-400 transition flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
            {deal.companyName}
          </h4>
          <span className="text-[11px] text-on-surface-variant font-mono">{deal.companyDomain}</span>
        </div>
        <div className="text-right">
          <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono border ${badgeClass}`}>
            {deal.bantScore} {isVi ? 'điểm' : 'pts'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-on-surface pt-1 border-t border-outline-variant/20">
        <div className="flex items-center gap-1.5 text-on-surface-variant">
          <User className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="truncate max-w-[130px]">{deal.leadName}</span>
        </div>
        <div className="flex items-center gap-1 font-semibold text-emerald-400">
          <DollarSign className="w-3.5 h-3.5" aria-hidden="true" />
          <span>${((deal.dealValueEstimateCents || 0) / 100).toLocaleString()}</span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-outline-variant/20 text-[11px]">
        <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant capitalize text-[10px]">
          {stageLabel}
        </span>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title={dossierLabel}
            aria-label={dossierLabel}
            onClick={() => onOpenMeetingPrep(deal)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded hover:bg-surface-container-high text-on-surface-variant hover:text-purple-400 transition"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title={proposalLabel}
            aria-label={proposalLabel}
            onClick={() => onOpenProposal(deal)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded hover:bg-surface-container-high text-on-surface-variant hover:text-blue-400 transition"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title={sandboxLabel}
            aria-label={sandboxLabel}
            onClick={() => onOpenSandbox(deal)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded hover:bg-surface-container-high text-on-surface-variant hover:text-amber-400 transition"
          >
            <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
