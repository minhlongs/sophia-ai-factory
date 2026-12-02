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

export default async function DashboardLayout({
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

  let userTier: Tier = 'PRO' as Tier;
  let isAdmin = false;
  let quotaTotal = 1000;
  let quotaUsed = 0;
  let quotaUsagePercent = 0;

  if (user) {
    try {
      userTier = await getUserTier(user.id);
    } catch {
      userTier = 'PRO' as Tier;
    }
    try {
      const adminCheck = await isUserAdminWithRole(user);
      isAdmin = adminCheck.isAdmin;
    } catch {
      isAdmin = false;
    }

    try {
      const monthlyAllowance = getMcuMonthlyLimit(userTier);
      const balance = await getBalance(user.id);
      quotaTotal = Number.isFinite(monthlyAllowance) && monthlyAllowance > 0 ? monthlyAllowance : 1000;
      const safeUsed = Number.isFinite(balance.credits_total_used) ? Math.max(0, balance.credits_total_used) : 0;
      quotaUsed = safeUsed;
      quotaUsagePercent =
        Number.isFinite(quotaTotal) && quotaTotal > 0
          ? Math.min(100, Math.max(0, Math.round((quotaUsed / quotaTotal) * 100)))
          : 0;
      if (!Number.isFinite(quotaUsagePercent)) {
        quotaUsagePercent = 0;
      }
    } catch {
      quotaTotal = 1000;
      quotaUsed = 0;
      quotaUsagePercent = 0;
    }
  }

  const isFreeRdMode = isOpenInternalRdMode() || process.env.PAYMENTS_ENABLED === 'false';
  const displayTier = isFreeRdMode ? 'R&D $0' : userTier;

  const dashboardUser = user
    ? {
        name: user.full_name || (isVi ? 'Nhà Sáng Lập Sophia' : 'Sophia Founder'),
        email: user.email || 'founder@sophia.ai',
        avatarUrl: user.avatar_url || null,
        tier: displayTier,
        quotaUsagePercent,
        quotaUsed,
        quotaTotal,
      }
    : {
        name: isVi ? 'Nhà Sáng Lập Sophia' : 'Sophia Founder',
        email: 'founder@sophia.ai',
        tier: isFreeRdMode ? 'R&D $0' : 'PRO',
        quotaUsagePercent: 0,
        quotaUsed: 0,
        quotaTotal: 1000,
      };

  let publishingQuiescence: { active: boolean; known: boolean } | undefined;
  try {
    const qState = await getPublishingQuiescenceState();
    if (qState.active || !qState.known) {
      publishingQuiescence = { active: qState.active, known: qState.known };
    }
  } catch {
    publishingQuiescence = undefined;
  }

  return (
    <DashboardShell
      user={dashboardUser}
      isAdmin={isAdmin}
      isVi={isVi}
      enableCmdK
      publishingQuiescence={publishingQuiescence}
      bypassChromeOnDashboardIndex
    >
      {children}
    </DashboardShell>
  );
}
