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
    ? 'Giải Pháp Video Affiliate Ngắn Cho SaaS Toàn Cầu & 12 Ngôn Ngữ — Sophia AI Factory'
    : 'Affiliate Short-Form Video Solutions for Global SaaS & 12 Languages — Sophia AI Factory';

  const description = isVi
    ? 'Giải pháp Video Affiliate 9:16 Split-Screen 60/40, 16:9→9:16 Auto-Clipper & 5-Gate Viral chuyên biệt cho AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3 Non-Custodial, Creator Economy SaaS & B2B Productivity trên 12 ngôn ngữ bản địa — thanh toán Pure Fiat USD (MoR Card/ACH & Hóa đơn B2B USD).'
    : 'Affiliate short-form video solutions (9:16 Split-Screen 60/40, 16:9→9:16 Auto-Clipper & 5-Gate Viral) engineered for AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3 Non-Custodial Tools, Creator Economy SaaS, and B2B Productivity across 12 native buyer languages — settled via Pure Fiat USD (MoR Card/ACH & B2B USD Invoice).';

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
