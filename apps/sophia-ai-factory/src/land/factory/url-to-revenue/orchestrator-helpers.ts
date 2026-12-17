/**
 * URL-to-Revenue Orchestration Helpers
 *
 * Layer: land/factory
 */

import { extractProductInfo } from '@/seed/factory/url-product-extractor';
import { sanitizeUntrustedResearchInput } from '@/seed/security/indirect-prompt-guard';
import { logger } from '@/seed/utils/logger-utility';
import type {
  URLToRevenueRequest,
  URLToRevenueVariant,
  Channel,
} from './types';
import { PRODUCTION_TECHNICAL_HOSTNAME } from '@/seed/domain';
import { extractSaasProofCard, type SaasProofCard } from './saas-proof-card-extractor';

export interface SafeProductMetadata {
  productTitle: string;
  productDescription: string;
  productImageUrl: string;
  productPrice: string;
  proofCard?: SaasProofCard;
}

export async function extractSafeProductMetadata(url: string): Promise<SafeProductMetadata> {
  try {
    const info = await extractProductInfo(url);
    return {
      productTitle: info.title,
      productDescription: info.description,
      productImageUrl: info.imageUrl,
      productPrice: info.price,
    };
  } catch (err) {
    logger.warn(
      '[url-to-revenue] Product extraction failed, continuing with empty metadata',
      {
        url,
        error: err instanceof Error ? err.message : String(err),
      },
    );
    return {
      productTitle: '',
      productDescription: '',
      productImageUrl: '',
      productPrice: '',
    };
  }
}

export async function extractProductMetadataWithProofCard(
  url: string,
): Promise<SafeProductMetadata> {
  try {
    const proofCard = await extractSaasProofCard(url);
    return {
      productTitle: proofCard.title,
      productDescription: proofCard.demoActionSteps.join(' '),
      productImageUrl: '',
      productPrice: proofCard.pricingSignals.join(', '),
      proofCard,
    };
  } catch (err) {
    logger.warn(
      '[url-to-revenue] Proof card extraction failed, falling back to product metadata extractor',
      {
        url,
        error: err instanceof Error ? err.message : String(err),
      },
    );
    return extractSafeProductMetadata(url);
  }
}

export function buildVariantSlots(
  locales: string[],
  channels: Channel[],
  variantsCount: number,
): URLToRevenueVariant[] {
  const variantSlots: URLToRevenueVariant[] = [];
  outer: for (const locale of locales) {
    for (const channel of channels) {
      if (variantSlots.length >= variantsCount) break outer;
      variantSlots.push({ locale, channel });
    }
  }
  return variantSlots;
}

export function buildVariantPrompt(
  req: URLToRevenueRequest,
  meta: SafeProductMetadata,
  proofCard?: SaasProofCard,
): string {
  const card = proofCard ?? meta.proofCard;
  const safeTitle = meta.productTitle
    ? sanitizeUntrustedResearchInput(meta.productTitle, 300).cleanText
    : '';
  const safeDesc = meta.productDescription
    ? sanitizeUntrustedResearchInput(meta.productDescription, 1000).cleanText
    : '';
  const safePrice = meta.productPrice
    ? sanitizeUntrustedResearchInput(meta.productPrice, 200).cleanText
    : '';
  return [
    safeTitle ? `Product: ${safeTitle}` : '',
    safeDesc ? `Description: ${safeDesc}` : '',
    safePrice ? `Price: ${safePrice}` : '',
    card && card.pricingSignals.length > 0
      ? `Pricing Signals: ${card.pricingSignals.join(' | ')}`
      : '',
    card && card.demoActionSteps.length > 0
      ? `Demo Steps:\n${card.demoActionSteps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`
      : '',
    card?.markdownSnippet
      ? `Product Proof Context:\n${sanitizeUntrustedResearchInput(card.markdownSnippet, 8192).wrappedContent}`
      : '',
    `Affiliate URL: ${req.url}`,
    req.trackingId
      ? `Tracking URL: https://track.${PRODUCTION_TECHNICAL_HOSTNAME}/r/${req.trackingId}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function dispatchVideoRequested(params: {
  jobId: string;
  tenantId: string;
  prompt: string;
  locale: string;
  channel: Channel;
  trackingLink?: string;
}): Promise<void> {
  // Deprecated 2026-05-17 (ADR 0007): the `url_revenue.video.requested` chain
  // depended on the `video_jobs` table which was never applied to prod D1.
  // The handler chain has been removed from Inngest serve registration.
  // URL-to-Revenue jobs are still persisted in `url_to_revenue_jobs`; video
  // generation is handled by HeyGen direct path (mission video:create).
  logger.warn(
    '[url-to-revenue] video dispatch deprecated — use HeyGen mission path',
    {
      jobId: params.jobId,
      locale: params.locale,
      channel: params.channel,
    },
  );
}
