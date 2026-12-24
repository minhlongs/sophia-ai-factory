export const dynamic = 'force-dynamic';

/**
 * Bare Admin Enterprise Deals Route
 *
 * Route: /admin/deals
 *
 * Server component gate: resolves locale from middleware header, enforces
 * Better Auth session + Admin RBAC, loads live D1 enterprise deals and
 * pipeline metrics, and composes the A16 4-variant Golden shell around the
 * interactive DealsAdminDashboard slot.
 *
 * @module app/(app)/admin/deals/page
 */

import React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import { DealsAdminDashboard } from '@/app/components/deals/deals-admin-dashboard';
import {
  queryEnterpriseDeals,
  getDealsPipelineMetrics,
} from '@/tree/sales/enterprise-deal-repo';
import type { EnterpriseDeal } from '@/seed/types/enterprise-deal';
import {
  createA16Telemetry,
  type A16DealsMetricsInput,
  type A16Locale,
} from '@/components/stitch/v2/a16/a16-contract';
import { A16ScreenSwitch } from '@/components/stitch/v2/a16/a16-screen-switch';

export const metadata: Metadata = {
  title: 'Enterprise Deals & B2B Pipeline — Sophia Admin',
  description: 'Autonomous Enterprise Sales Pipeline, B2B Lead Enrichment & AI Sales Fleet',
};

export default async function BareAdminDealsPage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: A16Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  let initialDeals: EnterpriseDeal[] = [];
  let initialMetrics: A16DealsMetricsInput | undefined = undefined;
  let loadError: string | null = null;

  try {
    const db = await getD1();
    if (!db) {
      loadError = 'D1 database binding unavailable';
    } else {
      try {
        const dealsRes = await queryEnterpriseDeals(db, { limit: 50 });
        initialDeals = dealsRes.deals;
      } catch (err) {
        initialDeals = [];
        loadError = String(err);
      }

      try {
        initialMetrics = await getDealsPipelineMetrics(db);
      } catch (err) {
        initialMetrics = undefined;
        loadError = loadError ?? String(err);
      }
    }
  } catch (err) {
    loadError = String(err);
  }

  const telemetry = createA16Telemetry({
    adminId: user.id,
    deals: initialDeals,
    metrics: initialMetrics,
    loadError,
  });

  return (
    <main className="min-h-screen w-full">
      <A16ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        dealsSlot={
          <DealsAdminDashboard
            initialDeals={initialDeals}
            initialMetrics={initialMetrics}
            locale={resolvedLocale}
          />
        }
      />
    </main>
  );
}
