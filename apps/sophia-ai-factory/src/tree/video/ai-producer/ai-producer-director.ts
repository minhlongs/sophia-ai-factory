/**
 * AI Producer Conversational Edit Director
 *
 * Clean-room natural-language VI & EN edit directive compiler + 4 quick
 * producer presets. Deterministically maps conversational studio instructions
 * into a structured `AiProducerExecutionPlan` with zero external LLM calls.
 *
 * Layer: tree (imports local sibling modules only)
 * @module tree/video/ai-producer/ai-producer-director
 */

import type { SpeechEnhanceProfileId } from './enhance-speech-mastering';
import type { VideoBrandTemplatePresetId } from './video-brand-template';

export const AI_PRODUCER_PRESET_IDS = [
  'raw_to_viral_polish',
  'saas_demo_split_conversion',
  'podcast_studio_authority',
  'fast_flash_coupon_drop',
] as const;

export type AiProducerPresetId = (typeof AI_PRODUCER_PRESET_IDS)[number];

export type AiProducerBrollDensity = 'standard_4beat' | 'motion_pro_i2v';
export type AiProducerCaptionStyle =
  | 'emerald_bounce'
  | 'gold_punch'
  | 'split_seam'
  | 'minimal_pill';
export type AiProducerTargetPack = 'single_9x16' | 'single_16x9' | 'waterfall_1long_3short';

export interface AiProducerDirectiveInput {
  readonly directiveText: string;
  readonly locale?: 'vi' | 'en';
  readonly defaultCoupon?: string | null;
  readonly speechEnhanceProfileOverride?: SpeechEnhanceProfileId;
  readonly brandTemplateIdOverride?: string;
}

export interface AiProducerExecutionPlan {
  readonly trimDeadAir: boolean;
  readonly maxPauseMs: number;
  readonly stripFillerWords: boolean;
  readonly speechEnhanceProfile: SpeechEnhanceProfileId;
  readonly brollDensity: AiProducerBrollDensity;
  readonly captionStyle: AiProducerCaptionStyle;
  readonly brandTemplateId: string;
  readonly lockedCoupon: string | null;
  readonly targetPack: AiProducerTargetPack;
  readonly summaryVi: string;
  readonly summaryEn: string;
}

export interface AiProducerPresetSpec {
  readonly id: AiProducerPresetId;
  readonly promptVi: string;
  readonly promptEn: string;
  readonly defaults: Omit<
    AiProducerExecutionPlan,
    'lockedCoupon' | 'summaryVi' | 'summaryEn' | 'brandTemplateId'
  > & { readonly brandTemplateId: VideoBrandTemplatePresetId };
}

