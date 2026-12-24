export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { RoiStatusBadge } from '@/components/growth/roi-status-badge';
import { AttributionChart } from '@/components/growth/attribution-chart';
import { U27ScreenSwitch } from '@/components/stitch/v2/u27/u27-screen-switch';
import type {
  U27CampaignRoiStatus,
  U27CampaignSummary,
  U27LinkAttributionRow,
  U27LinkStatus,
  U27Locale,
  U27TimelinePoint,
} from '@/components/stitch/v2/u27/u27-contract';
import {
  loadSunTzuCampaignForRoi,
  loadSunTzuTrackingLinks,
  resolveRoiTenantScopes,
  type RoiCampaignRow,
} from './suntzu-roi-loader';

interface CampaignRoiPageProps {
  params: Promise<{ locale: string; id: string }>;
}

type CampaignRow = RoiCampaignRow;

interface AttributionLinkQueryRow {
  id: string;
  code: string;
  campaignName: string | null;
  targetUrl: string | null;
  clicks: number | null;
  conversions: number | null;
  pendingUsd: number | null;
  settledUsd: number | null;
}

interface TimelineQueryRow {
  day: string;
  revenueUsd: number | null;
  pendingUsd: number | null;
  settledUsd: number | null;
  conversions: number | null;
}

function deriveLinkStatus(
  clicks: number,
  pendingUsd: number,
  settledUsd: number,
): U27LinkStatus {
  if (settledUsd > 0 || clicks > 0) {
    return pendingUsd > 0 && settledUsd === 0 ? 'pending_verification' : 'live';
  }
  if (pendingUsd > 0) {
    return 'pending_verification';
  }
  return 'dormant';
}

function deriveCampaignRoiStatus(
  rawStatus: string | null,
  settledUsd: number,
): U27CampaignRoiStatus {
  if (rawStatus === 'failed' || rawStatus === 'video_timeout') {
    return 'culled';
  }
  if (settledUsd > 0) {
    return 'winner';
  }
  return 'pending';
}

export async function generateMetadata({
  params,
}: CampaignRoiPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: U27Locale = rawLocale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale, namespace: 'Growth' });
  const fallbackTitle =
    locale === 'vi' ? 'Bảng điều khiển ROI chiến dịch' : 'Campaign ROI Dashboard';
  return {
    title: t.has('roi_dashboard') ? t('roi_dashboard') : fallbackTitle,
  };
}

interface CampaignQueryParams {
  d1: ReturnType<typeof createServerClient>;
  userId: string;
  workspaceId: string;
  campaignId: string;
  campaignLinkIdPrefix: string;
  campaignTitle: string;
  locale: U27Locale;
}

