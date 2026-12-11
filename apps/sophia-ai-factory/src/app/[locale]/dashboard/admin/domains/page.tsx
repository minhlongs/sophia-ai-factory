export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import {
  getStaticAllowedHosts,
  getTechnicalRuntimeIdentity,
  type BrandDomainAuditEvent,
  type BrandDomainIdentity,
} from '@/seed/domain';
import {
  listBrandDomainAuditEvents,
  listBrandDomains,
} from '@/tree/brand-domains';
import {
  createA27Telemetry,
  type A27Locale,
} from '@/components/stitch/v2/a27/a27-contract';
import { A27ScreenSwitch } from '@/components/stitch/v2/a27/a27-screen-switch';
import { BrandDomainsConsole } from '@/app/(app)/dashboard/admin/domains/brand-domains-console';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminDomainsPage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: A27Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/dashboard/admin/domains`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  const technicalIdentity = getTechnicalRuntimeIdentity();
  const staticAllowedHosts = Array.from(getStaticAllowedHosts());

  let domains: BrandDomainIdentity[] = [];
  let auditEvents: BrandDomainAuditEvent[] = [];
  let loadError: string | null = null;

  try {
    const db = await getD1();
    if (db) {
      const [loadedDomains, loadedAudit] = await Promise.all([
        listBrandDomains(db),
        listBrandDomainAuditEvents(db, 50),
      ]);
      domains = loadedDomains;
      auditEvents = loadedAudit;
    } else {
      loadError = 'D1_UNAVAILABLE';
    }
  } catch (err) {
    loadError = String(err);
  }

  const telemetry = createA27Telemetry({
    adminId: user.id,
    technicalIdentity,
    staticAllowedHosts,
    domains,
    auditEvents,
    loadError,
  });

  return (
    <main className="min-h-screen w-full">
      <A27ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        consoleSlot={
          <BrandDomainsConsole
            initialData={{
              technicalIdentity,
              staticAllowedHosts,
              domains,
              auditEvents,
              locale: resolvedLocale,
            }}
            locale={resolvedLocale}
            embedded
          />
        }
      />
    </main>
  );
}
