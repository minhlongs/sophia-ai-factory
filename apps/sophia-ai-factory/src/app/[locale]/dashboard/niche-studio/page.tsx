export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { resolveRouteLocale } from '../_lib/require-admin-or-redirect';

interface DashboardNicheStudioRouteProps {
  params?: Promise<{ locale: string }>;
  searchParams?: Promise<{
    offerId?: string | string[];
    campaignId?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
}

export default async function DashboardNicheStudioRoute({
  params,
  searchParams,
}: DashboardNicheStudioRouteProps = {}) {
  const resolvedParams = params ? await params : undefined;
  const locale = await resolveRouteLocale(resolvedParams?.locale);
  const sp = searchParams ? await searchParams : undefined;
  const qs = new URLSearchParams();
  const offerId = firstParam(sp?.offerId);
  const campaignId = firstParam(sp?.campaignId);
  if (offerId) qs.set('offerId', offerId);
  if (campaignId) qs.set('campaignId', campaignId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  redirect(`/${locale}/video-studio${suffix}`);
}