async function loadCampaignAttributionLinks(
  params: CampaignQueryParams & { fallbackTitle: string | null },
): Promise<U27LinkAttributionRow[]> {
  try {
    const linkRows = await params.d1
      .prepare(
        `SELECT
           al.id,
           al.code,
           al.campaign_name AS campaignName,
           ao.product_url AS targetUrl,
           COALESCE(cl.clicks, 0) AS clicks,
           COALESCE(cv.conversions, 0) AS conversions,
           COALESCE(cv.pending_usd, 0) AS pendingUsd,
           COALESCE(cv.settled_usd, 0) AS settledUsd
         FROM affiliate_links al
         LEFT JOIN affiliate_offers ao ON ao.id = al.offer_id
         LEFT JOIN (
           SELECT link_id, COUNT(*) AS clicks
           FROM click_events
           GROUP BY link_id
         ) cl ON cl.link_id = al.id
         LEFT JOIN (
           SELECT
             link_id,
             COUNT(*) AS conversions,
             SUM(CASE WHEN status = 'pending' THEN commission_usd ELSE 0 END) AS pending_usd,
             SUM(CASE WHEN status IN ('approved', 'paid') THEN commission_usd ELSE 0 END) AS settled_usd
           FROM conversion_events
           GROUP BY link_id
         ) cv ON cv.link_id = al.id
         WHERE (al.user_id = ?1 OR (?2 != '' AND al.tenant_id = ?2))
           AND (
             EXISTS (
               SELECT 1
               FROM affiliate_offers_selected aos
               WHERE aos.campaign_id = ?3
                 AND aos.short_code = al.code
             )
             OR al.id LIKE ?4
             OR (?5 != '' AND al.campaign_name = ?5)
           )
         ORDER BY al.created_at DESC
         LIMIT 50`,
      )
      .bind(
        params.userId,
        params.workspaceId,
        params.campaignId,
        params.campaignLinkIdPrefix,
        params.campaignTitle,
      )
      .all<AttributionLinkQueryRow>();

    return (linkRows.results ?? []).map((row) => {
      const clicks = Number(row.clicks ?? 0);
      const conversions = Number(row.conversions ?? 0);
      const pendingUsd = Number(row.pendingUsd ?? 0);
      const settledUsd = Number(row.settledUsd ?? 0);

      return {
        id: row.id,
        name:
          row.campaignName ||
          params.fallbackTitle ||
          (params.locale === 'vi' ? 'Liên kết chiến dịch' : 'Campaign Link'),
        code: row.code,
        targetUrl: row.targetUrl || '—',
        routingEndpoint: `/api/r/${row.code}`,
        clicks,
        conversions,
        conversionRatePct: clicks > 0 ? (conversions / clicks) * 100 : 0,
        pendingUsd,
        settledUsd,
        status: deriveLinkStatus(clicks, pendingUsd, settledUsd),
      };
    });
  } catch {
    return [];
  }
}

async function loadCampaignTimeline(
  params: CampaignQueryParams,
): Promise<U27TimelinePoint[]> {
  try {
    const timelineRows = await params.d1
      .prepare(
        `SELECT
           date(cv.attributed_at, 'unixepoch') AS day,
           COALESCE(SUM(cv.commission_usd), 0) AS revenueUsd,
           COALESCE(SUM(CASE WHEN cv.status = 'pending' THEN cv.commission_usd ELSE 0 END), 0) AS pendingUsd,
           COALESCE(SUM(CASE WHEN cv.status IN ('approved', 'paid') THEN cv.commission_usd ELSE 0 END), 0) AS settledUsd,
           COUNT(cv.id) AS conversions
         FROM conversion_events cv
         JOIN affiliate_links al ON al.id = cv.link_id
         WHERE (al.user_id = ?1 OR (?2 != '' AND al.tenant_id = ?2))
           AND (
             EXISTS (
               SELECT 1
               FROM affiliate_offers_selected aos
               WHERE aos.campaign_id = ?3
                 AND aos.short_code = al.code
             )
             OR al.id LIKE ?4
             OR (?5 != '' AND al.campaign_name = ?5)
           )
           AND cv.status IN ('pending', 'approved', 'paid')
         GROUP BY day
         ORDER BY day DESC
         LIMIT 90`,
      )
      .bind(
        params.userId,
        params.workspaceId,
        params.campaignId,
        params.campaignLinkIdPrefix,
        params.campaignTitle,
      )
      .all<TimelineQueryRow>();

    const convSuffix = params.locale === 'vi' ? 'chuyển đổi' : 'conversions';
    return (timelineRows.results ?? [])
      .filter((row) => Boolean(row.day))
      .reverse()
      .map((row) => {
        const count = Number(row.conversions ?? 0);
        return {
          date: row.day,
          revenue: Number(row.revenueUsd ?? 0),
          label: `${count} ${convSuffix}`,
          conversions: count,
          pendingRevenue: Number(row.pendingUsd ?? 0),
          settledRevenue: Number(row.settledUsd ?? 0),
        };
      });
  } catch {
    return [];
  }
}

