/**
 * Workspace Geo-Traffic Native Language Radar Server Action
 *
 * Zero-migration D1 analytics action aggregating `tracking_clicks.country`
 * (`cf-ipcountry`) and `tracking_conversions` per tenant workspace to surface
 * top buyer countries, EPC, and a 1-click native video language pivot recommendation.
 *
 * Layer: forest (imports seed + tree only)
 * @module forest/actions/geo-traffic-language-actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { getD1 } from '@/seed/db/client';
import {
  getGlobalVideoLanguageSpec,
  resolveVideoLanguageForCountry,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { logger } from '@/seed/utils/logger-utility';

const TOP_COUNTRIES_LIMIT = 8;
const MIN_CLICKS_FOR_PIVOT_RECOMMENDATION = 3;
const ISO2_COUNTRY_RE = /^[A-Z]{2}$/;

export interface GeoTrafficCountryStat {
  readonly countryCode: string;
  readonly clicks: number;
  readonly sharePct: number;
  readonly conversions: number;
  readonly revenueUsd: number;
  readonly epcUsd: number;
  readonly nativeLocale: GlobalVideoLocale;
  readonly languageLabelVi: string;
  readonly languageLabelEn: string;
  readonly flagEmoji: string;
}

export interface WorkspaceGeoTrafficLanguagesReport {
  readonly topCountries: readonly GeoTrafficCountryStat[];
  readonly totalGeoClicks: number;
  readonly recommendedPivotLocale: GlobalVideoLocale | null;
}

export interface GeoTrafficLanguageActionResult {
  readonly success: boolean;
  readonly data?: WorkspaceGeoTrafficLanguagesReport;
  readonly error?: string;
  readonly code?: 'UNAUTHORIZED';
}

interface ClickByCountryLinkRow {
  readonly country_code: string | null;
  readonly link_id: string | null;
  readonly clicks: number | string | null;
}

interface ConversionByLinkRow {
  readonly link_id: string | null;
  readonly conversions: number | string | null;
  readonly revenue_usd: number | string | null;
}

const EMPTY_REPORT: WorkspaceGeoTrafficLanguagesReport = {
  topCountries: [],
  totalGeoClicks: 0,
  recommendedPivotLocale: null,
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeCountryCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!ISO2_COUNTRY_RE.test(code) || code === 'XX') return null;
  return code;
}

function selectRecommendedPivotLocale(
  countries: readonly GeoTrafficCountryStat[],
): GlobalVideoLocale | null {
  const eligible = countries.filter((c) => c.clicks >= MIN_CLICKS_FOR_PIVOT_RECOMMENDATION);
  if (eligible.length === 0) return null;

  const hasRevenue = eligible.some((c) => c.revenueUsd > 0);
  const sorted = [...eligible].sort((a, b) => {
    if (hasRevenue && b.epcUsd !== a.epcUsd) return b.epcUsd - a.epcUsd;
    if (b.clicks !== a.clicks) return b.clicks - a.clicks;
    return a.countryCode.localeCompare(b.countryCode);
  });

  return sorted[0]?.nativeLocale ?? null;
}

interface IndexedClickTraffic {
  readonly clicksByCountry: Map<string, number>;
  readonly clicksByLinkAndCountry: Map<string, Map<string, number>>;
  readonly totalClicksByLink: Map<string, number>;
  readonly totalGeoClicks: number;
}

function indexClickRows(clickRows: readonly ClickByCountryLinkRow[]): IndexedClickTraffic {
  const clicksByCountry = new Map<string, number>();
  const clicksByLinkAndCountry = new Map<string, Map<string, number>>();
  const totalClicksByLink = new Map<string, number>();
  let totalGeoClicks = 0;

  for (const row of clickRows) {
    const country = normalizeCountryCode(row.country_code);
    const clicks = Number(row.clicks ?? 0);
    if (!country || !Number.isFinite(clicks) || clicks <= 0) continue;

    totalGeoClicks += clicks;
    clicksByCountry.set(country, (clicksByCountry.get(country) ?? 0) + clicks);

    const linkId = typeof row.link_id === 'string' ? row.link_id.trim() : '';
    if (!linkId) continue;

    let byCountry = clicksByLinkAndCountry.get(linkId);
    if (!byCountry) {
      byCountry = new Map<string, number>();
      clicksByLinkAndCountry.set(linkId, byCountry);
    }
    byCountry.set(country, (byCountry.get(country) ?? 0) + clicks);
    totalClicksByLink.set(linkId, (totalClicksByLink.get(linkId) ?? 0) + clicks);
  }

  return { clicksByCountry, clicksByLinkAndCountry, totalClicksByLink, totalGeoClicks };
}

function parsePositiveNumber(raw: number | string | null | undefined): number {
  const num = Number(raw ?? 0);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function addWeightedMetric(
  target: Map<string, number>,
  countryShares: ReadonlyMap<string, number>,
  linkTotalClicks: number,
  metricValue: number,
): void {
  if (metricValue <= 0) return;
  for (const [country, countryClicks] of countryShares.entries()) {
    const weighted = metricValue * (countryClicks / linkTotalClicks);
    target.set(country, (target.get(country) ?? 0) + weighted);
  }
}

function attributeLinkConversions(
  conversionRows: readonly ConversionByLinkRow[],
  indexed: IndexedClickTraffic,
): { conversionsByCountry: Map<string, number>; revenueByCountry: Map<string, number> } {
  const conversionsByCountry = new Map<string, number>();
  const revenueByCountry = new Map<string, number>();

  for (const row of conversionRows) {
    const linkId = typeof row.link_id === 'string' ? row.link_id.trim() : '';
    const linkTotalClicks = linkId ? (indexed.totalClicksByLink.get(linkId) ?? 0) : 0;
    const countryShares = linkId ? indexed.clicksByLinkAndCountry.get(linkId) : undefined;
    if (!countryShares || linkTotalClicks <= 0) continue;

    addWeightedMetric(
      conversionsByCountry,
      countryShares,
      linkTotalClicks,
      parsePositiveNumber(row.conversions),
    );
    addWeightedMetric(
      revenueByCountry,
      countryShares,
      linkTotalClicks,
      parsePositiveNumber(row.revenue_usd),
    );
  }

  return { conversionsByCountry, revenueByCountry };
}

function buildCountryStats(
  indexed: IndexedClickTraffic,
  conversionsByCountry: ReadonlyMap<string, number>,
  revenueByCountry: ReadonlyMap<string, number>,
): GeoTrafficCountryStat[] {
  const stats: GeoTrafficCountryStat[] = [];
  for (const [countryCode, clicks] of indexed.clicksByCountry.entries()) {
    const conversions = round2(conversionsByCountry.get(countryCode) ?? 0);
    const revenueUsd = round2(revenueByCountry.get(countryCode) ?? 0);
    const epcUsd = clicks > 0 ? round2(revenueUsd / clicks) : 0;
    const sharePct = round2((clicks / indexed.totalGeoClicks) * 100);
    const nativeLocale = resolveVideoLanguageForCountry(countryCode);
    const langSpec = getGlobalVideoLanguageSpec(nativeLocale);

    stats.push({
      countryCode,
      clicks,
      sharePct,
      conversions,
      revenueUsd,
      epcUsd,
      nativeLocale,
      languageLabelVi: langSpec.labelVi,
      languageLabelEn: langSpec.labelEn,
      flagEmoji: langSpec.flagEmoji,
    });
  }

  return stats.sort((a, b) => {
    if (b.clicks !== a.clicks) return b.clicks - a.clicks;
    if (b.epcUsd !== a.epcUsd) return b.epcUsd - a.epcUsd;
    return a.countryCode.localeCompare(b.countryCode);
  });
}

function aggregateGeoTrafficRows(
  clickRows: readonly ClickByCountryLinkRow[],
  conversionRows: readonly ConversionByLinkRow[],
): WorkspaceGeoTrafficLanguagesReport {
  const indexed = indexClickRows(clickRows);
  if (indexed.totalGeoClicks === 0 || indexed.clicksByCountry.size === 0) {
    return EMPTY_REPORT;
  }

  const { conversionsByCountry, revenueByCountry } = attributeLinkConversions(
    conversionRows,
    indexed,
  );
  const allCountries = buildCountryStats(indexed, conversionsByCountry, revenueByCountry);
  const topCountries = allCountries.slice(0, TOP_COUNTRIES_LIMIT);

  return {
    topCountries,
    totalGeoClicks: indexed.totalGeoClicks,
    recommendedPivotLocale: selectRecommendedPivotLocale(allCountries),
  };
}

/**
 * Fetches live D1 geo-traffic breakdown (`tracking_clicks.country` + `tracking_conversions`)
 * for the authenticated user's workspace and recommends the optimal native video language.
 */
