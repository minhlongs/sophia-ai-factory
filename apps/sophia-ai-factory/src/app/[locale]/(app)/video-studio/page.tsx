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
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar';
import {
  getZaiSovereignCockpitSnapshotAction,
  type ZaiSovereignCockpitSnapshot as ServerCockpitSnapshot,
} from '@/forest/actions/zai-sovereign-cockpit-actions';
import { type ZaiSovereignCockpitSnapshot } from '@/components/video-studio/agentic-mcp-gallery';
import { VideoStudioUnifiedTabs } from '@/components/video-studio/video-studio-unified-tabs';
import { getVideoStudioUserContext } from './actions';

export const dynamic = 'force-dynamic';

const VERIFIED_COUPON_BY_SLUG: ReadonlyMap<string, string> = new Map(
  ZAI_VERIFIED_DEALS.map((deal) => [deal.slug, deal.recommendedVanityCoupon]),
);

function mapServerCockpitSnapshotToUi(
  server: ServerCockpitSnapshot,
  locale: 'vi' | 'en',
): ZaiSovereignCockpitSnapshot {
  const isVi = locale === 'vi';
  return {
    mcpTotalTools: server.mcpToolsOnlineCount,
    activeApiKeyCount: server.activeApiKeyCount,
    latestApiKeyPrefix: server.latestApiKeyPrefix,
    byokValidatedProviders: server.validatedByokProviders,
    catalogTotalDeals: server.dealVaultSummary.totalAudited,
    policyDriftCount: server.dealVaultSummary.policyDriftCount,
    connectedSocialChannels: server.connectedSocialChannels.length,
    isMasterUnlocked: server.dealVaultSummary.masterUnlocked,
    operatorHandle: server.operatorHandle,
    selectableDeals: server.selectableDeals.map((deal) => {
      const cookieDays = deal.cookieDays ?? 30;
      const freeTrialDays = deal.freeTrialDays ?? 0;
      const commissionRatePct = deal.commissionRatePct ?? 0;
      const commissionTerms =
        deal.commissionRatePct !== null
          ? `${deal.commissionRatePct}%${deal.isRecurring ? (isVi ? ' định kỳ' : ' recurring') : ''}`
          : isVi
            ? 'Hoa hồng trực tiếp'
            : 'Direct brand terms';
      const fallbackCoupon = `${deal.slug.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase() || 'ZAI'}20`;

      return {
        slug: deal.slug,
        brandName: deal.brandName,
        domain: deal.domain,
        network: deal.network,
        commissionTerms,
        commissionRatePct,
        cookieDays,
        freeTrialDays,
        cookieSafety:
          cookieDays <= freeTrialDays || (freeTrialDays >= 14 && cookieDays <= 45)
            ? 'COUPON_LOCK_REQUIRED'
            : 'SAFE',
        evBaseUsd: Math.round(deal.baseEvUsd ?? 0),
        weightedScore: deal.weightedScore ?? 0,
        recommendedVanityCoupon: VERIFIED_COUPON_BY_SLUG.get(deal.slug) ?? fallbackCoupon,
        policyDriftWarning: deal.hasPolicyDrift
          ? (isVi ? deal.policyDriftSummaryVi : deal.policyDriftSummaryEn) ??
            (isVi
              ? 'Chính sách hoa hồng vừa thay đổi — kiểm tra điều khoản trước khi chạy'
              : 'Affiliate policy drift detected — verify terms before launch')
          : null,
      };
    }),
  };
}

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

  const [context, resolvedSearch, cockpitRes] = await Promise.all([
    getVideoStudioUserContext(),
    searchParams ? searchParams : Promise.resolve(undefined),
    getZaiSovereignCockpitSnapshotAction(),
  ]);
  const studioLocale = locale === 'vi' ? 'vi' : 'en';
  const cockpitSnapshot =
    cockpitRes.success && cockpitRes.data
      ? mapServerCockpitSnapshotToUi(cockpitRes.data, studioLocale)
      : undefined;

  const offerId = firstParam(resolvedSearch?.offerId);
  const campaignId = firstParam(resolvedSearch?.campaignId);
  const adoptedContext = offerId && campaignId ? { offerId, campaignId } : undefined;

  return (
    <div className="space-y-8">
      <VideoStudioUnifiedTabs
        locale={studioLocale}
        userTier={context.tier}
        adoptedContext={adoptedContext}
        cockpitSnapshot={cockpitSnapshot}
      />
    </div>
  );
}
