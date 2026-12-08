/**
 * 10-Niche Affiliate Video Blueprint Registry & FTC Disclosure Guard
 *
 * Fail-closed Zod validation at module load guarantees every registered blueprint
 * satisfies beat timing, platform pacing (YouTube Shorts, TikTok, Instagram Reels),
 * and mandatory FTC #ad disclosure invariants.
 *
 * Layer: tree (domain reusable logic)
 * @module tree/video/blueprints/affiliate-blueprint-registry
 */

import { success, failure, type Result } from '@/seed/types/result';
import {
  AFFILIATE_NICHE_IDS,
  AffiliateVideoBlueprintSchema,
  FTC_AD_TAG_PATTERN,
  type AffiliateNicheId,
  type AffiliateVideoBlueprint,
  type PlatformPacingSpec,
  type ShortFormPlatform,
} from './affiliate-blueprint-schema';
import { TECH_AND_LIFESTYLE_BLUEPRINTS } from './catalog-tech-lifestyle';
import { WELLNESS_AND_CONSUMER_BLUEPRINTS } from './catalog-wellness-consumer';

export interface BlueprintValidationError {
  code: 'INVALID_BLUEPRINT' | 'FTC_DISCLOSURE_MISSING';
  message: string;
  issues: string[];
}

const RAW_CATALOG: readonly AffiliateVideoBlueprint[] = [
  ...TECH_AND_LIFESTYLE_BLUEPRINTS,
  ...WELLNESS_AND_CONSUMER_BLUEPRINTS,
];

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

const VALIDATED_BLUEPRINTS: readonly AffiliateVideoBlueprint[] = Object.freeze(
  RAW_CATALOG.map((bp) => deepFreeze(AffiliateVideoBlueprintSchema.parse(bp))),
);

const BLUEPRINT_BY_ID = new Map<string, AffiliateVideoBlueprint>(
  VALIDATED_BLUEPRINTS.map((bp) => [bp.id, bp]),
);

/**
 * List all validated short-form affiliate video blueprints (>= 10 niches).
 */
export function listAffiliateBlueprints(): readonly AffiliateVideoBlueprint[] {
  return VALIDATED_BLUEPRINTS;
}

/**
 * Return the list of all covered affiliate niche IDs.
 */
export function listCoveredAffiliateNiches(): readonly AffiliateNicheId[] {
  return AFFILIATE_NICHE_IDS;
}

/**
 * Lookup a single affiliate video blueprint by its unique ID.
 */
export function getAffiliateBlueprintById(id: string): AffiliateVideoBlueprint | undefined {
  return BLUEPRINT_BY_ID.get(id.trim());
}

/**
 * Return all affiliate video blueprints matching a specific niche.
 */
export function getAffiliateBlueprintsByNiche(
  niche: AffiliateNicheId,
): readonly AffiliateVideoBlueprint[] {
  return VALIDATED_BLUEPRINTS.filter((bp) => bp.niche === niche);
}

/**
 * Resolve target platform pacing metadata (YouTube Shorts, TikTok, or Instagram Reels)
 * for a given blueprint ID.
 */
export function getPlatformPacing(
  blueprintId: string,
  platform: ShortFormPlatform,
): PlatformPacingSpec | undefined {
  const bp = getAffiliateBlueprintById(blueprintId);
  if (!bp) return undefined;
  return bp.platformPacing.find((spec) => spec.platform === platform);
}

/**
 * Enforce mandatory FTC #ad disclosure on any affiliate video caption.
 * Idempotently appends `#ad` + primary secondary disclosure tag if missing.
 */
export function enforceFtcDisclosure(
  caption: string,
  blueprint: AffiliateVideoBlueprint,
): string {
  const trimmed = caption.trim();
  if (!trimmed) {
    const overlay = blueprint.ftcDisclosure.onScreenOverlay;
    return FTC_AD_TAG_PATTERN.test(overlay)
      ? overlay
      : `${overlay} ${blueprint.ftcDisclosure.primaryTag}`;
  }
  if (FTC_AD_TAG_PATTERN.test(trimmed)) {
    return trimmed;
  }
  const secondary = blueprint.ftcDisclosure.secondaryTags[0] ?? '#affiliate';
  return `${trimmed} ${blueprint.ftcDisclosure.primaryTag} ${secondary}`;
}

/**
 * Verify whether a rendered caption or script satisfies the mandatory FTC #ad guard.
 */
export function assertFtcDisclosureCompliance(
  caption: string,
): Result<{ compliant: true; tag: '#ad' }, BlueprintValidationError> {
  if (!FTC_AD_TAG_PATTERN.test(caption.trim())) {
    return failure({
      code: 'FTC_DISCLOSURE_MISSING',
      message: 'Affiliate video caption must include an explicit FTC #ad disclosure tag',
      issues: ['Missing standalone #ad disclosure token'],
    });
  }
  return success({ compliant: true, tag: '#ad' });
}

/**
 * Validate an arbitrary custom/user-submitted affiliate video blueprint against
 * the strict Zod schema and mandatory FTC #ad disclosure guard.
 */
export function validateCustomAffiliateBlueprint(
  raw: unknown,
): Result<AffiliateVideoBlueprint, BlueprintValidationError> {
  const parsed = AffiliateVideoBlueprintSchema.safeParse(raw);
  if (!parsed.success) {
    return failure({
      code: 'INVALID_BLUEPRINT',
      message: 'Affiliate video blueprint failed schema or FTC compliance validation',
      issues: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    });
  }
  return success(parsed.data);
}
