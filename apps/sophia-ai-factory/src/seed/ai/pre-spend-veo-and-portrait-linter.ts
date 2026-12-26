/**
 * Pre-Spend Anti-Plastic Flux Portrait & Silent Veo/Wan B-Roll Linter
 *
 * Pure synchronous (<5ms, $0.00) pre-spend prompt guard in the `seed` layer:
 * 1. Strips waxy "AI plastic skin" trigger buzzwords from Flux KOL portrait prompts
 *    and deterministically injects missing photographic realism anchors (`>= 85/100`).
 * 2. Rewrites motion-freezing tripod clauses & multi-room morphing hazards in silent
 *    Veo 3.1 / Wan 2.2 B-roll prompts, flags reference-asset overload (`> 3`), and
 *    enforces `No dialogue, ambient room sound only, Music: None.` + anti-text guards.
 *
 * Layer: seed (zero tree/forest/land imports)
 * @module seed/ai/pre-spend-veo-and-portrait-linter
 */

export const PRE_SPEND_LINT_PASS_THRESHOLD = 85;
export const VEO_MAX_STABLE_REFERENCE_ASSETS = 3;

export const DEFAULT_CONTINUITY_KEY_LIGHT_DIRECTION =
  'directional soft 5400K window key light from camera left with natural background shadow falloff';

export type PortraitRealismAnchorId =
  | 'key_light_falloff'
  | 'natural_asymmetry'
  | 'skin_micro_texture'
  | 'fabric_micro_detail'
  | 'single_subject_isolation';

export interface PortraitPromptLintInput {
  readonly prompt: string;
  readonly continuityLock?: {
    readonly keyLightDirection?: string;
  };
}

export interface PortraitPromptLintResult {
  readonly upgradedPrompt: string;
  readonly strippedPlasticTriggers: readonly string[];
  readonly injectedAnchors: readonly PortraitRealismAnchorId[];
  readonly initialScore100: number;
  readonly finalScore100: number;
  readonly passed: boolean;
}

export interface SilentBrollPromptLintInput {
  readonly prompt: string;
  readonly referenceAssetCount?: number;
}

export interface SilentBrollPromptLintResult {
  readonly upgradedPrompt: string;
  readonly rewrittenClauses: readonly string[];
  readonly continuityHazards: readonly string[];
  readonly referenceOverloadWarning: boolean;
  readonly initialScore100: number;
  readonly finalScore100: number;
  readonly passed: boolean;
}

interface TriggerRule {
  readonly label: string;
  readonly pattern: RegExp;
}

interface RewriteRule {
  readonly label: string;
  readonly pattern: RegExp;
  readonly replacement: string;
}

const PLASTIC_SKIN_TRIGGER_RULES: readonly TriggerRule[] = [
  { label: 'photorealistic perfection', pattern: /\bphotorealistic\s+perfection\b/gi },
  { label: 'trending on artstation', pattern: /\btrending\s+on\s+artstation\b/gi },
  { label: 'ultra realistic', pattern: /\bultra[\s-]+realistic\b/gi },
  { label: 'hyperrealistic', pattern: /\bhyper[\s-]?realistic\b/gi },
  { label: 'flawless skin', pattern: /\bflawless\s+skin\b/gi },
  { label: 'smooth skin', pattern: /\bsmooth\s+skin\b/gi },
  { label: 'glowing skin', pattern: /\bglowing\s+skin\b/gi },
  { label: 'octane render', pattern: /\boctane\s+render\b/gi },
  { label: 'unreal engine', pattern: /\bunreal\s+engine\b/gi },
  { label: 'best quality', pattern: /\bbest\s+quality\b/gi },
  { label: '4k uhd', pattern: /\b4k\s+uhd\b/gi },
  { label: 'masterpiece', pattern: /\bmasterpiece\b/gi },
  { label: 'airbrushed', pattern: /\bairbrushed\b/gi },
  { label: 'flawless', pattern: /\bflawless\b/gi },
  { label: '8k', pattern: /\b8k\b/gi },
  { label: 'cgi', pattern: /\bcgi\b/gi },
];

interface PortraitAnchorRule {
  readonly id: PortraitRealismAnchorId;
  readonly detect: RegExp;
  readonly resolveText: (keyLightOverride?: string) => string;
}

