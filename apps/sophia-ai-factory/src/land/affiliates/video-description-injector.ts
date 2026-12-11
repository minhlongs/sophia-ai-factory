/**
 * Enrich a base video description with the user's affiliate links and
 * dual-market regulatory compliance disclosures (US FTC #ad, VN #QuảngCáo).
 * @module land/affiliates/video-description-injector
 */
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { resolveAudienceJurisdiction } from '@/tree/affiliates/audience-jurisdiction';
import {
  evaluateDistributionLegality,
  buildPublishDisclosure,
} from '@/tree/affiliates/distribution-compliance-gate';
import {
  buildShortlinkUrl,
  buildTrackedUrl,
  formatAffiliateFooter,
  rankAndPickAffiliateLinks,
  type AffiliateLinkForVideo,
  type AffiliateLinkRow,
} from './affiliate-url-formatter';

export { buildShortlinkUrl, buildTrackedUrl, formatAffiliateFooter, type AffiliateLinkForVideo };

export interface BuildVideoDescriptionInput {
  userId: string;
  baseBody?: string;
  videoTitle?: string;
  nicheHint?: string;
  maxLinks?: number;
  locale?: 'en' | 'vi';
  jurisdiction?: string | null;
  appOrigin?: string;
}

export interface VideoDescriptionResult {
  description: string;
  links: AffiliateLinkForVideo[];
  affiliateCount: number;
  appliedNicheBoost: boolean;
  affiliateDisclosureEmitted?: boolean;
}

const DEFAULT_MAX_LINKS = 3;

export async function buildVideoDescription(
  input: BuildVideoDescriptionInput,
): Promise<VideoDescriptionResult> {
  const maxLinks = Math.max(1, Math.min(input.maxLinks ?? DEFAULT_MAX_LINKS, 5));
  const baseBody = input.baseBody?.trim() ?? '';
  const niche = input.nicheHint?.trim().toLowerCase() ?? '';

  let rows: AffiliateLinkRow[] = [];
  try {
    const db = await getD1();
    if (db) {
      const result = await db
        .prepare(
          `SELECT al.code, al.sub_id, ao.title AS offer_title, ao.product_url, ao.niche
           FROM affiliate_links al
           INNER JOIN affiliate_offers ao ON ao.id = al.offer_id
           WHERE al.user_id = ?
           ORDER BY al.created_at DESC
           LIMIT 20`,
        )
        .bind(input.userId)
        .all<AffiliateLinkRow>();
      rows = result.results ?? [];
    }
  } catch (err) {
    logger.warn('[video-description-injector] affiliate fetch failed', toError(err), {
      userId: input.userId,
    });
  }

  const { picked, appliedNicheBoost } = rankAndPickAffiliateLinks(rows, niche, maxLinks);
  if (picked.length === 0) {
    return { description: baseBody, links: [], affiliateCount: 0, appliedNicheBoost: false, affiliateDisclosureEmitted: false };
  }

  const resolvedJurisdiction =
    input.jurisdiction !== undefined ? input.jurisdiction : await resolveAudienceJurisdiction(input.userId);
  const locale: 'en' | 'vi' = input.locale ?? (resolvedJurisdiction?.toUpperCase() === 'VN' ? 'vi' : 'en');

  const allowedLinks = picked.filter((link) => {
    const verdict = evaluateDistributionLegality({
      offerCategory: link.niche,
      offerName: link.offerTitle,
      jurisdiction: resolvedJurisdiction,
      hasAffiliateLink: true,
    });
    if (!verdict.allowed) {
      logger.warn('[video-description-injector] blocked affiliate link on compliance grounds', {
        userId: input.userId,
        code: link.code,
        reason: verdict.reason,
      });
    }
    return verdict.allowed;
  });

  if (allowedLinks.length === 0) {
    return { description: baseBody, links: [], affiliateCount: 0, appliedNicheBoost: false, affiliateDisclosureEmitted: false };
  }

  const primaryVerdict = evaluateDistributionLegality({
    offerCategory: allowedLinks[0].niche,
    offerName: allowedLinks[0].offerTitle,
    jurisdiction: resolvedJurisdiction,
    hasAffiliateLink: true,
  });
  const disclosure = buildPublishDisclosure(primaryVerdict, resolvedJurisdiction, locale);
  const description =
    baseBody + formatAffiliateFooter(allowedLinks, input.appOrigin) + (disclosure ? `\n\n${disclosure}` : '');

  return {
    description,
    links: allowedLinks,
    affiliateCount: allowedLinks.length,
    appliedNicheBoost,
    affiliateDisclosureEmitted: Boolean(disclosure),
  };
}
