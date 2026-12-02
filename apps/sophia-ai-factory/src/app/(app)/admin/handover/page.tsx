export const dynamic = 'force-dynamic';

/**
 * Operator Handover Console Route
 * Layer: app router (Next.js App Router; can import from all layers)
 *
 * Route: /admin/handover
 * Loads all customer handovers, summary statistics, and provides verification controls
 * inside the Golden Reference A19 lossless slot-wiring shell.
 *
 * @module app/(app)/admin/handover/page
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import type { CustomerHandoverRecord } from '@/seed/handover/handover-types';
import {
  listAllCustomerHandovers,
  getHandoverStats,
} from '@/tree/handover/customer-handover-service';
import {
  triggerHandoverVerificationAction,
  exportSanitizedEnvAction,
} from '@/land/actions/handover-actions';
import { HandoverAdminConsoleClient } from '@/forest/components/handover/handover-admin-console-client';
import {
  createA19Telemetry,
  type A19Locale,
} from '@/components/stitch/v2/a19/a19-contract';
import { A19ScreenSwitch } from '@/components/stitch/v2/a19/a19-screen-switch';

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminHandoverPageRoute() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: A19Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();

  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/admin/handover`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  let handovers: CustomerHandoverRecord[] = [];
  let stats = {
    total: 0,
    pending: 0,
    active: 0,
    accepted: 0,
    rejected: 0,
  };
  let loadError: string | null = null;

  try {
    const db = await getD1();
    if (!db) {
      loadError = 'D1 database binding unavailable';
    } else {
      handovers = await listAllCustomerHandovers(db);
      stats = await getHandoverStats(db);
    }
  } catch (err) {
    loadError = String(err);
  }

  const telemetry = createA19Telemetry({
    adminId: user.id,
    handovers,
    stats,
    loadError,
  });

  return (
    <main className="min-h-screen w-full">
      <A19ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        consoleSlot={
          <HandoverAdminConsoleClient
            handovers={handovers}
            initialStats={stats}
            onVerifyAction={triggerHandoverVerificationAction}
            onExportEnvAction={exportSanitizedEnvAction}
          />
        }
      />
    </main>
  );
}
