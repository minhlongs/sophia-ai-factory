/**
 * 1-Click Video Brand Template Domain Schema & Presets
 *
 * Clean-room workspace brand identity configuration for Sophia AI Factory
 * short-form affiliate videos. Persisted via platform-config-repo with zero
 * SQL migrations.
 *
 * Layer: tree (imports seed/npm primitives only)
 * @module tree/video/ai-producer/video-brand-template
 */

import { z } from 'zod';

export const VIDEO_BRAND_FONT_FAMILIES = ['Google Sans Flex', 'JetBrains Mono'] as const;
export const VIDEO_BRAND_ACCENT_TOKENS = ['emerald', 'amber', 'indigo', 'sky'] as const;
export const VIDEO_BRAND_WATERMARK_POSITIONS = ['top_right', 'top_left', 'none'] as const;
export const VIDEO_BRAND_COUPON_STYLES = ['solid_pill', 'dashed_ticket'] as const;
export const VIDEO_BRAND_SPEAKER_GENDERS = ['male', 'female'] as const;

export const VIDEO_BRAND_TEMPLATE_PRESET_IDS = [
  'sophia_emerald_founder',
  'suntzu_imperial_gold',
  'clean_saas_slate',
  'creator_kinetic_bold',
] as const;

export type VideoBrandTemplatePresetId = (typeof VIDEO_BRAND_TEMPLATE_PRESET_IDS)[number];

export const VideoBrandTemplateSchema = z.object({
  templateId: z.string().trim().min(1).max(64),
  brandName: z.string().trim().min(1).max(64),
  fontFamily: z.enum(VIDEO_BRAND_FONT_FAMILIES),
  accentToken: z.enum(VIDEO_BRAND_ACCENT_TOKENS),
  watermarkPosition: z.enum(VIDEO_BRAND_WATERMARK_POSITIONS),
  couponBadgeStyle: z.enum(VIDEO_BRAND_COUPON_STYLES),
  defaultSpeakerGender: z.enum(VIDEO_BRAND_SPEAKER_GENDERS),
  defaultEnhanceSpeech: z.boolean(),
});

export type VideoBrandTemplate = z.infer<typeof VideoBrandTemplateSchema>;

export const VIDEO_BRAND_TEMPLATE_PRESETS: Readonly<
  Record<VideoBrandTemplatePresetId, VideoBrandTemplate>
> = {
  sophia_emerald_founder: {
    templateId: 'sophia_emerald_founder',
    brandName: 'Sophia Founder Studio',
    fontFamily: 'Google Sans Flex',
    accentToken: 'emerald',
    watermarkPosition: 'top_right',
    couponBadgeStyle: 'solid_pill',
    defaultSpeakerGender: 'female',
    defaultEnhanceSpeech: true,
  },
  suntzu_imperial_gold: {
    templateId: 'suntzu_imperial_gold',
    brandName: 'Sun Tzu Authority',
    fontFamily: 'Google Sans Flex',
    accentToken: 'amber',
    watermarkPosition: 'top_left',
    couponBadgeStyle: 'dashed_ticket',
    defaultSpeakerGender: 'male',
    defaultEnhanceSpeech: true,
  },
  clean_saas_slate: {
    templateId: 'clean_saas_slate',
    brandName: 'Clean SaaS Demo',
    fontFamily: 'JetBrains Mono',
    accentToken: 'indigo',
    watermarkPosition: 'top_right',
    couponBadgeStyle: 'solid_pill',
    defaultSpeakerGender: 'male',
    defaultEnhanceSpeech: true,
  },
  creator_kinetic_bold: {
    templateId: 'creator_kinetic_bold',
    brandName: 'Creator Kinetic Drop',
    fontFamily: 'Google Sans Flex',
    accentToken: 'sky',
    watermarkPosition: 'none',
    couponBadgeStyle: 'dashed_ticket',
    defaultSpeakerGender: 'female',
    defaultEnhanceSpeech: true,
  },
};

export const DEFAULT_VIDEO_BRAND_TEMPLATE: VideoBrandTemplate =
  VIDEO_BRAND_TEMPLATE_PRESETS.sophia_emerald_founder;

export function isVideoBrandTemplatePresetId(value: string): value is VideoBrandTemplatePresetId {
  return (VIDEO_BRAND_TEMPLATE_PRESET_IDS as readonly string[]).includes(value);
}

export function getVideoBrandTemplatePreset(
  presetId: VideoBrandTemplatePresetId,
): VideoBrandTemplate {
  return { ...VIDEO_BRAND_TEMPLATE_PRESETS[presetId] };
}

function pickEnumOrFallback<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickNonEmptyString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

/**
 * Normalizes any untrusted raw input (persisted JSON, partial form state, or
 * unknown payload) into a valid `VideoBrandTemplate`, falling back cleanly to
 * the matching built-in preset or `DEFAULT_VIDEO_BRAND_TEMPLATE`.
 */
export function normalizeVideoBrandTemplate(raw: unknown): VideoBrandTemplate {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VIDEO_BRAND_TEMPLATE };
  }

  const record = raw as Record<string, unknown>;
  const rawId = typeof record.templateId === 'string' ? record.templateId.trim() : '';
  const base = isVideoBrandTemplatePresetId(rawId)
    ? VIDEO_BRAND_TEMPLATE_PRESETS[rawId]
    : DEFAULT_VIDEO_BRAND_TEMPLATE;

  const candidate = {
    templateId: pickNonEmptyString(rawId, base.templateId, 64),
    brandName: pickNonEmptyString(record.brandName, base.brandName, 64),
    fontFamily: pickEnumOrFallback(record.fontFamily, VIDEO_BRAND_FONT_FAMILIES, base.fontFamily),
    accentToken: pickEnumOrFallback(record.accentToken, VIDEO_BRAND_ACCENT_TOKENS, base.accentToken),
    watermarkPosition: pickEnumOrFallback(
      record.watermarkPosition,
      VIDEO_BRAND_WATERMARK_POSITIONS,
      base.watermarkPosition,
    ),
    couponBadgeStyle: pickEnumOrFallback(
      record.couponBadgeStyle,
      VIDEO_BRAND_COUPON_STYLES,
      base.couponBadgeStyle,
    ),
    defaultSpeakerGender: pickEnumOrFallback(
      record.defaultSpeakerGender,
      VIDEO_BRAND_SPEAKER_GENDERS,
      base.defaultSpeakerGender,
    ),
    defaultEnhanceSpeech:
      typeof record.defaultEnhanceSpeech === 'boolean'
        ? record.defaultEnhanceSpeech
        : base.defaultEnhanceSpeech,
  };

  const parsed = VideoBrandTemplateSchema.safeParse(candidate);
  return parsed.success ? parsed.data : { ...DEFAULT_VIDEO_BRAND_TEMPLATE };
}
