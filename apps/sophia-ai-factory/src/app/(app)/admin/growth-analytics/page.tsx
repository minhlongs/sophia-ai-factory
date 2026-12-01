export const dynamic = 'force-dynamic';

/**
 * Bare Admin Growth Analytics Route
 *
 * Route: /admin/growth-analytics
 *
 * Server component gate: resolves locale from middleware header, enforces
 * Better Auth + Admin RBAC, loads live D1 growth analytics telemetry, and
 * mounts the A14 Golden Reference 4-variant screen switch with the live
 * interactive GrowthAnalyticsDashboard slot.
 *
 * @module app/(app)/admin/growth-analytics/page
 */

import React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import {
  getGrowthAnalyticsSummary,
  type GrowthAnalyticsSummaryWithSource,
} from '@/land/growth/growth-analytics-service';
import { GrowthAnalyticsDashboard } from '@/forest/growth/growth-analytics-dashboard';
import { createA14Telemetry, type A14Locale } from '@/components/stitch/v2/a14/a14-contract';
import { A14ScreenSwitch } from '@/components/stitch/v2/a14/a14-screen-switch';

export const metadata: Metadata = {
  title: 'Growth & Revenue Analytics — Sophia Admin',
  description: 'Real-time $5,000 MRR milestone tracker and 4-stage omnichannel conversion funnel',
  robots: { index: false, follow: false },
};

function resolveLocaleFromHeader(rawLocale: string | null): A14Locale {
  return rawLocale?.toLowerCase() === 'en' ? 'en' : 'vi';
}

export default async function BareAdminGrowthAnalyticsPage() {
  const headerList = await headers();
  const resolvedLocale = resolveLocaleFromHeader(headerList.get('x-next-intl-locale'));

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/admin/growth-analytics`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  let summary: GrowthAnalyticsSummaryWithSource | null = null;
  let loadError: string | null = null;

  try {
    summary = await getGrowthAnalyticsSummary(30);
    if (summary.dataSource === 'd1_error') {
      loadError = 'Growth analytics D1 data source unavailable';
    }
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }

  const telemetry = createA14Telemetry({
    adminId: user.id,
    summary,
    loadError,
  });

  return (
    <main className="min-h-screen w-full">
      <A14ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        dashboardSlot={
          summary && !loadError ? (
            <GrowthAnalyticsDashboard initialData={summary} locale={resolvedLocale} />
          ) : null
        }
      />
    </main>
  );
}