const PORTRAIT_REALISM_ANCHORS: readonly PortraitAnchorRule[] = [
  {
    id: 'key_light_falloff',
    detect:
      /\b5400k\b|\bwindow\s+key\s+light\b|\bcamera\s+left\b[^.]*\bshadow\s+falloff\b|\bkey\s+light\b[^.]*\bfalloff\b/i,
    resolveText: (keyLightOverride) =>
      keyLightOverride?.trim() || DEFAULT_CONTINUITY_KEY_LIGHT_DIRECTION,
  },
  {
    id: 'natural_asymmetry',
    detect: /\bhead[\s-]+tilt\s+asymmetry\b|\bnatural\s+asymmetry\b|\bcandid\s+posture\b/i,
    resolveText: () => 'subtle natural head-tilt asymmetry and relaxed candid posture',
  },
  {
    id: 'skin_micro_texture',
    detect: /\bskin\s+pores\b|\bmatte\s+shadow\s+grain\b|\bskin\s+micro[\s-]?texture\b/i,
    resolveText: () => 'visible natural skin pores and fine matte shadow grain',
  },
  {
    id: 'fabric_micro_detail',
    detect: /\bcotton\s+fabric\s+weave\b|\bfabric\s+weave\b|\bfabric\s+micro[\s-]?detail\b/i,
    resolveText: () => 'matte lived-in cotton fabric weave',
  },
  {
    id: 'single_subject_isolation',
    detect: /\bsingle\s+centered\s+creator\s+subject\b|\bzero\s+secondary\s+background\s+faces\b/i,
    resolveText: () =>
      'single centered creator subject, zero secondary background faces, strictly NO on-screen text, NO watermarks',
  },
];

const MOTION_FREEZE_REWRITE_RULES: readonly RewriteRule[] = [
  {
    label: 'locked tripod',
    pattern: /\blocked\s+tripod\b/gi,
    replacement: 'steady camera with subtle natural micro-parallax',
  },
  {
    label: 'static tripod',
    pattern: /\bstatic\s+tripod\b/gi,
    replacement: 'steady camera with subtle natural micro-parallax',
  },
  {
    label: 'completely frozen camera',
    pattern: /\bcompletely\s+frozen\s+camera\b/gi,
    replacement: 'steady camera with subtle natural micro-parallax',
  },
];

const CONTINUITY_HAZARD_REWRITE_RULES: readonly RewriteRule[] = [
  {
    label: 'walks through doorway',
    pattern: /\bwalks\s+through\s+(?:a\s+|the\s+)?doorway\b/gi,
    replacement: 'moves naturally within the same continuous room',
  },
  {
    label: 'enters another room',
    pattern: /\benters\s+another\s+room\b/gi,
    replacement: 'shifts framing within the same continuous space',
  },
  {
    label: 'cuts to another scene',
    pattern: /\bcuts\s+to\s+another\s+scene\b/gi,
    replacement: 'maintains a single continuous shot in the same space',
  },
  {
    label: 'transitions into',
    pattern: /\btransitions\s+into\b/gi,
    replacement: 'holds smoothly within the same continuous space of',
  },
];

const SILENT_AUDIO_ISOLATION_TAIL = 'No dialogue, ambient room sound only, Music: None.';
const ANTI_TEXT_WATERMARK_TAIL = 'strictly NO on-screen text, NO subtitles, NO watermarks';

const SILENT_AUDIO_DETECT = /\bno\s+dialogue\b[^.]*\bambient\s+room\s+sound\s+only\b[^.]*\bmusic:\s*none\b/i;
const ANTI_TEXT_DETECT = /\bno\s+on-screen\s+text\b[^.]*\bno\s+subtitles\b[^.]*\bno\s+watermarks\b/i;

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function cleanPromptPunctuation(text: string): string {
  return text
    .replace(/[\r\n\t\u0000-\u001F]+/g, ' ')
    .replace(/\s*,\s*(?:,\s*)+/g, ', ')
    .replace(/\s*,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '');
}

/**
 * Strips plastic-skin trigger buzzwords from a Flux KOL portrait prompt and
 * deterministically injects any missing photographic realism anchors.
 */
