import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function DashboardSettingsStorageRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';
  redirect(`/${resolvedLocale}/dashboard/settings?tab=storage`);
}
