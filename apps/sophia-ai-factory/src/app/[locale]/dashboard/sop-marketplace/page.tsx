export const dynamic = 'force-dynamic';

import SOPMarketplacePage, { generateMetadata } from '../../sop-marketplace/page';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';

export { generateMetadata };

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
}

export default async function DashboardSOPMarketplacePage(props: PageProps) {
  const { locale } = await props.params;
  await requireAdminOrRedirect({
    locale,
    customerRedirectPath: '/dashboard',
  });
  return SOPMarketplacePage(props);
}