export function lintAndUpgradePortraitPrompt(
  input: PortraitPromptLintInput,
): PortraitPromptLintResult {
  const strippedPlasticTriggers: string[] = [];
  let working = input.prompt;

  for (const rule of PLASTIC_SKIN_TRIGGER_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(working)) {
      strippedPlasticTriggers.push(rule.label);
      rule.pattern.lastIndex = 0;
      working = working.replace(rule.pattern, ' ');
    }
    rule.pattern.lastIndex = 0;
  }

  working = cleanPromptPunctuation(working);
  const keyLightOverride = input.continuityLock?.keyLightDirection?.trim();
  const workingLower = working.toLowerCase();

  const injectedAnchors: PortraitRealismAnchorId[] = [];
  const anchorTextsToAppend: string[] = [];

  for (const anchor of PORTRAIT_REALISM_ANCHORS) {
    const hasCustomKeyLight =
      anchor.id === 'key_light_falloff' &&
      Boolean(keyLightOverride) &&
      workingLower.includes(keyLightOverride!.toLowerCase());
    if (!hasCustomKeyLight && !anchor.detect.test(working)) {
      injectedAnchors.push(anchor.id);
      anchorTextsToAppend.push(anchor.resolveText(keyLightOverride));
    }
  }

  const initialScore100 = clampScore(
    100 - strippedPlasticTriggers.length * 10 - injectedAnchors.length * 12,
  );

  const normalizedBase = working.replace(/\.+$/g, '').trim();
  const upgradedPrompt =
    anchorTextsToAppend.length > 0
      ? normalizedBase
        ? `${normalizedBase}, ${anchorTextsToAppend.join(', ')}`
        : anchorTextsToAppend.join(', ')
      : working;

  const finalScore100 = clampScore(normalizedBase ? 100 : 90);

  return {
    upgradedPrompt,
    strippedPlasticTriggers,
    injectedAnchors,
    initialScore100,
    finalScore100,
    passed: finalScore100 >= PRE_SPEND_LINT_PASS_THRESHOLD,
  };
}

function applyRewriteRules(
  text: string,
  rules: readonly RewriteRule[],
  rewrittenClauses: string[],
  matchedLabels?: string[],
): string {
  let working = text;
  for (const rule of rules) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(working)) {
      matchedLabels?.push(rule.label);
      rewrittenClauses.push(`${rule.label} -> ${rule.replacement}`);
      rule.pattern.lastIndex = 0;
      working = working.replace(rule.pattern, rule.replacement);
    }
    rule.pattern.lastIndex = 0;
  }
  return working;
}

/**
 * Lints and upgrades silent Veo 3.1 / Wan 2.2 B-roll prompts to prevent static-frame
 * freezes, multi-room morphing hazards, reference-asset overload, and phantom speech.
 */
export function lintAndUpgradeSilentBrollPrompt(
  input: SilentBrollPromptLintInput,
): SilentBrollPromptLintResult {
  const rewrittenClauses: string[] = [];
  const continuityHazards: string[] = [];
  let working = cleanPromptPunctuation(input.prompt);

  working = applyRewriteRules(working, MOTION_FREEZE_REWRITE_RULES, rewrittenClauses);
  working = applyRewriteRules(
    working,
    CONTINUITY_HAZARD_REWRITE_RULES,
    rewrittenClauses,
    continuityHazards,
  );

  const referenceOverloadWarning = (input.referenceAssetCount ?? 0) > VEO_MAX_STABLE_REFERENCE_ASSETS;
  const missingSilentTail = !SILENT_AUDIO_DETECT.test(working);
  const missingAntiTextTail = !ANTI_TEXT_DETECT.test(working);

  const initialScore100 = clampScore(
    100 -
      rewrittenClauses.length * 18 -
      (missingSilentTail ? 18 : 0) -
      (missingAntiTextTail ? 14 : 0) -
      (referenceOverloadWarning ? 10 : 0),
  );

  const tails: string[] = [];
  if (missingSilentTail) tails.push(SILENT_AUDIO_ISOLATION_TAIL);
  if (missingAntiTextTail) tails.push(ANTI_TEXT_WATERMARK_TAIL);

  let upgradedPrompt = cleanPromptPunctuation(working);
  if (tails.length > 0) {
    const separator = upgradedPrompt
      ? /[.!?]$/.test(upgradedPrompt)
        ? ' '
        : '. '
      : '';
    upgradedPrompt = `${upgradedPrompt}${separator}${tails.join(' ')}`;
  }

  const finalScore100 = clampScore(100 - (referenceOverloadWarning ? 10 : 0));

  return {
    upgradedPrompt,
    rewrittenClauses,
    continuityHazards,
    referenceOverloadWarning,
    initialScore100,
    finalScore100,
    passed: finalScore100 >= PRE_SPEND_LINT_PASS_THRESHOLD,
  };
}
