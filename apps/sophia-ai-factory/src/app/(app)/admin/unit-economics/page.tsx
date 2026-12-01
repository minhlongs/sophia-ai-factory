export const dynamic = 'force-dynamic';

/**
 * Bare Admin Unit Economics Route
 *
 * Route: /admin/unit-economics
 *
 * @module app/(app)/admin/unit-economics/page
 */

import React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import {
  createZeroedUnitEconomicsSummary,
  getUnitEconomicsSummary,
  type UnitEconomicsSummaryWithProvenance,
} from '@/land/economics/unit-economics-service';
import { UnitEconomicsDashboard } from '@/forest/economics/unit-economics-dashboard';
import {
  createA18Telemetry,
  type A18Locale,
} from '@/components/stitch/v2/a18/a18-contract';
import { A18ScreenSwitch } from '@/components/stitch/v2/a18/a18-screen-switch';

export const metadata: Metadata = {
  title: 'Unit Economics & Gross Margin — Sophia Admin',
  description:
    'Real-time Gross Margin %, video COGS, LTV:CAC ratio and multimodal AI cost arbitrage',
  robots: {
    index: false,
    follow: false,
  },
};

function resolveLocaleFromHeader(rawLocale: string | null): A18Locale {
  return rawLocale === 'en' ? 'en' : 'vi';
}

export default async function BareAdminUnitEconomicsPage() {
  const headerList = await headers();
  const resolvedLocale = resolveLocaleFromHeader(headerList.get('x-next-intl-locale'));

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/admin/unit-economics`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  let summary: UnitEconomicsSummaryWithProvenance;
  try {
    summary = await getUnitEconomicsSummary(30);
  } catch {
    summary = createZeroedUnitEconomicsSummary(30, 'd1_error');
  }

  const dataSource = summary.dataSource ?? 'live_d1';
  const hasLoadError = dataSource === 'd1_error';

  const telemetry = createA18Telemetry({
    adminId: user.email ?? user.id,
    summary,
    dataSource,
    isBenchmarkFallback: false,
    hasLoadError,
  });

  return (
    <main className="min-h-screen w-full">
      <A18ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        dashboardSlot={<UnitEconomicsDashboard initialData={summary} locale={resolvedLocale} />}
      />
    </main>
  );
}
