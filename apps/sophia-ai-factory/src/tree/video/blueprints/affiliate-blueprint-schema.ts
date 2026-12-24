/**
 * Affiliate Video Blueprint Schema & FTC Compliance Contracts
 *
 * Strictly typed, Zod-validated short-form affiliate video script/hook blueprint
 * contracts for >= 10 proven affiliate niches with mandatory FTC #ad disclosure
 * enforcement and platform pacing metadata (YouTube Shorts, TikTok, Instagram Reels).
 *
 * Layer: tree (domain reusable logic)
 * @module tree/video/blueprints/affiliate-blueprint-schema
 */

import { z } from 'zod';

export const AFFILIATE_NICHE_IDS = [
  'ai_saas_tools',
  'consumer_tech',
  'health_wellness',
  'beauty_skincare',
  'home_kitchen',
  'personal_finance',
  'fitness_gear',
  'travel_edc',
  'pet_care',
  'online_education',
] as const;

export const AffiliateNicheIdSchema = z.enum(AFFILIATE_NICHE_IDS);
export type AffiliateNicheId = z.infer<typeof AffiliateNicheIdSchema>;

export const SHORT_FORM_PLATFORMS = [
  'youtube_shorts',
  'tiktok',
  'instagram_reels',
] as const;

export const ShortFormPlatformSchema = z.enum(SHORT_FORM_PLATFORMS);
export type ShortFormPlatform = z.infer<typeof ShortFormPlatformSchema>;

export const AffiliateHookStyleSchema = z.enum([
  'PROBLEM_AGITATION_SOLUTION',
  'SIDE_BY_SIDE_DEMO',
  'MYTH_BUSTING_PROOF',
  'BEFORE_AFTER_TRANSFORM',
  'COST_SAVINGS_BREAKDOWN',
  'TOP_3_COMPARISON',
]);
export type AffiliateHookStyle = z.infer<typeof AffiliateHookStyleSchema>;

export const PlatformPacingSpecSchema = z.object({
  platform: ShortFormPlatformSchema,
  idealDurationSec: z.number().int().min(15).max(90),
  maxDurationSec: z.number().int().min(30).max(180),
  hookWindowSec: z.number().min(1.5).max(5),
  cutIntervalSec: z.number().min(1).max(6),
  aspectRatio: z.literal('9:16'),
  captionsRequired: z.literal(true),
  recommendedCtaPlacement: z.enum(['pinned_comment', 'bio_link', 'caption_link']),
}).refine((spec) => spec.idealDurationSec <= spec.maxDurationSec, {
  message: 'idealDurationSec must be <= maxDurationSec',
});

export type PlatformPacingSpec = z.infer<typeof PlatformPacingSpecSchema>;

