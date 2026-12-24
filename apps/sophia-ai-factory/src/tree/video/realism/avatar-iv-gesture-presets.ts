/**
 * HeyGen Avatar IV UGC Gesture & Micro-Expression Presets
 *
 * Supplies natural conversational motion prompts and expressiveness levels
 * so Avatar IV looks avoid stiff, low-motion corporate posture ($0.00 extra cost).
 *
 * Layer: tree (reusable domain logic — zero external deps)
 * @module tree/video/realism/avatar-iv-gesture-presets
 */

export type HeyGenExpressiveness = 'low' | 'medium' | 'high';
export type AvatarIvPresetKey = 'ugc_hook' | 'product_demo' | 'story_trust' | 'cta_close';

export interface AvatarIvGestureConfig {
  motionPrompt: string;
  expressiveness: HeyGenExpressiveness;
  engineType: 'avatar_iv';
}

export const AVATAR_IV_GESTURE_PRESETS: Readonly<Record<AvatarIvPresetKey, AvatarIvGestureConfig>> = Object.freeze({
  ugc_hook: {
    motionPrompt:
      'Energetic candid creator speaking directly to phone camera, subtle head tilt, natural eyebrow lift on key words, relaxed open-palm hand gestures, warm authentic eye contact.',
    expressiveness: 'high',
    engineType: 'avatar_iv',
  },
  product_demo: {
    motionPrompt:
      'Confident reviewer explaining a product feature naturally, steady warm eye contact, gentle nodding, measured conversational hand gestures, relaxed shoulders.',
    expressiveness: 'medium',
    engineType: 'avatar_iv',
  },
  story_trust: {
    motionPrompt:
      'Sincere friend sharing personal experience on camera, slight lean-in, empathetic micro-expressions, natural blinking and breathing, calm understated hand movement.',
    expressiveness: 'medium',
    engineType: 'avatar_iv',
  },
  cta_close: {
    motionPrompt:
      'Upbeat creator wrapping up with a warm smile, slight encouraging nod, friendly open-hand gesture toward camera, genuine approachable energy.',
    expressiveness: 'high',
    engineType: 'avatar_iv',
  },
});

export function buildAvatarIvGestureConfig(
  preset: AvatarIvPresetKey = 'ugc_hook',
  overrides?: { motionPrompt?: string; expressiveness?: HeyGenExpressiveness },
): AvatarIvGestureConfig {
  const base = AVATAR_IV_GESTURE_PRESETS[preset];
  return {
    motionPrompt: overrides?.motionPrompt?.trim() || base.motionPrompt,
    expressiveness: overrides?.expressiveness ?? base.expressiveness,
    engineType: 'avatar_iv',
  };
}
