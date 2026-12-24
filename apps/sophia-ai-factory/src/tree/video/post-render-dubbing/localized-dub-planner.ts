/**
 * Pure Domain Planner: 1-Click Post-Render AI Video Dubbing (12 Global Buyer Markets)
 *
 * Deduplicates target markets (1..4 per batch), mints deterministic market-isolated
 * attribution subIds, locks creator voice gender & KOL persona descriptor, and computes
 * transparent 1-Key FAL_KEY BYOK cost estimates (NO_FAKE_REVENUE = true).
 *
 * Layer: tree (imports seed only)
 * @module tree/video/post-render-dubbing/localized-dub-planner
 */

import { listBlueprintsByNiche } from '@/seed/config/video-blueprints';
import {
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  isGlobalVideoLocale,
  type GlobalVideoLanguageSpec,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { failure, success, type Result } from '@/seed/types/result';

export const MAX_DUB_BATCH_MARKETS = 4;

/** Transparent unit BYOK cost estimates on Sophia 1-Key FAL_KEY (USD/market). */
export const ESTIMATED_DUB_BYOK_COST_USD: Readonly<Record<DubBrollMode, number>> = {
  standard_4beat: 0.38,
  motion_pro_i2v: 0.75,
};

export type DubSpeakerGender = 'male' | 'female';
export type DubBrollMode = 'standard_4beat' | 'motion_pro_i2v';
export type DubNiche = 'saas_global' | 'crypto_global';

export interface LocalizedDubBatchInput {
  readonly basePlanId: string;
  readonly productName: string;
  readonly productUrl: string;
  readonly niche: DubNiche;
  readonly affiliateCode: string;
  readonly vanityCoupon?: string | null;
  readonly sourceLocale: GlobalVideoLocale;
  readonly targetLocales: readonly GlobalVideoLocale[];
  readonly allowSourceRedub?: boolean;
  readonly speakerGender?: DubSpeakerGender;
  readonly personaId?: string;
  readonly brollMode?: DubBrollMode;
  readonly blueprintId?: string;
}

export interface LocalizedDubMarketSlot {
  readonly targetLocale: GlobalVideoLocale;
  readonly languageSpec: GlobalVideoLanguageSpec;
  readonly subId: string;
  readonly campaignLocale: 'vi' | 'en';
  readonly speakerGender: DubSpeakerGender;
  readonly kolVoiceDescriptor: string;
  readonly minimaxLanguageBoost: string;
  readonly whisperLanguageCode: GlobalVideoLocale;
  readonly personaId?: string;
  readonly brollMode: DubBrollMode;
  readonly estimatedByokCostUsd: number;
}

export interface LocalizedDubBatchPlan {
  readonly basePlanId: string;
  readonly cleanBaseSubId: string;
  readonly sourceLocale: GlobalVideoLocale;
  readonly blueprintId: string;
  readonly slots: readonly LocalizedDubMarketSlot[];
  readonly skippedLocales: readonly GlobalVideoLocale[];
  readonly totalEstimatedByokCostUsd: number;
  readonly costModel: 'byok_fal_1key_estimate';
}

export type LocalizedDubPlannerErrorCode =
  | 'INVALID_BASE_PLAN'
  | 'INVALID_PRODUCT'
  | 'UNSAFE_PRODUCT_URL'
  | 'MISSING_AFFILIATE_CODE'
  | 'NO_TARGET_MARKETS'
  | 'TOO_MANY_TARGET_MARKETS';

export interface LocalizedDubPlannerError {
  readonly code: LocalizedDubPlannerErrorCode;
  readonly message: string;
}

export function sanitizeBaseSubId(basePlanId: string): string {
  const cleaned = basePlanId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_{2,}/g, '_')
    .slice(0, 40);
  return cleaned || 'campaign';
}

function roundUsd(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function buildLocalizedDubBatchPlan(
  input: LocalizedDubBatchInput,
): Result<LocalizedDubBatchPlan, LocalizedDubPlannerError> {
  const basePlanId = input.basePlanId.trim();
  if (!basePlanId) {
    return failure({
      code: 'INVALID_BASE_PLAN',
      message: 'A valid basePlanId is required to plan localized video dubbing.',
    });
  }

  const productName = input.productName.trim();
  if (!productName) {
    return failure({
      code: 'INVALID_PRODUCT',
      message: 'Product name is required for localized video dubbing.',
    });
  }

  if (!isSafePublicHttpsUrl(input.productUrl)) {
    return failure({
      code: 'UNSAFE_PRODUCT_URL',
      message: 'Product URL must be a safe public https:// URL.',
    });
  }

  const affiliateCode = input.affiliateCode.trim();
  if (!affiliateCode || affiliateCode.toLowerCase() === 'sophia_partner') {
    return failure({
      code: 'MISSING_AFFILIATE_CODE',
      message: 'A creator-owned BYOK affiliateCode is required for localized dubbing.',
    });
  }

  const seen = new Set<GlobalVideoLocale>();
  const selectedLocales: GlobalVideoLocale[] = [];
  const skippedLocales: GlobalVideoLocale[] = [];

  for (const rawLocale of input.targetLocales) {
    if (!isGlobalVideoLocale(rawLocale)) continue;
    if (seen.has(rawLocale)) continue;
    seen.add(rawLocale);
    if (!input.allowSourceRedub && rawLocale === input.sourceLocale) {
      skippedLocales.push(rawLocale);
      continue;
    }
    selectedLocales.push(rawLocale);
  }

  if (selectedLocales.length === 0) {
    return failure({
      code: 'NO_TARGET_MARKETS',
      message: 'Select at least 1 target buyer market to dub.',
    });
  }

  if (selectedLocales.length > MAX_DUB_BATCH_MARKETS) {
    return failure({
      code: 'TOO_MANY_TARGET_MARKETS',
      message: `Maximum ${MAX_DUB_BATCH_MARKETS} target markets allowed per 1-Click dubbing batch.`,
    });
  }

  const cleanBaseSubId = sanitizeBaseSubId(basePlanId);
  const speakerGender: DubSpeakerGender = input.speakerGender ?? 'female';
  const brollMode: DubBrollMode = input.brollMode ?? 'standard_4beat';
  const unitCostUsd = ESTIMATED_DUB_BYOK_COST_USD[brollMode];
  const personaId = input.personaId?.trim() || undefined;
  const blueprintId =
    input.blueprintId?.trim() ||
    listBlueprintsByNiche(input.niche)[0]?.id ||
    'saas-demo-review-60s';

  const slots: LocalizedDubMarketSlot[] = selectedLocales.map((targetLocale) => {
    const languageSpec = GLOBAL_VIDEO_LANGUAGE_SPECS[targetLocale];
    return {
      targetLocale,
      languageSpec,
      subId: `${cleanBaseSubId}_dub_${targetLocale}`,
      campaignLocale: targetLocale === 'vi' ? 'vi' : 'en',
      speakerGender,
      kolVoiceDescriptor: languageSpec.kolRegionalDescriptor[speakerGender],
      minimaxLanguageBoost: languageSpec.minimaxLanguageBoost,
      whisperLanguageCode: languageSpec.whisperLanguageCode,
      ...(personaId ? { personaId } : {}),
      brollMode,
      estimatedByokCostUsd: unitCostUsd,
    };
  });

  return success({
    basePlanId,
    cleanBaseSubId,
    sourceLocale: input.sourceLocale,
    blueprintId,
    slots,
    skippedLocales,
    totalEstimatedByokCostUsd: roundUsd(slots.length * unitCostUsd),
    costModel: 'byok_fal_1key_estimate',
  });
}
