/**
 * Dual-Read Markdown projection endpoint (/api/aeo/markdown).
 * Serves clean, verified Markdown for any public surface when negotiated via
 * Accept: text/markdown or .md suffix rewrites, including Programmatic GEO Hub
 * routes (`/review`, `/compare`, `/best`, `/deals`) and read-only D1 TCO
 * scenarios (`/s/[scenarioId]`).
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { getDefaultPublicOrigin } from '@/seed/domain';
import {
  isNonNegotiableAeoPath,
  normalizeAeoLocale,
  resolveAeoPayloadFromPath,
  serializePageToMarkdown,
  tryResolveGeoAffiliateMarkdownFromPath,
} from '@/tree/aeo';
import { formatUsdFromCents } from '@/tree/affiliate/geo-landing/geo-roi-calculator';
import { mapScenarioRow, type B2bSavedScenarioRecord, type RawScenarioRow } from '@/forest/b2b-vault';

const SCENARIO_PATH_RE = /^(?:\/?(vi|en))?\/s\/([A-Za-z0-9_-]{6,64})(?:\.md)?\/?$/i;

function notFoundPlainResponse(message: string): NextResponse {
  return new NextResponse(message, {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

function markdownResponse(
  markdown: string,
  surface: string,
  locale: 'vi' | 'en',
  cacheControl: string,
  robotsTag = 'all',
): NextResponse {
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Vary': 'Accept, Accept-Language',
      'Cache-Control': cacheControl,
      'X-Robots-Tag': robotsTag,
      'X-AEO-Surface': surface,
      'X-AEO-Locale': locale,
    },
  });
}

async function readSavedScenarioReadOnly(scenarioId: string): Promise<B2bSavedScenarioRecord | null> {
  try {
    const db = await getD1();
    if (!db) return null;
    const row = await db
      .prepare('SELECT * FROM b2b_saved_scenarios WHERE scenario_id = ? LIMIT 1')
      .bind(scenarioId)
      .first<RawScenarioRow>();
    return row ? mapScenarioRow(row) : null;
  } catch {
    return null;
  }
}

function buildSavedScenarioMarkdown(
  scenario: B2bSavedScenarioRecord,
  locale: 'vi' | 'en',
): string {
  const origin = getDefaultPublicOrigin().replace(/\/+$/, '');
  const canonicalUrl = `${origin}/${locale}/s/${encodeURIComponent(scenario.scenarioId)}`;
  const spend = formatUsdFromCents(scenario.estimatedSpendCents);
  const savings = formatUsdFromCents(scenario.estimatedSavingsCents);
  const breakEven = scenario.breakEvenDays !== null ? `${scenario.breakEvenDays}d` : '—';

  if (locale === 'vi') {
    return [
      `# Kịch Bản TCO B2B SaaS Đã Lưu: ${scenario.slug} (\`${scenario.scenarioId}\`)`,
      '',
      `- **URL chính thức:** ${canonicalUrl}`,
      `- **Slug công cụ / so sánh:** \`${scenario.slug}\` (${scenario.mode})`,
      `- **Số ghế nhóm (Team Seats):** ${scenario.teamSeats}`,
      `- **Sản lượng hàng tháng (Monthly Units):** ${scenario.monthlyUnits}`,
      `- **Chi phí SaaS ước tính / tháng (USD):** ${spend}`,
      `- **Tiết kiệm ròng ước tính / tháng (USD):** ${savings}`,
      `- **Số ngày hòa vốn ước tính:** ${breakEven}`,
      `- **Phân hạng nhu cầu (Lead Tier):** \`${scenario.leadTier}\` (score: ${scenario.leadScore})`,
      `- **Thời điểm lưu:** ${scenario.createdAt}`,
      '',
    ].join('\n');
  }

  return [
    `# Saved B2B SaaS TCO Scenario: ${scenario.slug} (\`${scenario.scenarioId}\`)`,
    '',
    `- **Canonical URL:** ${canonicalUrl}`,
    `- **Tool / Comparison Slug:** \`${scenario.slug}\` (${scenario.mode})`,
    `- **Team Seats:** ${scenario.teamSeats}`,
    `- **Monthly Units:** ${scenario.monthlyUnits}`,
    `- **Estimated Monthly Spend (USD):** ${spend}`,
    `- **Estimated Monthly Savings (USD):** ${savings}`,
    `- **Estimated Break-Even Days:** ${breakEven}`,
    `- **Lead Tier:** \`${scenario.leadTier}\` (score: ${scenario.leadScore})`,
    `- **Saved At:** ${scenario.createdAt}`,
    '',
  ].join('\n');
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const rawPath = searchParams.get('path') ?? searchParams.get('slug') ?? '/';
  const rawLocale = searchParams.get('locale');

  if (isNonNegotiableAeoPath(rawPath)) {
    return notFoundPlainResponse('Not Found: Non-public route does not expose public AEO Markdown.');
  }

  const scenarioMatch = SCENARIO_PATH_RE.exec(rawPath.trim());
  if (scenarioMatch) {
    const scenarioLocale = normalizeAeoLocale(
      scenarioMatch[1]?.toLowerCase() ?? rawLocale?.toLowerCase(),
    );
    const scenarioId = scenarioMatch[2]!;
    const scenario = await readSavedScenarioReadOnly(scenarioId);
    if (!scenario) {
      return notFoundPlainResponse('Not Found: Saved B2B TCO scenario does not exist.');
    }
    return markdownResponse(
      buildSavedScenarioMarkdown(scenario, scenarioLocale),
      'b2b-saved-scenario',
      scenarioLocale,
      'private, no-store',
      'noindex, nofollow',
    );
  }

  const geoResult = tryResolveGeoAffiliateMarkdownFromPath(rawPath, rawLocale);
  if (geoResult) {
    if (geoResult.kind === 'not_found') {
      return notFoundPlainResponse('Not Found: Unknown GEO affiliate hub slug.');
    }
    return markdownResponse(
      geoResult.markdown,
      geoResult.surface,
      geoResult.locale,
      'public, s-maxage=3600, stale-while-revalidate=86400',
    );
  }

  const payload = resolveAeoPayloadFromPath(rawPath, rawLocale);
  const markdown = serializePageToMarkdown(payload);
  return markdownResponse(
    markdown,
    payload.surface,
    payload.locale,
    'public, s-maxage=3600, stale-while-revalidate=86400',
  );
}
