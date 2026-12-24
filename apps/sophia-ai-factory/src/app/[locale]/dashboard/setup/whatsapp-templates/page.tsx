export const dynamic = 'force-dynamic';

import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';
import { WhatsAppTemplatesClient } from './WhatsAppTemplatesClient';

interface WhatsAppTemplatesPageProps {
  params?: Promise<{ locale: string }>;
}

export default async function WhatsAppTemplatesPage({ params }: WhatsAppTemplatesPageProps = {}) {
  const resolvedParams = params ? await params : undefined;
  await requireAdminOrRedirect({
    locale: resolvedParams?.locale,
    customerRedirectPath: '/dashboard',
  });
  return <WhatsAppTemplatesClient />;
}