/**
 * Blog index page — static list of featured posts (M07 Golden Reference Pattern).
 * Posts link to existing guide pages; full CMS integration is out of scope.
 */

import type { Metadata } from 'next';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { POSTS } from './blog-posts-data';
import { M07ScreenSwitch } from '@/components/stitch/v2/m07/m07-screen-switch';

// Blog list is fully static — cache aggressively at the edge.
// `force-static` opts out of dynamic rendering inherited from the [locale] segment.
export const revalidate = 3600;
export const dynamic = 'force-static';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';
  const isVi = resolvedLocale === 'vi';
  const origin = getDefaultPublicOrigin();
  const canonical = `${origin}/${resolvedLocale}/blog`;
  const title = 'Blog — Sophia AI Factory';
  const description = isVi
    ? 'Tin tức, hướng dẫn và mẹo sử dụng Sophia AI Video Factory cho hệ thống affiliate video BYOK.'
    : 'News, guides, and playbooks for Sophia AI Video Factory BYOK affiliate video workflows.';

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        vi: `${origin}/vi/blog`,
        en: `${origin}/en/blog`,
        'x-default': `${origin}/vi/blog`,
      },
      types: {
        'application/rss+xml': '/blog/feed.xml',
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: isVi ? 'vi_VN' : 'en_US',
      siteName: 'Sophia AI Factory',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';

  return <M07ScreenSwitch locale={resolvedLocale} posts={POSTS} />;
}