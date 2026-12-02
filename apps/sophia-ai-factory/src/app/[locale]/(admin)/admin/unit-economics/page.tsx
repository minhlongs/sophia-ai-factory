export const dynamic = 'force-dynamic';

/**
 * Localized Admin Unit Economics Route
 *
 * Route: /[locale]/(admin)/admin/unit-economics
 * (and /vi/admin/unit-economics, /en/admin/unit-economics)
 *
 * @module app/[locale]/(admin)/admin/unit-economics/page
 */

import React from 'react';
import type { Metadata } from 'next';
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

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const isVi = resolved.locale === 'vi';

  return {
    title: isVi
      ? 'Quản Trị Hiệu Quả Kinh Tế Đơn Vị & Lợi Nhuận Gộp — Sophia Admin'
      : 'Unit Economics & Gross Margin — Sophia Admin',
    description: isVi
      ? 'Theo dõi thời gian thực biên lợi nhuận gộp, giá vốn trên mỗi video, tỷ lệ LTV:CAC và tối ưu hóa hạ tầng đa mô hình'
      : 'Real-time Gross Margin %, video COGS, LTV:CAC ratio and multimodal AI cost arbitrage',
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function LocalizedAdminUnitEconomicsPage({ params }: PageProps) {
  const resolved = await params;
  const locale: A18Locale = resolved.locale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login?redirect=/${locale}/admin/unit-economics`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${locale}/dashboard?error=admin_required`);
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
        locale={locale}
        telemetry={telemetry}
        dashboardSlot={<UnitEconomicsDashboard initialData={summary} locale={locale} />}
      />
    </main>
  );
}