export const FTC_AD_TAG_PATTERN = /(^|[\s(|[])#ad([\s)|\].,!?]|$)/i;
const FTC_SPOKEN_DISCLOSURE_PATTERN = /\b(ad|affiliate|partner|commission|sponsored|disclosure)\b/i;

export const FtcDisclosureSpecSchema = z.object({
  required: z.literal(true),
  primaryTag: z.literal('#ad'),
  secondaryTags: z.array(z.enum(['#affiliate', '#sponsored', '#commissionsearned'])).min(1),
  spokenCue: z.string().trim().min(12).regex(
    FTC_SPOKEN_DISCLOSURE_PATTERN,
    'FTC spokenCue must explicitly disclose ad/affiliate/partner sponsorship',
  ),
  onScreenOverlay: z.string().trim().min(6).regex(
    FTC_AD_TAG_PATTERN,
    'FTC onScreenOverlay must include an explicit standalone #ad disclosure token',
  ),
  placement: z.enum(['first_3_seconds', 'persistent_banner', 'both']),
});

export function buildShortFormPacing(
  shortsSec: number,
  tiktokSec: number,
  reelsSec: number,
  hookWindowSec = 2.5,
  cutIntervalSec = 2.5,
): PlatformPacingSpec[] {
  return [
    { platform: 'youtube_shorts', idealDurationSec: shortsSec, maxDurationSec: 60, hookWindowSec, cutIntervalSec, aspectRatio: '9:16', captionsRequired: true, recommendedCtaPlacement: 'pinned_comment' },
    { platform: 'tiktok', idealDurationSec: tiktokSec, maxDurationSec: 90, hookWindowSec: Math.max(1.5, Number((hookWindowSec - 0.5).toFixed(1))), cutIntervalSec: Math.max(1.5, Number((cutIntervalSec - 0.5).toFixed(1))), aspectRatio: '9:16', captionsRequired: true, recommendedCtaPlacement: 'bio_link' },
    { platform: 'instagram_reels', idealDurationSec: reelsSec, maxDurationSec: 90, hookWindowSec, cutIntervalSec, aspectRatio: '9:16', captionsRequired: true, recommendedCtaPlacement: 'caption_link' },
  ];
}

export type FtcDisclosureSpec = z.infer<typeof FtcDisclosureSpecSchema>;

export const AffiliateScriptBeatSchema = z.object({
  beatIndex: z.number().int().min(0),
  label: z.enum(['hook', 'problem', 'demo_proof', 'offer_cta']),
  startSec: z.number().min(0),
  endSec: z.number().positive(),
  scriptTemplate: z.string().trim().min(10),
  visualDirection: z.string().trim().min(8),
  onScreenText: z.string().trim().min(3),
}).refine((beat) => beat.endSec > beat.startSec, {
  message: 'Beat endSec must be greater than startSec',
});

export type AffiliateScriptBeat = z.infer<typeof AffiliateScriptBeatSchema>;

export const AffiliateVideoBlueprintSchema = z.object({
  id: z.string().trim().min(3).regex(/^[a-z0-9_]+$/),
  niche: AffiliateNicheIdSchema,
  nicheLabel: z.string().trim().min(3),
  title: z.string().trim().min(5),
  targetAudience: z.string().trim().min(5),
  hookStyle: AffiliateHookStyleSchema,
  hookTemplates: z.array(z.string().trim().min(10)).min(2),
  defaultDurationSec: z.number().int().min(15).max(90),
  beats: z.array(AffiliateScriptBeatSchema).min(4),
  ftcDisclosure: FtcDisclosureSpecSchema,
  defaultCaptionTemplate: z.string().trim().min(15),
  platformPacing: z.array(PlatformPacingSpecSchema).length(3),
  affiliateNetworks: z.array(z.string().trim().min(2)).min(1),
}).superRefine((bp, ctx) => {
  // 1. Enforce mandatory #ad disclosure in defaultCaptionTemplate
  if (!FTC_AD_TAG_PATTERN.test(bp.defaultCaptionTemplate)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['defaultCaptionTemplate'],
      message: 'defaultCaptionTemplate must contain explicit FTC #ad disclosure tag',
    });
  }

  // 2. Enforce all 3 short-form platforms are represented exactly once
  const platforms = new Set(bp.platformPacing.map((p) => p.platform));
  for (const requiredPlatform of SHORT_FORM_PLATFORMS) {
    if (!platforms.has(requiredPlatform)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['platformPacing'],
        message: `Missing required platform pacing metadata for ${requiredPlatform}`,
      });
    }
  }

  // 3. Enforce monotonic, non-overlapping beat timings within defaultDurationSec
  let prevEnd = 0;
  for (let i = 0; i < bp.beats.length; i++) {
    const beat = bp.beats[i];
    if (beat.beatIndex !== i) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['beats', i, 'beatIndex'],
        message: `Expected beatIndex ${i}, received ${beat.beatIndex}`,
      });
    }
    if (beat.startSec < prevEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['beats', i, 'startSec'],
        message: `Beat ${i} overlaps previous beat (startSec ${beat.startSec} < ${prevEnd})`,
      });
    }
    if (beat.endSec > bp.defaultDurationSec) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['beats', i, 'endSec'],
        message: `Beat ${i} exceeds defaultDurationSec (${beat.endSec} > ${bp.defaultDurationSec})`,
      });
    }
    prevEnd = beat.endSec;
  }
});

export type AffiliateVideoBlueprint = z.infer<typeof AffiliateVideoBlueprintSchema>;
