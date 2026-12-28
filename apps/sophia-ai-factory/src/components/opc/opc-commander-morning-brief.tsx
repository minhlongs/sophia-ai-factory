/**
 * OPC Commander Morning Brief — mounted above `/dashboard` (`U06`).
 *
 * Surfaces the 5-Stage Autopilot Rail, the single #1 Next High-EV Priority Action,
 * and 4 real D1 OPC telemetry pills (`NO_FAKE_REVENUE = TRUE`).
 *
 * @module components/opc/opc-commander-morning-brief
 */

import React from 'react';
import Link from 'next/link';
import {
  resolveOpcNextPriorityAction,
  type OpcWorkspaceSummary,
} from '@/forest/b2b-vault/opc-workspace-summary';
import { OpcFiveStageAutopilotRail } from './opc-five-stage-autopilot-rail';

export interface OpcCommanderMorningBriefProps {
  readonly locale: 'vi' | 'en';
  readonly byokReady: boolean;
  readonly activeCampaignsCount: number;
  readonly totalVideosGenerated: number;
  readonly vaultSummary: OpcWorkspaceSummary;
}

interface SnapshotPill {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly helper: string;
}

export function OpcCommanderMorningBrief({
  locale,
  byokReady,
  activeCampaignsCount,
  totalVideosGenerated,
  vaultSummary,
}: OpcCommanderMorningBriefProps) {
  const isVi = locale === 'vi';
  const topDemandSlug = vaultSummary.topDemandSignals[0]?.slug ?? null;
  const nextAction = resolveOpcNextPriorityAction({
    byokReady,
    pendingApprovalsCount: vaultSummary.pendingApprovalsCount,
    activeCampaignsCount,
    totalVideosGenerated,
    whaleLeadsCount: vaultSummary.whaleLeadsCount,
    topDemandSlug,
    locale,
  });

  const pills: readonly SnapshotPill[] = [
    {
      id: 'videos-campaigns',
      label: isVi ? 'Video 4K / Chiến dịch' : '4K Videos / Campaigns',
      value: `${totalVideosGenerated} / ${activeCampaignsCount}`,
      helper: isVi ? 'Hàng chờ sản xuất BYOK' : 'Active BYOK production',
    },
    {
      id: 'pending-approvals',
      label: isVi ? 'Chờ duyệt Exit-7' : 'Pending Approvals',
      value: String(vaultSummary.pendingApprovalsCount),
      helper: isVi
        ? `${vaultSummary.publishedPostsCount} bài đã xuất bản`
        : `${vaultSummary.publishedPostsCount} posts published`,
    },
    {
      id: 'vault-leads',
      label: isVi ? 'Kho Tệp B2B (Whale / Pro)' : 'Owned B2B Vault Leads',
      value: `${vaultSummary.verifiedLeadsCount} (${vaultSummary.whaleLeadsCount}W / ${vaultSummary.proLeadsCount}P)`,
      helper: isVi
        ? `${vaultSummary.totalLeads} tổng tệp đã xác thực`
        : `${vaultSummary.totalLeads} total captured leads`,
    },
    {
      id: 'tco-watchdogs',
      label: isVi ? 'Kịch bản TCO & Watchdog' : 'TCO Scenarios & Watchdogs',
      value: `${vaultSummary.totalSavedScenarios} · ${vaultSummary.activeWatchdogLeadsCount}`,
      helper: isVi
        ? `${vaultSummary.usdInvoiceRequestsCount} yêu cầu hóa đơn USD`
        : `${vaultSummary.usdInvoiceRequestsCount} USD invoice requests`,
    },
  ];

  return (
    <section
      aria-label={isVi ? 'Giao Ban Sáng Chỉ Huy OPC' : 'OPC Commander Morning Brief'}
      data-testid="opc-commander-morning-brief"
      className="mx-auto max-w-7xl space-y-4 px-4 pt-4 sm:px-6"
    >
      <OpcFiveStageAutopilotRail locale={locale} activeStage={nextAction.stage} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          data-testid="opc-next-priority-card"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/30 bg-card p-5 shadow-sm lg:col-span-5"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary">
                {nextAction.badge}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                {nextAction.cliCommand}
              </span>
            </div>
            <h2 className="text-base font-bold leading-snug text-foreground">
              {nextAction.title}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {nextAction.reason}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/${locale}${nextAction.ctaHref}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              {nextAction.ctaLabel}
            </Link>
            <span className="text-[11px] text-muted-foreground">
              {isVi ? 'Dữ liệu thực D1 · 0 số liệu ảo' : 'Live D1 Truth · Zero Fake Metrics'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:col-span-7">
          {pills.map((pill) => (
            <div
              key={pill.id}
              data-testid={`opc-snapshot-pill-${pill.id}`}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm"
            >
              <p className="text-xs font-medium text-muted-foreground">{pill.label}</p>
              <p className="mt-1.5 text-xl font-bold tabular-nums lining-nums text-foreground">
                {pill.value}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">{pill.helper}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
