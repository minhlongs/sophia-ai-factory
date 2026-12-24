export const dynamic = 'force-dynamic';

/**
 * Admin Growth Analytics Route (Localized Admin Group)
 *
 * Route: /[locale]/(admin)/admin/growth-analytics
 * (and /vi/admin/growth-analytics, /en/admin/growth-analytics)
 *
 * @module app/[locale]/(admin)/admin/growth-analytics/page
 */

import React from 'react';
import type { Metadata } from 'next';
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

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

function resolveLocaleParam(rawLocale: string | undefined): A14Locale {
  return rawLocale?.toLowerCase() === 'en' ? 'en' : 'vi';
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const isVi = resolveLocaleParam(resolved.locale) === 'vi';

  return {
    title: isVi
      ? 'Bảng Điều Khiển Tăng Trưởng Doanh Thu — Sophia Admin'
      : 'Growth & Revenue Analytics — Sophia Admin',
    description: isVi
      ? 'Theo dõi thời gian thực cột mốc 5.000 USD doanh thu định kỳ tháng, 10 khách hàng đầu tiên và phễu chuyển đổi 4 giai đoạn'
      : 'Real-time $5,000 MRR milestone tracker and 4-stage omnichannel conversion funnel',
    robots: { index: false, follow: false },
  };
}

export default async function LocalizedAdminGrowthAnalyticsPage({ params }: PageProps) {
  const resolved = await params;
  const resolvedLocale = resolveLocaleParam(resolved.locale);

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/${resolvedLocale}/admin/growth-analytics`);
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
