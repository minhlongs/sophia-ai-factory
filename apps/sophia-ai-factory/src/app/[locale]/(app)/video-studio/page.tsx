/**
 * Video Studio — operational media generation entry point.
 *
 * Route: /[locale]/(app)/video-studio
 * Accessible at: /video-studio, /vi/video-studio, /en/video-studio
 *
 * Authenticated-only (redirects to login). Requires PREMIUM+ tier and a
 * configured MuAPI BYOK key. Does NOT redirect to First Value — this is the
 * dedicated video generation workspace.
 *
 * @module app/[locale]/(app)/video-studio/page
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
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

  return <VideoStudioForm userContext={context} locale={locale} />;
}
