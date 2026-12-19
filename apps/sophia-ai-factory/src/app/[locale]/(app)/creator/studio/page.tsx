/**
 * Bilingual Creator Studio Portal — server entrypoint resolving VN payout rail standby flag.
 * Route: /[locale]/(app)/creator/studio
 * @module app/[locale]/(app)/creator/studio/page
 */

import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { CreatorStudioClient } from './creator-studio-client';

export default async function CreatorStudioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <CreatorStudioClient
      locale={locale === 'vi' ? 'vi' : 'en'}
      vnQrEnabled={isVnPaymentRailsEnabled()}
    />
  );
}