export async function getWorkspaceGeoTrafficLanguagesAction(): Promise<GeoTrafficLanguageActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' };
  }

  const db = await getD1().catch(() => null);
  if (!db) {
    return { success: true, data: EMPTY_REPORT };
  }

  let tenantId = user.id;
  try {
    const orgId = await resolveOrgId(user.id, db);
    if (orgId) tenantId = orgId;
  } catch (orgErr: unknown) {
    logger.warn('getWorkspaceGeoTrafficLanguagesAction: resolveOrgId failed closed', {
      error: orgErr instanceof Error ? orgErr.message : String(orgErr),
    });
    return { success: true, data: EMPTY_REPORT };
  }

  try {
    const clickQuery = await db
      .prepare(
        `SELECT UPPER(TRIM(COALESCE(c.country, ''))) AS country_code,
                c.link_id AS link_id,
                COUNT(*) AS clicks
         FROM tracking_clicks c
         INNER JOIN tracking_links l ON l.id = c.link_id
         WHERE l.tenant_id = ?
           AND LENGTH(TRIM(COALESCE(c.country, ''))) = 2
           AND UPPER(TRIM(COALESCE(c.country, ''))) != 'XX'
         GROUP BY UPPER(TRIM(COALESCE(c.country, ''))), c.link_id`,
      )
      .bind(tenantId)
      .all<ClickByCountryLinkRow>();

    const clickRows = clickQuery.results ?? [];
    if (clickRows.length === 0) {
      return { success: true, data: EMPTY_REPORT };
    }

    let conversionRows: ConversionByLinkRow[] = [];
    try {
      const convQuery = await db
        .prepare(
          `SELECT conv.link_id AS link_id,
                  COUNT(*) AS conversions,
                  SUM(COALESCE(conv.amount_usd, 0)) AS revenue_usd
           FROM tracking_conversions conv
           INNER JOIN tracking_links l ON l.id = conv.link_id
           WHERE l.tenant_id = ?
           GROUP BY conv.link_id`,
        )
        .bind(tenantId)
        .all<ConversionByLinkRow>();
      conversionRows = convQuery.results ?? [];
    } catch (convErr: unknown) {
      logger.warn('getWorkspaceGeoTrafficLanguagesAction: conversion lookup degraded gracefully', {
        error: convErr instanceof Error ? convErr.message : String(convErr),
      });
    }

    return {
      success: true,
      data: aggregateGeoTrafficRows(clickRows, conversionRows),
    };
  } catch (err: unknown) {
    logger.warn('getWorkspaceGeoTrafficLanguagesAction: D1 geo lookup failed open', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { success: true, data: EMPTY_REPORT };
  }
}
