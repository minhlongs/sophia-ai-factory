export const dynamic = 'force-dynamic';

import React from 'react';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getUserTier } from '@/seed/db/get-user-tier';
import { getMcuMonthlyLimit } from '@/seed/config/tiers/unified-limits';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';
import { isOpenInternalRdMode } from '@/seed/pilot/pilot-auth-guard';
import { getBalance } from '@/tree/mcu/credits-repo';
import { getPublishingQuiescenceState } from '@/tree/publishing/quiescence-store';
import { DashboardShell } from '@/forest/dashboard/dashboard-shell';
import { PilotWorkspaceShell } from '@/components/first-value/pilot-workspace-shell';
import type { Tier } from '@/seed/types';

async function loadUserQuota(userId: string, userTier: Tier) {
  try {
    const monthlyAllowance = getMcuMonthlyLimit(userTier);
    const balance = await getBalance(userId);
    const quotaTotal = Number.isFinite(monthlyAllowance) && monthlyAllowance > 0 ? monthlyAllowance : 1000;
    const quotaUsed = Number.isFinite(balance.credits_total_used) ? Math.max(0, balance.credits_total_used) : 0;
    const rawPercent = quotaTotal > 0 ? Math.min(100, Math.max(0, Math.round((quotaUsed / quotaTotal) * 100))) : 0;
    return {
      quotaTotal,
      quotaUsed,
      quotaUsagePercent: Number.isFinite(rawPercent) ? rawPercent : 0,
    };
  } catch {
    return { quotaTotal: 1000, quotaUsed: 0, quotaUsagePercent: 0 };
  }
}

async function loadAuthenticatedShellMeta(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  let userTier: Tier = 'PRO' as Tier;
  try {
    userTier = await getUserTier(user.id);
  } catch {
    userTier = 'PRO' as Tier;
  }

  let isAdmin = false;
  try {
    const adminCheck = await isUserAdminWithRole(user);
    isAdmin = adminCheck.isAdmin;
  } catch {
    isAdmin = false;
  }

  const quota = await loadUserQuota(user.id, userTier);
  return { userTier, isAdmin, ...quota };
}

async function loadPublishingQuiescence(): Promise<{ active: boolean; known: boolean } | undefined> {
  try {
    const qState = await getPublishingQuiescenceState();
    return qState.active || !qState.known
      ? { active: qState.active, known: qState.known }
      : undefined;
  } catch {
    return undefined;
  }
}

export default async function VideoStudioLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isVi = locale === 'vi';
  const user = await getCurrentUser();

  if (isPilotInviteOnlyEnabled() && !isOpenInternalRdMode()) {
    return (
      <PilotWorkspaceShell email={user?.email ?? ''} isVi={isVi}>
        {children}
      </PilotWorkspaceShell>
    );
  }

  const meta = user
    ? await loadAuthenticatedShellMeta(user)
    : { userTier: 'PRO' as Tier, isAdmin: false, quotaTotal: 1000, quotaUsed: 0, quotaUsagePercent: 0 };

  const isFreeRdMode = isOpenInternalRdMode() || process.env.PAYMENTS_ENABLED === 'false';
  const defaultName = isVi ? 'Nhà Sáng Lập Sophia' : 'Sophia Founder';

  const dashboardUser = user
    ? {
        name: user.full_name || defaultName,
        email: user.email || 'founder@sophia.ai',
        avatarUrl: user.avatar_url || null,
        tier: isFreeRdMode ? 'R&D $0' : meta.userTier,
        quotaUsagePercent: meta.quotaUsagePercent,
        quotaUsed: meta.quotaUsed,
        quotaTotal: meta.quotaTotal,
      }
    : {
        name: defaultName,
        email: 'founder@sophia.ai',
        tier: isFreeRdMode ? 'R&D $0' : 'PRO',
        quotaUsagePercent: 0,
        quotaUsed: 0,
        quotaTotal: 1000,
      };

  const publishingQuiescence = await loadPublishingQuiescence();

  return (
    <DashboardShell
      user={dashboardUser}
      isAdmin={meta.isAdmin}
      isVi={isVi}
      enableCmdK
      publishingQuiescence={publishingQuiescence}
      bypassChromeOnDashboardIndex={false}
    >
      {children}
    </DashboardShell>
  );
}
