export const dynamic = 'force-dynamic';

/**
 * Operator Handover Console Route (Localized Admin Group)
 * Layer: app router (Next.js App Router; can import from all layers)
 *
 * Route: /[locale]/(admin)/admin/handover
 * (and /vi/admin/handover, /en/admin/handover)
 *
 * Delegates to the exact same RBAC-enforced A19ScreenSwitch + live D1
 * handover loader as /admin/handover.
 *
 * @module app/[locale]/(admin)/admin/handover/page
 */

import type { Metadata } from 'next';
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

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const isVi = resolved.locale !== 'en';

  return {
    title: isVi
      ? 'Bảng Điều Khiển Bàn Giao Khách Hàng — Sophia Admin'
      : 'Customer Handover Console — Sophia Admin',
    description: isVi
      ? 'Theo dõi tiến độ tiếp nhận, chạy kiểm tra vận hành ngày đầu, diễn tập khôi phục dữ liệu và xác minh chứng nhận bàn giao.'
      : 'Monitor onboarding velocity, run Day-1 operational verification suites, execute DR drills, and inspect acceptance certificates.',
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function LocalizedAdminHandoverPage({ params }: PageProps) {
  const resolved = await params;
  const resolvedLocale: A19Locale = resolved.locale === 'en' ? 'en' : 'vi';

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
