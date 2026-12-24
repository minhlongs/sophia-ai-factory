/**
 * Video Persona & Localized Voice Resolver
 *
 * Connects audience demographics (or MAB feedback) with localized voice profiles
 * and avatar archetypes. Pure and deterministic.
 *
 * Layer: tree (domain-reusable)
 * @module tree/audience/persona-gender-resolver
 */

import type { Gender } from '@/seed/voices/preset-catalog/types';
import type { RegionalDialect } from '@/seed/types/cultural-adaptation-dialect-subtitle';
import { resolveDialectVoice } from '@/seed/voices/profiles/profile-resolver';
import type { LocalizedVoiceProfile } from '@/seed/voices/profiles/types';

export type VideoAvatarStyle =
  | 'executive_expert'
  | 'energetic_reviewer'
  | 'technical_analyst';

export interface ResolveVideoPersonaInput {
  niche: 'crypto_global' | 'saas_global' | 'ecommerce_vn' | string;
  dialect?: RegionalDialect;
  genders?: Partial<Record<'male' | 'female' | 'other', number>>;
  mabPreferredGender?: Gender;
}

export interface ResolvedVideoPersona {
  gender: Gender;
  voiceProfile: LocalizedVoiceProfile;
  avatarStyle: VideoAvatarStyle;
  explanation: string;
}

/**
 * Resolves default dialect when none is explicitly specified.
 */
function resolveDefaultDialect(niche: string): RegionalDialect {
  if (niche === 'ecommerce_vn' || niche.endsWith('_vn')) {
    return 'vi-VN-bac';
  }
  return 'en-US';
}

/**
 * Derives avatar archetype according to niche characteristics.
 */
function resolveAvatarStyle(niche: string): VideoAvatarStyle {
  if (niche === 'crypto_global' || niche.includes('crypto')) {
    return 'technical_analyst';
  }
  if (niche === 'ecommerce_vn' || niche.includes('ecommerce')) {
    return 'energetic_reviewer';
  }
  return 'executive_expert';
}

/**
 * Resolves the optimal gender from demographics, MAB signal, or domain prior.
 */
function resolveGenderAndReason(
  niche: string,
  genders?: Partial<Record<'male' | 'female' | 'other', number>>,
  mabPreferredGender?: Gender,
): { gender: Gender; reason: string } {
  if (mabPreferredGender) {
    return {
      gender: mabPreferredGender,
      reason: `MAB optimization converged to ${mabPreferredGender} persona based on real EPC/CTR.`,
    };
  }

  if (genders) {
    const maleShare = genders.male ?? 0;
    const femaleShare = genders.female ?? 0;
    if (maleShare > femaleShare + 0.1) {
      return {
        gender: 'male',
        reason: `Demographics skew male (${(maleShare * 100).toFixed(0)}% vs ${(femaleShare * 100).toFixed(0)}%).`,
      };
    }
    if (femaleShare > maleShare + 0.1) {
      return {
        gender: 'female',
        reason: `Demographics skew female (${(femaleShare * 100).toFixed(0)}% vs ${(maleShare * 100).toFixed(0)}%).`,
      };
    }
  }

  if (niche === 'crypto_global' || niche.includes('crypto')) {
    return {
      gender: 'male',
      reason: 'Domain baseline for global crypto audiences defaults to male persona.',
    };
  }
  if (niche === 'ecommerce_vn' || niche.includes('ecommerce')) {
    return {
      gender: 'female',
      reason: 'Domain baseline for VN social commerce defaults to female reviewer persona.',
    };
  }

  return {
    gender: 'female',
    reason: 'Domain baseline for B2B SaaS onboarding defaults to friendly female persona.',
  };
}

/**
 * Pure resolver linking audience distribution to localized voice profile & avatar.
 */
export function resolveVideoPersona(input: ResolveVideoPersonaInput): ResolvedVideoPersona {
  const { niche, genders, mabPreferredGender } = input;
  const dialect = input.dialect ?? resolveDefaultDialect(niche);
  const { gender, reason } = resolveGenderAndReason(niche, genders, mabPreferredGender);

  const voiceGender: 'male' | 'female' = gender === 'male' ? 'male' : 'female';
  const voiceProfile = resolveDialectVoice(dialect, voiceGender);
  const avatarStyle = resolveAvatarStyle(niche);

  const explanation = `${reason} Selected ${gender} voice (${voiceProfile.displayName} / ${dialect}) and ${avatarStyle} archetype.`;

  return {
    gender,
    voiceProfile,
    avatarStyle,
    explanation,
  };
}

const FEMALE_PERSONA_TOKENS = new Set([
  'sophia', 'linh', 'mai', 'lan', 'huong', 'hương', 'thao', 'thảo', 'trang',
  'ngoc', 'ngọc', 'vy', 'sarah', 'rachel', 'emma', 'olivia', 'chloe', 'elena',
  'anna', 'maria', 'lily', 'grace', 'hannah', 'female', 'woman', 'girl',
  'nu', 'nữ', 'chi', 'chị', 'ms', 'mrs',
]);

const MALE_PERSONA_TOKENS = new Set([
  'alex', 'minh', 'long', 'nam', 'hung', 'hùng', 'duc', 'đức', 'tuan', 'tuấn',
  'hoang', 'hoàng', 'huy', 'khoa', 'khanh', 'khánh', 'david', 'marcus', 'brian',
  'james', 'michael', 'daniel', 'john', 'kevin', 'ryan', 'ethan', 'lucas',
  'male', 'man', 'boy', 'anh', 'mr',
]);

/**
 * Infers speaker gender from persona metadata (explicit toneRules.gender first,
 * then Unicode-safe name/slug token matching).
 */
export function inferGenderFromPersonaMetadata(params: {
  displayName?: string | null;
  slug?: string | null;
  toneRules?: Record<string, unknown> | null;
}): 'male' | 'female' | undefined {
  const explicitToneGender = params.toneRules?.gender;
  if (explicitToneGender === 'male' || explicitToneGender === 'female') {
    return explicitToneGender;
  }

  const haystack = `${params.displayName ?? ''} ${params.slug ?? ''}`
    .normalize('NFC')
    .trim()
    .toLowerCase();
  if (!haystack) return undefined;

  const tokens = haystack
    .split(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/i)
    .filter(Boolean);

  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i] === 'anh' && (tokens[i + 1] === 'thu' || tokens[i + 1] === 'thư')) {
      return 'female';
    }
    if (FEMALE_PERSONA_TOKENS.has(tokens[i]!)) {
      return 'female';
    }
  }
  for (const token of tokens) {
    if (MALE_PERSONA_TOKENS.has(token)) {
      return 'male';
    }
  }
  return undefined;
}

/**
 * Deterministic single source of truth for campaign speaker gender shared
 * between voiceover synthesis and KOL talking-head portrait generation.
 */
export function resolveLockedCampaignSpeakerGender(params: {
  niche: string;
  explicitGender?: 'male' | 'female';
  personaDisplayName?: string | null;
  personaSlug?: string | null;
  personaToneRules?: Record<string, unknown> | null;
}): 'male' | 'female' {
  if (params.explicitGender) {
    return params.explicitGender;
  }
  const inferred = inferGenderFromPersonaMetadata({
    displayName: params.personaDisplayName,
    slug: params.personaSlug,
    toneRules: params.personaToneRules,
  });
  if (inferred) {
    return inferred;
  }
  return resolveVideoPersona({ niche: params.niche }).gender === 'male' ? 'male' : 'female';
}
