/**
 * Blog index page — static list of featured posts (M07 Golden Reference Pattern).
 * Posts link to existing guide pages; full CMS integration is out of scope.
 */

import { Metadata } from 'next';
import { POSTS } from './blog-posts-data';
import { M07ScreenSwitch } from '@/components/stitch/v2/m07/m07-screen-switch';

// Blog list is fully static — cache aggressively at the edge.
// `force-static` opts out of dynamic rendering inherited from the [locale] segment.
export const revalidate = 3600;
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Blog — Sophia AI Factory',
  description:
    'News, guides and tips for Sophia AI Video Factory | Tin tức, hướng dẫn và mẹo sử dụng Sophia AI Video Factory',
  alternates: {
    types: {
      'application/rss+xml': '/blog/feed.xml',
    },
  },
};

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';

  return <M07ScreenSwitch locale={resolvedLocale} posts={POSTS} />;
}