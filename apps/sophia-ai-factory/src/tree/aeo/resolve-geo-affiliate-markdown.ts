/**
 * Resolves Programmatic GEO Affiliate Hub routes (`/review/[slug]`, `/compare/[slug]`,
 * `/best/[category]`, `/deals/[niche]`) into Dual-Read Markdown for `/api/aeo/markdown`.
 *
 * Layer: tree/aeo (imports seed & sibling tree/affiliate only).
 * @module tree/aeo/resolve-geo-affiliate-markdown
 */

import type { AeoLocale } from '@/seed/aeo';
import {
  GEO_BEST_CATEGORY_SLUGS,
  GEO_DEALS_NICHE_SLUGS,
  buildBestCategoryMarkdown,
  buildComparisonMarkdown,
  buildDealsNicheMarkdown,
  buildReviewMarkdown,
  resolveGeoBestCategoryPage,
  resolveGeoComparisonPage,
  resolveGeoDealsNichePage,
  resolveGeoReviewPage,
  sanitizeGeoSlug,
} from '@/tree/affiliate/geo-landing';
import { CURATED_COMPARISONS } from '@/tree/affiliate/geo-landing/geo-affiliate-curated-comparisons';
import { getCuratedSaasProgramBySlug } from '@/tree/affiliate/offers/curated-saas-directory';
import { normalizeAeoLocale } from './resolve-aeo-route';

export type GeoAffiliateAeoSurface = 'geo-review' | 'geo-compare' | 'geo-best' | 'geo-deals';

export type GeoAffiliateMarkdownResolution =
  | {
      readonly kind: 'matched';
      readonly markdown: string;
      readonly surface: GeoAffiliateAeoSurface;
      readonly locale: AeoLocale;
    }
  | {
      readonly kind: 'not_found';
      readonly surface: GeoAffiliateAeoSurface;
      readonly locale: AeoLocale;
    };

const KNOWN_BEST_CATEGORIES = new Set<string>(GEO_BEST_CATEGORY_SLUGS);
const KNOWN_DEALS_NICHES = new Set<string>(GEO_DEALS_NICHE_SLUGS);

function isKnownComparisonSlug(cleanSlug: string): boolean {
  if (!cleanSlug) return false;
  if (Object.hasOwn(CURATED_COMPARISONS, cleanSlug)) return true;
  if (!cleanSlug.includes('-vs-')) return false;
  const parts = cleanSlug.split('-vs-').filter(Boolean);
  if (parts.length !== 2 || parts[0] === parts[1]) return false;
  return Boolean(
    getCuratedSaasProgramBySlug(parts[0]!) && getCuratedSaasProgramBySlug(parts[1]!),
  );
}

function resolveReviewMarkdown(cleanSlug: string, locale: AeoLocale): GeoAffiliateMarkdownResolution {
  if (!cleanSlug || !getCuratedSaasProgramBySlug(cleanSlug)) {
    return { kind: 'not_found', surface: 'geo-review', locale };
  }
  const model = resolveGeoReviewPage(cleanSlug, { locale });
  return { kind: 'matched', markdown: buildReviewMarkdown(model), surface: 'geo-review', locale };
}

function resolveCompareMarkdown(cleanSlug: string, locale: AeoLocale): GeoAffiliateMarkdownResolution {
  if (!isKnownComparisonSlug(cleanSlug)) {
    return { kind: 'not_found', surface: 'geo-compare', locale };
  }
  const model = resolveGeoComparisonPage(cleanSlug, { locale });
  return {
    kind: 'matched',
    markdown: buildComparisonMarkdown(model),
    surface: 'geo-compare',
    locale,
  };
}

function resolveBestMarkdown(cleanSlug: string, locale: AeoLocale): GeoAffiliateMarkdownResolution {
  if (!cleanSlug || !KNOWN_BEST_CATEGORIES.has(cleanSlug)) {
    return { kind: 'not_found', surface: 'geo-best', locale };
  }
  const model = resolveGeoBestCategoryPage(cleanSlug, { locale });
  return {
    kind: 'matched',
    markdown: buildBestCategoryMarkdown(model),
    surface: 'geo-best',
    locale,
  };
}

function resolveDealsMarkdown(cleanSlug: string, locale: AeoLocale): GeoAffiliateMarkdownResolution {
  if (!cleanSlug || !KNOWN_DEALS_NICHES.has(cleanSlug)) {
    return { kind: 'not_found', surface: 'geo-deals', locale };
  }
  const model = resolveGeoDealsNichePage(cleanSlug, { locale });
  return {
    kind: 'matched',
    markdown: buildDealsNicheMarkdown(model),
    surface: 'geo-deals',
    locale,
  };
}

export function tryResolveGeoAffiliateMarkdownFromPath(
  rawPath: string,
  explicitLocale?: string | null,
): GeoAffiliateMarkdownResolution | null {
  const cleaned = rawPath.replace(/\.md$/i, '').replace(/^\/+|\/+$/g, '');
  const segments = cleaned ? cleaned.split('/') : [];

  let locale: AeoLocale = normalizeAeoLocale(explicitLocale?.toLowerCase());
  let routeSegments = segments;
  const firstSegment = segments[0]?.toLowerCase();
  if (firstSegment === 'vi' || firstSegment === 'en') {
    locale = firstSegment;
    routeSegments = segments.slice(1);
  }

  const head = (routeSegments[0] ?? '').toLowerCase();
  const surfaceMap: Readonly<Record<string, GeoAffiliateAeoSurface>> = {
    review: 'geo-review',
    compare: 'geo-compare',
    best: 'geo-best',
    deals: 'geo-deals',
  };
  const surface = surfaceMap[head];
  if (!surface) return null;

  if (routeSegments.length !== 2) {
    return { kind: 'not_found', surface, locale };
  }

  const cleanSlug = sanitizeGeoSlug(routeSegments[1] ?? '');
  if (head === 'review') return resolveReviewMarkdown(cleanSlug, locale);
  if (head === 'compare') return resolveCompareMarkdown(cleanSlug, locale);
  if (head === 'best') return resolveBestMarkdown(cleanSlug, locale);
  return resolveDealsMarkdown(cleanSlug, locale);
}
