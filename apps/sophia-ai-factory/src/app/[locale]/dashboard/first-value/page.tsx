/**
 * Authenticated BASIC First-Value Journey & Private Beta Page (Track B1.1 / Pilot).
 *
 * Minimal Material 3 dashboard surface enabling an authenticated user (or
 * single-customer Private Beta participant) to complete the first-value
 * script workflow end-to-end through HTTP without dev tools.
 *
 * @module app/[locale]/dashboard/first-value/page
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';
import { ensureCustomerOrg } from '@/tree/handover/handover-account-setup';
import { resolveRouteLocale } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';
import { FirstValueJourneyClient } from '@/components/first-value/first-value-journey-client';
import { U05ScreenSwitch } from '@/components/stitch/v2/u05/u05-screen-switch';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('firstValue');
  const isPilot = isPilotInviteOnlyEnabled();
  return {
    title: isPilot ? t('pilotMetaTitle') : t('metaTitle'),
    description: isPilot ? t('pilotMetaDescription') : t('metaDescription'),
  };
}

export default async function FirstValueDashboardPage({ params }: PageProps) {
  const { locale: rawLocale } = await params;
  const locale = await resolveRouteLocale(rawLocale);
  const t = await getTranslations('firstValue');
  const isPilot = isPilotInviteOnlyEnabled();

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login?next=/${locale}/dashboard/first-value`);
  }

  if (!isPilot) {
    const { isAdmin } = await isUserAdminWithRole(user);
    if (!isAdmin) {
      redirect(`/${locale}/video-studio`);
    }
  }

  const d1 = await getD1();
  let orgId = '';
  if (d1) {
    orgId = (await resolveOrgId(user.id, d1)) || '';
    if (!orgId) {
      try {
        orgId = await ensureCustomerOrg(d1, user.id, user.email || user.id);
      } catch {
        orgId = (await resolveOrgId(user.id, d1)) || '';
      }
    }
  }

  return (
    <U05ScreenSwitch
      locale={locale === 'vi' ? 'vi' : 'en'}
      isPilot={isPilot}
      title={isPilot ? t('pilotPageTitle') : t('title')}
      subtitle={isPilot ? t('pilotPageSubtitle') : t('subtitle')}
      backToDashboardLabel={t('backToDashboard')}
      journeySlot={<FirstValueJourneyClient orgId={orgId} initialPilotMode={isPilot} />}
    />
  );
}
