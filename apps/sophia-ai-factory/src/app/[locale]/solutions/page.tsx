/**
 * Solutions Directory Hub (M04 Stitch Golden Reference)
 *
 * Route: /[locale]/solutions
 * Shows all 20+ specialized industry AI video solutions with category filtering,
 * search, and direct links to programmatic landing pages.
 *
 * @module app/[locale]/solutions/page
 */

import React from 'react';
import type { Metadata } from 'next';
import { SITE_URL } from '@/land/seo/solutions-schema-builder';
import { M04ScreenSwitch } from '@/components/stitch/v2/m04/m04-screen-switch';
import { SolutionsDirectoryGrid } from './solutions-directory-grid';

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const locale = resolved.locale === 'vi' ? 'vi' : 'en';
  const isVi = locale === 'vi';

  const title = isVi
    ? 'Giải Pháp Video AI Cho Hơn 20 Ngành Nghề — Sophia AI Factory'
    : '20+ Industry Video Automation Solutions — Sophia AI Factory';

  const description = isVi
    ? 'Khám phá các giải pháp tạo video AI tự động chuyên sâu cho bất động sản, mỹ phẩm, thời trang, F&B, khóa học, tài chính và hơn thế nữa.'
    : 'Explore tailored AI video automation solutions across real estate, e-commerce, beauty, courses, healthcare, SaaS, and more.';

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${locale}/solutions`,
      languages: {
        en: `${SITE_URL}/en/solutions`,
        vi: `${SITE_URL}/vi/solutions`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${locale}/solutions`,
      siteName: 'Sophia AI Factory',
    },
  };
}

export default async function SolutionsDirectoryPage({ params }: PageProps) {
  const resolved = await params;
  const locale = resolved.locale === 'vi' ? 'vi' : 'en';
  const isVi = locale === 'vi';

  return (
    <M04ScreenSwitch
      directorySlot={<SolutionsDirectoryGrid isVi={isVi} />}
      locale={locale}
    />
  );
}
