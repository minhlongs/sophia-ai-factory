/**
 * Video Studio — operational media generation entry point.
 *
 * Route: /[locale]/(app)/video-studio
 * Accessible at: /video-studio, /vi/video-studio, /en/video-studio
 *
 * Authenticated-only (redirects to login). Wrapped by persistent DashboardShell
 * via ./layout.tsx. Mounts the 8-Node Sun Tzu KOL Factory & Sophia Flow NLE
 * with optional HeyGen Quick Studio tab, and forwards adopted offer/campaign
 * query context into NicheStudioView.
 *
 * @module app/[locale]/(app)/video-studio/page
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { VideoStudioUnifiedTabs } from '@/components/video-studio/video-studio-unified-tabs';
import { getVideoStudioUserContext } from './actions';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{
    offerId?: string | string[];
    campaignId?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (Array.isArray(value)) return value[0]?.trim() || undefined;
  return undefined;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale === 'vi';
  return {
    title: isVi ? 'Video Studio — Sophia AI Factory' : 'Video Studio — Sophia AI Factory',
    description: isVi
      ? 'Tạo video AI cho chiến dịch của bạn trên Sophia AI Factory'
      : 'Generate AI videos for your campaigns on Sophia AI Factory',
    alternates: {
      languages: { en: '/en/video-studio', vi: '/vi/video-studio' },
      canonical: `/${isVi ? 'vi' : 'en'}/video-studio`,
    },
  };
}

export default async function VideoStudioPage({ params, searchParams }: PageProps) {
  const { locale } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login?next=/${locale}/video-studio`);
  }

  const [context, resolvedSearch] = await Promise.all([
    getVideoStudioUserContext(),
    searchParams ? searchParams : Promise.resolve(undefined),
  ]);
  const studioLocale = locale === 'vi' ? 'vi' : 'en';

  const offerId = firstParam(resolvedSearch?.offerId);
  const campaignId = firstParam(resolvedSearch?.campaignId);
  const adoptedContext = offerId && campaignId ? { offerId, campaignId } : undefined;

  return (
    <div className="space-y-8">
      <VideoStudioUnifiedTabs
        locale={studioLocale}
        userTier={context.tier}
        adoptedContext={adoptedContext}
      />
    </div>
  );
}