export default async function CampaignRoiPage({
  params,
}: CampaignRoiPageProps) {
  const { locale: rawLocale, id: campaignId } = await params;
  const locale: U27Locale = rawLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }

  const t = await getTranslations({ locale, namespace: 'Growth' });
  const d1 = createServerClient();
  const workspaceId = (await resolveOrgId(user.id, d1)) ?? '';

  let campaignRow: CampaignRow | null = null;
  let campaignQueryThrew = false;
  try {
    campaignRow = await d1
      .prepare(
        `SELECT id, title, topic, status, progress, created_at
         FROM campaigns
         WHERE id = ?
           AND (user_id = ? OR (? != '' AND org_id = ?))
         LIMIT 1`,
      )
      .bind(campaignId, user.id, workspaceId, workspaceId)
      .first<CampaignRow>();
  } catch {
    campaignQueryThrew = true;
    campaignRow = null;
  }

  let isSunTzuCampaign = false;
  let sunTzuTenantScopes: string[] = [];
  if (!campaignRow && !campaignQueryThrew) {
    sunTzuTenantScopes = await resolveRoiTenantScopes(d1, user.id, workspaceId);
    const sunTzuRow = await loadSunTzuCampaignForRoi(d1, sunTzuTenantScopes, campaignId);
    if (sunTzuRow) {
      campaignRow = sunTzuRow;
      isSunTzuCampaign = true;
    }
  }

  if (!campaignRow) {
    notFound();
  }

  let activeCampaignCount = 1;
  try {
    const countRow = await d1
      .prepare(
        `SELECT COUNT(*) AS count
         FROM campaigns
         WHERE user_id = ?1 OR (?2 != '' AND org_id = ?2)`,
      )
      .bind(user.id, workspaceId)
      .first<{ count: number }>();
    activeCampaignCount = Math.max(1, Number(countRow?.count ?? 1));
  } catch {
    activeCampaignCount = 1;
  }

  const queryParams: CampaignQueryParams = {
    d1,
    userId: user.id,
    workspaceId,
    campaignId: campaignRow.id,
    campaignLinkIdPrefix: `link_${campaignRow.id}_%`,
    campaignTitle: campaignRow.title?.trim() ?? '',
    locale,
  };

  const legacyLinks = await loadCampaignAttributionLinks({
    ...queryParams,
    fallbackTitle: campaignRow.title,
  });
  const sunTzuLinks = isSunTzuCampaign
    ? await loadSunTzuTrackingLinks({
        d1,
        tenantScopes: sunTzuTenantScopes,
        campaignId: campaignRow.id,
        fallbackTitle: campaignRow.title,
        locale,
      })
    : [];
  const seenLinkIds = new Set(legacyLinks.map((item) => item.id));
  const links = [
    ...legacyLinks,
    ...sunTzuLinks.filter((item) => !seenLinkIds.has(item.id)),
  ];
  const timeline = await loadCampaignTimeline(queryParams);

  const totalSettledUsd = links.reduce((sum, item) => sum + item.settledUsd, 0);
  const roiStatus = deriveCampaignRoiStatus(campaignRow.status, totalSettledUsd);

  const campaignSummary: U27CampaignSummary = {
    id: campaignRow.id,
    name:
      campaignRow.title ||
      campaignRow.topic ||
      (locale === 'vi' ? 'Chiến dịch không tên' : 'Untitled Campaign'),
    topic: campaignRow.topic,
    rawStatus: campaignRow.status || 'draft',
    roiStatus,
    progress: typeof campaignRow.progress === 'number' ? campaignRow.progress : 0,
    createdAtIso: campaignRow.created_at,
    activeCampaignCount,
  };

  const truthBadgeLabel =
    locale === 'vi' ? 'DỮ LIỆU THỰC · KHÔNG SỐ ẢO' : 'VERIFIED LEDGER · ZERO SYNTHETIC';

  return (
    <U27ScreenSwitch
      locale={locale}
      pageTitle={t.has('roi_dashboard') ? t('roi_dashboard') : undefined}
      campaign={campaignSummary}
      links={links}
      timeline={timeline}
      nowMs={Date.now()}
      statusBadgeSlot={<RoiStatusBadge status={roiStatus} />}
      truthBadgeSlot={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-on-secondary-container">
          <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
          {truthBadgeLabel}
        </span>
      }
      attributionChartSlot={
        <AttributionChart data={timeline} locale={locale} />
      }
    />
  );
}
