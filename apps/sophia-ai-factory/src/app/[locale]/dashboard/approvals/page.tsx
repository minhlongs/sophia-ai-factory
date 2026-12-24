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
import {
  DashboardSubnavPills,
  PUBLISHING_SUBNAV_ITEMS,
} from '@/forest/dashboard/dashboard-subnav-pills';
import { StitchMobileCompanionBanner } from '@/components/approval-queue/stitch-mobile-companion-banner';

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

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-8 md:px-6 lg:px-8">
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