export const AI_PRODUCER_PRESETS: Readonly<Record<AiProducerPresetId, AiProducerPresetSpec>> = {
  raw_to_viral_polish: {
    id: 'raw_to_viral_polish',
    promptVi:
      'Biến video thô thành bản đăng ngay: cắt bỏ ờ à, bật lọc âm phòng thu -14 LUFS, chèn B-Roll sống động và đóng phụ đề nổi bật.',
    promptEn:
      'Turn raw footage into a publish-ready viral cut: strip filler words, enable -14 LUFS studio speech mastering, insert motion B-roll, and burn emerald bounce captions.',
    defaults: {
      trimDeadAir: true,
      maxPauseMs: 320,
      stripFillerWords: true,
      speechEnhanceProfile: 'studio_podcast_warm',
      brollDensity: 'motion_pro_i2v',
      captionStyle: 'emerald_bounce',
      brandTemplateId: 'sophia_emerald_founder',
      targetPack: 'single_9x16',
    },
  },
  saas_demo_split_conversion: {
    id: 'saas_demo_split_conversion',
    promptVi:
      'Dựng video SaaS demo chia đôi màn hình chuyển đổi cao: chèn B-Roll bảng giá thật, lọc giọng phát sóng sắc nét và phụ đề đường cắt giữa.',
    promptEn:
      'Build a high-converting split-screen SaaS demo: insert live pricing B-roll, crisp broadcast speech clarity, and split-seam captions.',
    defaults: {
      trimDeadAir: true,
      maxPauseMs: 350,
      stripFillerWords: true,
      speechEnhanceProfile: 'crisp_broadcast_clarity',
      brollDensity: 'standard_4beat',
      captionStyle: 'split_seam',
      brandTemplateId: 'clean_saas_slate',
      targetPack: 'single_9x16',
    },
  },
  podcast_studio_authority: {
    id: 'podcast_studio_authority',
    promptVi:
      'Chuẩn hóa podcast chuyên gia 1 video dài + 3 video ngắn: giọng ấm phòng thu -14 LUFS, nhịp thở tự nhiên và thương hiệu vàng quyền uy.',
    promptEn:
      'Master an authority podcast waterfall pack (1 long + 3 shorts): warm studio -14 LUFS voice, natural cadence, and imperial gold brand template.',
    defaults: {
      trimDeadAir: true,
      maxPauseMs: 480,
      stripFillerWords: false,
      speechEnhanceProfile: 'studio_podcast_warm',
      brollDensity: 'standard_4beat',
      captionStyle: 'gold_punch',
      brandTemplateId: 'suntzu_imperial_gold',
      targetPack: 'waterfall_1long_3short',
    },
  },
  fast_flash_coupon_drop: {
    id: 'fast_flash_coupon_drop',
    promptVi:
      'Cắt gấp flash deal tốc độ cao: xóa khoảng lặng sâu, khử ồn quay điện thoại, B-Roll chuyển động và khóa mã ưu đãi chữ vàng.',
    promptEn:
      'Cut a fast flash coupon drop: aggressive dead-air trim, noisy phone audio rescue, motion B-roll, and gold punch promo badge.',
    defaults: {
      trimDeadAir: true,
      maxPauseMs: 220,
      stripFillerWords: true,
      speechEnhanceProfile: 'noisy_phone_rescue',
      brollDensity: 'motion_pro_i2v',
      captionStyle: 'gold_punch',
      brandTemplateId: 'creator_kinetic_bold',
      targetPack: 'single_9x16',
    },
  },
};

