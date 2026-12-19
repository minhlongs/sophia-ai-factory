/**
 * Video Studio — operational media generation entry point.
 *
 * Route: /[locale]/(app)/video-studio
 * Accessible at: /video-studio, /vi/video-studio, /en/video-studio
 *
 * Authenticated-only (redirects to login). Mounts the HeyGen v3 BYOK Quick
 * Video Studio as the primary default experience for ALL authenticated tiers
 * (including BASIC / Pilot). Does NOT block BASIC users behind PREMIUM+ or MuAPI.
 *
 * @module app/[locale]/(app)/video-studio/page
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { HeygenV3ByokStudio } from '@/components/video-studio/heygen-v3-byok-studio';
import { WorkspaceVideoHistoryPanel } from '@/components/video/workspace-video-history-panel';
import { getVideoStudioUserContext } from './actions';
import { VideoStudioForm } from './components/video-studio-form';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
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

export default async function VideoStudioPage({ params }: PageProps) {
  const { locale } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login?next=/${locale}/video-studio`);
  }

  const context = await getVideoStudioUserContext();
  const studioLocale = locale === 'vi' ? 'vi' : 'en';

  return (
    <div className="space-y-8">
      <HeygenV3ByokStudio locale={studioLocale} userTier={context.tier} />
      <div className="mx-auto max-w-3xl px-4 pb-8">
        <WorkspaceVideoHistoryPanel locale={studioLocale} />
      </div>
      {context.isPaidTier && context.hasMuApiKey && (
        <details className="mx-auto max-w-4xl px-4 pb-10">
          <summary className="cursor-pointer text-sm font-medium text-outline hover:text-on-surface">
            {studioLocale === 'vi'
              ? 'Nâng cao: MuAPI Storyboard Studio (PREMIUM+)'
              : 'Advanced: MuAPI Storyboard Studio (PREMIUM+)'}
          </summary>
          <div className="mt-4">
            <VideoStudioForm userContext={context} locale={locale} />
          </div>
        </details>
      )}
    </div>
  );
}
