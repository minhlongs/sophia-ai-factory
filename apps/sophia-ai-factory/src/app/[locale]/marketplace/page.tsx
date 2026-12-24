/**
 * Creator Video Blueprint Marketplace Discovery Page
 *
 * Layer: app (Next.js 15 Server Component orchestrating forest services and land UI)
 *
 * @module app/[locale]/marketplace/page
 */

import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import {
  MarketplaceHeader,
  MarketplaceFilterBar,
  MarketplaceSkeleton,
  CreatorTemplatesSection,
} from '@/land/marketplace';
import {
  parseMarketplaceSearchParams,
  loadMarketplacePageData,
  type MarketplaceSearchParamsInput,
} from './marketplace-page-helpers';

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<MarketplaceSearchParamsInput>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale: resolvedLocale, namespace: 'blueprintMarketplace' });
  const origin = getDefaultPublicOrigin();
  const canonical = `${origin}/${resolvedLocale}/marketplace`;
  const title = `${t('title')} | Sophia AI Factory`;
  const description = t('subtitle');

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        vi: `${origin}/vi/marketplace`,
        en: `${origin}/en/marketplace`,
        'x-default': `${origin}/vi/marketplace`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: resolvedLocale === 'vi' ? 'vi_VN' : 'en_US',
      siteName: 'Sophia AI Factory',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function MarketplacePage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const sp = await searchParams;
  const filters = parseMarketplaceSearchParams(sp);
  const { page, pageSize, niche, platform, minConversionRate, royaltyRate, search, sort } = filters;

  const { blueprintsData, templatesData, royaltyBalance, currentUser } =
    await loadMarketplacePageData(locale, filters);

  return (
    <div className="space-y-6">
      {/* Hero Headline */}
      <MarketplaceHeader />

      {/* Faceted Filter Bar */}
      <MarketplaceFilterBar
        initialFilters={{
          niche,
          platform,
          minConversionRate,
          royaltyRate,
          search,
          sort,
          page,
          pageSize,
          locale: locale as 'en' | 'vi',
        }}
      />

      {/* Catalog Section with Loading Suspense */}
      <Suspense fallback={<MarketplaceSkeleton />}>
        <CreatorTemplatesSection
          blueprints={blueprintsData.items}
          totalBlueprints={blueprintsData.total}
          templates={templatesData.items}
          totalTemplates={templatesData.total}
          page={page}
          pageSize={pageSize}
          totalPages={Math.max(blueprintsData.totalPages, templatesData.totalPages)}
          currentUserId={currentUser?.id}
          royaltyBalance={royaltyBalance}
          vnQrEnabled={isVnPaymentRailsEnabled()}
        />
      </Suspense>
    </div>
  );
}