const COUPON_PREFIX_PATTERN =
  /(?:khóa mã|khoa ma|mã giảm giá|mã ưu đãi|\bmã|\block coupon|\bcoupon code|\bpromo code|\bcoupon|\bcode)(?:\s*[:#-]\s*|\s+)([A-Za-z0-9][A-Za-z0-9_-]{2,23})\b/gi;
const STANDALONE_COUPON_PATTERN = /\b([A-Z]{2,12}[0-9]{1,4})\b/;

const NON_COUPON_TOKENS = new Set([
  'LUFS',
  'BROLL',
  'SAAS',
  'I2V',
  'MP4',
  'WAV',
  '16X9',
  '9X16',
  'DROP',
  'CODE',
  'BADGE',
  'PROMO',
]);

function sanitizeCoupon(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleaned.length < 3 || cleaned.length > 24) return null;
  if (NON_COUPON_TOKENS.has(cleaned)) return null;
  return cleaned;
}

function isLikelyCouponToken(rawToken: string): boolean {
  // Accept all-uppercase tokens (e.g. SOPHIA) or mixed-case tokens with a digit (e.g. voice22),
  // while rejecting lowercase prose words like "coupon drop" or "promo badge".
  return /^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(rawToken) || (/[0-9]/.test(rawToken) && /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(rawToken));
}

function extractCouponFromDirective(text: string, defaultCoupon?: string | null): string | null {
  COUPON_PREFIX_PATTERN.lastIndex = 0;
  for (const match of text.matchAll(COUPON_PREFIX_PATTERN)) {
    const rawToken = match[1];
    if (!rawToken || !isLikelyCouponToken(rawToken)) continue;
    const candidate = sanitizeCoupon(rawToken);
    if (candidate) return candidate;
  }
  const standalone = STANDALONE_COUPON_PATTERN.exec(text);
  const standaloneCandidate = sanitizeCoupon(standalone?.[1]);
  if (standaloneCandidate) return standaloneCandidate;
  return sanitizeCoupon(defaultCoupon);
}

function detectPresetFromText(normalized: string): AiProducerPresetId {
  if (
    normalized === 'raw_to_viral_polish' ||
    normalized === 'saas_demo_split_conversion' ||
    normalized === 'podcast_studio_authority' ||
    normalized === 'fast_flash_coupon_drop'
  ) {
    return normalized;
  }
  if (/flash|coupon drop|cắt gấp|khuyến mãi nhanh|chốt đơn nhanh/.test(normalized)) {
    return 'fast_flash_coupon_drop';
  }
  if (/podcast|authority|chuyên gia|waterfall|1\s*video\s*dài|1\s*dài|1\s*long/.test(normalized)) {
    return 'podcast_studio_authority';
  }
  if (/saas|split|chia đôi|bảng giá|pricing|demo/.test(normalized)) {
    return 'saas_demo_split_conversion';
  }
  return 'raw_to_viral_polish';
}

function resolveSpeechProfile(
  normalized: string,
  fallback: SpeechEnhanceProfileId,
): SpeechEnhanceProfileId {
  if (/điện thoại|\bphone\b|\bnoisy\b|\brescue\b|khử ồn|(?:^|[\s,.;:!?])ồn(?:$|[\s,.;:!?])/.test(normalized)) {
    return 'noisy_phone_rescue';
  }
  if (/phát sóng|\bbroadcast\b|sắc nét|\bcrisp\b|\bclarity\b/.test(normalized)) {
    return 'crisp_broadcast_clarity';
  }
  if (/phòng thu|\bpodcast\b|\bstudio\b|\bwarm\b|-14\s*lufs|lọc âm|(?:^|[\s,.;:!?])ấm(?:$|[\s,.;:!?])/.test(normalized)) {
    return 'studio_podcast_warm';
  }
  return fallback;
}

function resolveCaptionStyle(
  normalized: string,
  fallback: AiProducerCaptionStyle,
): AiProducerCaptionStyle {
  if (/\bminimal\b|tối giản|\bpill\b/.test(normalized)) return 'minimal_pill';
  if (/\bsplit\b|chia đôi|\bseam\b|đường cắt giữa/.test(normalized)) return 'split_seam';
  if (/vàng|\bgold\b|\bimperial\b|\bpunch\b/.test(normalized)) return 'gold_punch';
  if (/nổi bật|\bemerald\b|\bbounce\b/.test(normalized)) return 'emerald_bounce';
  return fallback;
}

function resolveTargetPack(
  normalized: string,
  fallback: AiProducerTargetPack,
): AiProducerTargetPack {
  if (/waterfall|1\s*long|3\s*short|1\s*video\s*dài|1\s*dài|3\s*ngắn|đa định dạng/.test(normalized)) {
    return 'waterfall_1long_3short';
  }
  if (/16:9|16x9|youtube ngang|landscape|widescreen/.test(normalized)) {
    return 'single_16x9';
  }
  if (/9:16|9x16|shorts|reels|tiktok|dọc/.test(normalized)) {
    return 'single_9x16';
  }
  return fallback;
}

function resolveBrandTemplate(
  normalized: string,
  fallback: VideoBrandTemplatePresetId,
): VideoBrandTemplatePresetId {
  if (/\bsun\s*tzu\b|\bsuntzu\b|\bimperial\b|thương hiệu vàng/.test(normalized)) {
    return 'suntzu_imperial_gold';
  }
  if (/\bslate\b|\bsaas\b|\bclean\b/.test(normalized)) return 'clean_saas_slate';
  if (/\bkinetic\b|\bflash\b/.test(normalized)) return 'creator_kinetic_bold';
  if (/\bsophia\b|\bemerald\b|\bfounder\b/.test(normalized)) return 'sophia_emerald_founder';
  return fallback;
}

function buildSummaries(plan: Omit<AiProducerExecutionPlan, 'summaryVi' | 'summaryEn'>): {
  readonly summaryVi: string;
  readonly summaryEn: string;
} {
  const couponVi = plan.lockedCoupon ? ` • Khóa mã ${plan.lockedCoupon}` : '';
  const couponEn = plan.lockedCoupon ? ` • Locked coupon ${plan.lockedCoupon}` : '';
  const fillerVi = plan.stripFillerWords ? 'Cắt ờ/à' : 'Giữ nhịp tự nhiên';
  const fillerEn = plan.stripFillerWords ? 'Strip fillers' : 'Natural cadence';

  return {
    summaryVi: `${fillerVi} (pause ≤ ${plan.maxPauseMs}ms) • Lọc âm -14 LUFS (${plan.speechEnhanceProfile}) • B-Roll ${plan.brollDensity} • Phụ đề ${plan.captionStyle}${couponVi}`,
    summaryEn: `${fillerEn} (pause <= ${plan.maxPauseMs}ms) • -14 LUFS speech (${plan.speechEnhanceProfile}) • B-Roll ${plan.brollDensity} • Captions ${plan.captionStyle}${couponEn}`,
  };
}

/**
 * Compiles a natural-language VI/EN producer directive or quick preset key into
 * a deterministic `AiProducerExecutionPlan`.
 */
export function compileAiProducerDirective(
  input: AiProducerDirectiveInput,
): AiProducerExecutionPlan {
  const rawText = input.directiveText.trim();
  const normalized = rawText.toLowerCase();
  const presetId = detectPresetFromText(normalized);
  const base = AI_PRODUCER_PRESETS[presetId].defaults;

  const keepPauses = /giữ khoảng lặng|keep pause|no trim|không cắt khoảng lặng/.test(normalized);
  const trimDeadAir = keepPauses ? false : base.trimDeadAir;

  const stripFillerWords = /không cắt ờ|keep filler|preserve filler/.test(normalized)
    ? false
    : /ờ à|ừm|filler|cắt bỏ ờ|strip filler|xóa từ thừa/.test(normalized)
      ? true
      : base.stripFillerWords;

  const maxPauseMs = /\bfast\b|\baggressive\b|cắt gấp|tốc độ cao/.test(normalized)
    ? 220
    : /chậm|tự nhiên|\bnatural\b|\bpodcast\b/.test(normalized)
      ? 480
      : base.maxPauseMs;

  const brollDensity: AiProducerBrollDensity = /\bmotion\b|\bi2v\b|\bpro\b|chuyển động|sống động/.test(
    normalized,
  )
    ? 'motion_pro_i2v'
    : /4beat|bảng giá|\bpricing\b|\bstandard\b/.test(normalized)
      ? 'standard_4beat'
      : base.brollDensity;

  const speechEnhanceProfile =
    input.speechEnhanceProfileOverride ??
    resolveSpeechProfile(normalized, base.speechEnhanceProfile);
  const captionStyle = resolveCaptionStyle(normalized, base.captionStyle);
  const targetPack = resolveTargetPack(normalized, base.targetPack);
  const brandTemplateId =
    input.brandTemplateIdOverride?.trim() || resolveBrandTemplate(normalized, base.brandTemplateId);
  const lockedCoupon = extractCouponFromDirective(rawText, input.defaultCoupon);

  const core = {
    trimDeadAir,
    maxPauseMs,
    stripFillerWords,
    speechEnhanceProfile,
    brollDensity,
    captionStyle,
    brandTemplateId,
    lockedCoupon,
    targetPack,
  };

  const { summaryVi, summaryEn } = buildSummaries(core);
  return { ...core, summaryVi, summaryEn };
}
