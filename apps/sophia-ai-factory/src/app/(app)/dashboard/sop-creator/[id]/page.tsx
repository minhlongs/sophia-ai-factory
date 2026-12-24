import { redirect } from 'next/navigation';

interface SopCreatorListingRedirectProps {
  params: Promise<{ id: string }>;
}

export default async function SopCreatorListingRedirectPage({
  params,
}: SopCreatorListingRedirectProps): Promise<never> {
  const { id } = await params;
  redirect(`/vi/dashboard/sop-creator/${id}`);
}
