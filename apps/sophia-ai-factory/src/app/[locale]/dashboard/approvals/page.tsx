/**
 * Approvals page — lists pending approvals for the user's workspaces.
 */

import { Metadata } from 'next';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { getUserWorkspaceIds } from '@/seed/auth/workspace-access';
import { getTranslations } from 'next-intl/server';
import {
  ApprovalQueue,
  CampaignApprovalQueue,
  PublishLedgerApprovalQueue,
} from '@/components/approval-queue';
import Link from 'next/link';
import {
  DashboardSubnavPills,
  PUBLISHING_SUBNAV_ITEMS,
} from '@/forest/dashboard/dashboard-subnav-pills';
import { StitchMobileCompanionBanner } from '@/components/approval-queue/stitch-mobile-companion-banner';
import { OpcFiveStageAutopilotRail } from '@/components/opc/opc-five-stage-autopilot-rail';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('approvals');
  return {
    title: t('pageTitle'),
    description: t('description'),
  };
}

export default async function ApprovalsPage(props?: {
  params?: Promise<{ locale?: string }>;
}) {
  const resolvedParams = props?.params ? await props.params : undefined;
  const isVi = resolvedParams?.locale !== 'en';
  const user = await getCurrentUser();
  if (!user) {
    return <div className="p-8 text-center text-destructive">Authentication required</div>;
  }

  const d1 = await getD1();
  if (!d1) {
    return <div className="p-8 text-center text-destructive">Database not available</div>;
  }

  // Get user's primary workspace (most recently joined), falling back to solo user.id
  const workspaceIds = await getUserWorkspaceIds(user.id, d1);
  const primaryWorkspaceId = workspaceIds[0] ?? user.id;

  if (!primaryWorkspaceId) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-6 lg:px-8">
        <StitchMobileCompanionBanner />
        <div className="p-8 text-center text-muted-foreground">
          No workspace found. Please create or join a workspace first.
        </div>
      </div>
    );
  }

  const locale = isVi ? 'vi' : 'en';

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 md:px-6 lg:px-8">
      <OpcFiveStageAutopilotRail locale={locale} activeStage={3} />
      <div
        data-testid="opc-approvals-handoff-strip"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-xs shadow-sm"
      >
        <div className="space-y-1">
          <p className="font-bold text-foreground">
            {isVi
              ? 'Cầu Nối Đồng Bộ CLI ↔ Web (zai.sophia_handoff.v1)'
              : 'CLI ↔ Web Sync Handoff (zai.sophia_handoff.v1)'}
          </p>
          <p className="text-muted-foreground">
            {isVi
              ? 'Sau khi bấm duyệt Exit-7 tại đây, chuyển 1 chạm sang Tuần Tra Hậu Kỳ 6 Mốc hoặc Kho Tệp B2B Vault.'
              : 'After Exit-7 approval here, move in 1 click to Stage 4 Post-Publish Canary Patrol or Stage 5 Owned B2B Vault.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${locale}/dashboard/youtube/analytics`}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-background px-3.5 py-2 font-semibold text-foreground hover:bg-muted/50"
          >
            {isVi ? 'Chặng 4: Tuần Tra 6 Mốc' : 'Stage 4: Post-Publish Patrol'}
          </Link>
          <Link
            href={`/${locale}/dashboard/monetization`}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-3.5 py-2 font-semibold text-primary-foreground hover:opacity-90"
          >
            {isVi ? 'Chặng 5: Kho Tệp B2B & USD' : 'Stage 5: Owned B2B Vault'}
          </Link>
        </div>
      </div>
      <DashboardSubnavPills
        items={PUBLISHING_SUBNAV_ITEMS}
        activeId="approvals"
        isVi={isVi}
        ariaLabelVi="Điều hướng duyệt & xuất bản"
        ariaLabelEn="Approvals & publish queue navigation"
      />
      <StitchMobileCompanionBanner />
      <ApprovalQueue workspaceId={primaryWorkspaceId} />
      <CampaignApprovalQueue workspaceId={primaryWorkspaceId} />
      <PublishLedgerApprovalQueue workspaceId={primaryWorkspaceId} />
    </div>
  );
}