/**
 * Bilingual Creator Studio Portal — server entrypoint resolving VN payout rail standby flag.
 * Route: /[locale]/(app)/creator/studio
 * @module app/[locale]/(app)/creator/studio/page
 */

export const dynamic = 'force-dynamic';

import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';
import { CreatorStudioClient } from './creator-studio-client';

export default async function CreatorStudioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminOrRedirect({
    locale,
    customerRedirectPath: '/video-studio',
  });
  return (
    <CreatorStudioClient
      locale={locale === 'vi' ? 'vi' : 'en'}
      vnQrEnabled={isVnPaymentRailsEnabled()}
    />
  );
}
