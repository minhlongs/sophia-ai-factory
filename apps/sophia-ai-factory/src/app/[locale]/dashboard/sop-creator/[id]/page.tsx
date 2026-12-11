import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { checkCreatorAccess } from '@/app/(app)/dashboard/sop-creator/ServerGate';
import { type PageProps, ListingDetail } from '@/app/(app)/dashboard/sop-creator/[id]/modules';
import { MarketplaceUnavailableNotice } from '@/components/sop-marketplace/marketplace-unavailable-notice';

export type { PageProps };
export const dynamic = 'force-dynamic';

export default async function SOPCreatorListingPage({ params }: PageProps) {
  const { locale, id } = await params;
  const access = await checkCreatorAccess();

  if (!access.userId) {
    redirect(`/${locale}/auth/login?redirect=/dashboard/sop-creator/${id}`);
  }
  if (!access.marketplaceAvailable) {
    return <main className="min-h-screen bg-background p-8"><MarketplaceUnavailableNotice /></main>;
  }
  if (!access.hasAccess) {
    redirect(`/${locale}/dashboard/sop-creator/apply`);
  }

  return (
    <Suspense fallback={<div className="p-8 text-center">Loading listing...</div>}>
      <ListingDetail locale={locale} listingId={id} userId={access.userId!} />
    </Suspense>
  );
}
