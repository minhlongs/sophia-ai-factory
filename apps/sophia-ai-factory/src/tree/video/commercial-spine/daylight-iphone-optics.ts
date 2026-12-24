/**
 * Authentic Daylight iPhone 16 Pro Creator Optics & 4-Archetype Documentary B-Roll
 *
 * Eliminates dark-room purple/indigo neon clichés and repetitive mechanical keyboard
 * hands by cycling across 4 distinct natural-daylight (5400K) non-face documentary
 * shot archetypes while enforcing `NO_SILENT_SPEAKER_FACE` on every B-Roll prompt.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/commercial-spine/daylight-iphone-optics
 */

export type DeAiDocumentaryShotArchetype =
  | 'pov_daylight_desk_friction'
  | 'over_shoulder_bright_workspace'
  | 'handheld_smartphone_gesture'
  | 'architectural_daylight_broll';

export type DeAiVisualTheme = 'daylight_authentic' | 'cyber_dark';

export interface BuildDiverseDaylightBrollParams {
  readonly productName: string;
  readonly actionSummary: string;
  readonly beatIndex: number;
  readonly archetype?: DeAiDocumentaryShotArchetype;
  readonly visualTheme?: DeAiVisualTheme;
}

export const RECOMMENDED_DEAI_FLUX_MODEL = 'fal-ai/flux/dev' as const;
export const ULTRA_LOW_BUDGET_FLUX_MODEL = 'fal-ai/flux/schnell' as const;
export const ULTRA_LOW_BUDGET_FLUX_THRESHOLD_CENTS = 100 as const;

export const MODERN_TECH_UGC_PORTRAIT_PROMPT =
  'Vertical 9:16 eye-level iPhone 16 Pro 24mm f/1.78 handheld UGC portrait of a relatable 28-year-old tech creator in a bright natural-daylight home office near a sunlit window (5400K natural white balance), lived-in background depth with matte desk and subtle indoor plant, authentic skin pores and natural micro-imperfections, subtle organic CMOS sensor grain, zero neon LEDs, strictly no on-screen text or watermarks.';

export const DEAI_DOCUMENTARY_SHOT_ARCHETYPES: readonly DeAiDocumentaryShotArchetype[] = [
  'pov_daylight_desk_friction',
  'over_shoulder_bright_workspace',
  'handheld_smartphone_gesture',
  'architectural_daylight_broll',
] as const;

export const ANTI_FACE_GUARDRAIL_CLAUSE =
  'strictly NO human face, NO portrait, NO talking head, NO person looking at camera, strictly NO readable screen text, NO garbled screen text, NO laptop screen facing camera, NO paper notebooks, and NO analog clocks';

const DEFAULT_VISUAL_CONCEPT_CUE = 'high-focus modern digital creator studio workflow';

const VISUAL_CONCEPT_CUES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:voice|audio|podcast|mic(?:rophone)?|speech|dub(?:bing)?|vocal|sound|narration|clon(?:e|ing))\b/i, 'studio audio production and vocal mastering craft'],
  [/\b(?:video|edit(?:ing)?|timeline|clip|reel|short|cinema|film|footage|b-?roll|render|motion)\b/i, 'cinematic short-form video production workflow'],
  [/\b(?:design|photo|visual|creative|aesthetic|color|grade|lighting|studio|brand)\b/i, 'precision digital creative studio direction'],
  [/\b(?:affiliate|revenue|sales|growth|marketing|funnel|campaign|conversion|roi|commerce|payout)\b/i, 'modern digital creator business studio operations'],
  [/\b(?:code|coding|dev(?:elop(?:er|ment)?)?|pull\s+request|deploy|sprint|triage|engineer|software|automat(?:e|ion)|workflow|productivity)\b/i, 'high-focus modern digital creator studio workflow'],
];

const NON_ASCII_RE = /[^\x00-\x7F]/;
const URL_OR_DOMAIN_RE = /(?:https?:\/\/\S+|www\.\S+|\b[\w-]+\.(?:com|io|ai|app|vn|net|org|co|dev)\b)/gi;
const QUOTED_PHRASE_RE = /(?:"[^"]*"|[“”][^“”]*[“”]|(?<!\w)'[^']*'(?!\w)|[‘’][^‘’]*[‘’])/g;
const NUMERIC_OR_PRICE_RE = /(?:[$€£₫]\s*\d[\d.,]*|\b\d[\d.,]*\s*(?:%|usd|vnd|usdt|k|m|b)?\b)/gi;

const POSITIVE_FACE_VIOLATION_PATTERNS: readonly RegExp[] = [
  /\bhuman\s+face\b/i, /\bportrait\b/i, /\btalking\s+head\b/i, /\bselfie\b/i,
  /\bpresenter\b/i, /\bspeaker(?:'s)?\s+face\b/i, /\bperson\s+looking\s+at\s+camera\b/i,
  /\b(?:man|woman)\s+crossing\s+arms\b/i,
];

const NEGATIVE_GUARDRAIL_REQUIRED_PATTERN = /\bno\s+human\s+face\b/i;

const NEGATED_CLAUSE_PATTERN =
  /\b(?:strictly\s+)?(?:no|without|never|avoid)\s+(?:a\s+|any\s+)?(?:human\s+face|portrait|talking\s+head|selfie|presenter|speaker(?:'s)?\s+face|person\s+looking\s+at\s+camera|garbled\s+screen\s+text)(?:\s*,?\s*(?:and\s+)?(?:no\s+)?(?:human\s+face|portrait|talking\s+head|selfie|presenter|speaker(?:'s)?\s+face|person\s+looking\s+at\s+camera|garbled\s+screen\s+text))*/gi;

const ARCHETYPE_SCENE_PROMPTS: Readonly<Record<DeAiDocumentaryShotArchetype, string>> = {
  pov_daylight_desk_friction:
    'Macro 45-degree cinema shot of a sleek anodized aluminum creator desk with a studio condenser podcast microphone on a boom arm, tactile mechanical macro pad, and warm sunlit window bokeh, shallow f/1.8 depth of field, screen turned away out of frame, shot on iPhone 16 Pro 24mm f/1.78, subtle organic CMOS sensor grain',
  over_shoulder_bright_workspace:
    'Over-the-shoulder shallow-DOF creator studio shot showing tactile fingers on a matte aluminum trackpad and studio audio interface knob with soft 5400K daylight rim light and creamy background bokeh, NO head, NO mouth, NO readable monitor text, subtle organic CMOS sensor grain',
  handheld_smartphone_gesture:
    'Crisp macro side-profile shot of wireless studio headphones resting beside a sleek metallic audio wave controller and warm espresso glass on a sunlit studio desk with organic handheld micro-parallax, NO blank phone back, subtle organic CMOS sensor grain',
  architectural_daylight_broll:
    'Architectural modern creator production studio detail with acoustic wood slats, warm tungsten-daylight practical key light, and minimalist brushed-metal hardware silhouette in shallow depth of field, subtle organic film grain',
};

const THEME_LIGHTING_CLAUSE: Readonly<Record<DeAiVisualTheme, string>> = {
  daylight_authentic:
    'bright natural morning window light (5400K natural white balance), zero neon LEDs',
  cyber_dark:
    'soft evening desk lamp practical lighting with neutral matte slate tones, crisp natural exposure',
};

/**
 * Selects the recommended Flux image generation model based on remaining budget.
 * Uses `fal-ai/flux/dev` by default; falls back to `fal-ai/flux/schnell` only under 100c.
 */
export function selectDeAiFluxModel(
  budgetCents?: number,
): typeof RECOMMENDED_DEAI_FLUX_MODEL | typeof ULTRA_LOW_BUDGET_FLUX_MODEL {
  if (
    typeof budgetCents === 'number' &&
    Number.isFinite(budgetCents) &&
    budgetCents < ULTRA_LOW_BUDGET_FLUX_THRESHOLD_CENTS
  ) {
    return ULTRA_LOW_BUDGET_FLUX_MODEL;
  }
  return RECOMMENDED_DEAI_FLUX_MODEL;
}

export function scrubFaceTerms(text: string): string {
  let cleaned = text;
  for (const pattern of POSITIVE_FACE_VIOLATION_PATTERNS) {
    cleaned = cleaned.replace(new RegExp(pattern.source, 'gi'), 'daylight workspace');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Strips non-ASCII / Vietnamese diacritic clauses, quoted phrases, URLs, numbers/prices,
 * and brand/UI strings, mapping workflow concepts to clean purely visual English
 * cinematography cues so Flux never hallucinates garbled screen text.
 */
export function sanitizeVisualConceptForImagePrompt(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') {
    return DEFAULT_VISUAL_CONCEPT_CUE;
  }

  const asciiClauses = rawText
    .replace(URL_OR_DOMAIN_RE, ' ')
    .replace(QUOTED_PHRASE_RE, ' ')
    .replace(NUMERIC_OR_PRICE_RE, ' ')
    .split(/[.!?;:\n,]+/)
    .filter((clause) => !NON_ASCII_RE.test(clause))
    .join(' ');

  const cleaned = scrubFaceTerms(asciiClauses);
  if (!cleaned) {
    return DEFAULT_VISUAL_CONCEPT_CUE;
  }

  for (const [pattern, cue] of VISUAL_CONCEPT_CUES) {
    if (pattern.test(cleaned)) {
      return cue;
    }
  }

  return DEFAULT_VISUAL_CONCEPT_CUE;
}

/**
 * Validates that a silent B-Roll prompt (`generate_audio: false`) never depicts
 * a human face, portrait, or talking head, and explicitly carries anti-face guardrails.
 * Throws `NO_SILENT_SPEAKER_FACE` on violation.
 */
export function assertNoSilentFaceInBrollPrompt(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) {
    throw new Error('NO_SILENT_SPEAKER_FACE: B-Roll prompt cannot be empty');
  }

  const affirmativeOnly = trimmed.replace(NEGATED_CLAUSE_PATTERN, ' ');
  for (const pattern of POSITIVE_FACE_VIOLATION_PATTERNS) {
    if (pattern.test(affirmativeOnly)) {
      throw new Error(
        `NO_SILENT_SPEAKER_FACE: silent B-Roll prompt must not depict a speaker face or portrait (matched ${pattern.source})`,
      );
    }
  }

  if (!NEGATIVE_GUARDRAIL_REQUIRED_PATTERN.test(trimmed)) {
    throw new Error(
      'NO_SILENT_SPEAKER_FACE: silent B-Roll prompt must include explicit "NO human face" guardrail',
    );
  }

  return trimmed;
}

/**
 * Builds a daylight documentary non-face B-Roll prompt that deterministically cycles
 * across 4 distinct real-world camera angles and subjects by `beatIndex`.
 */
export function buildDiverseDaylightDocumentaryBrollPrompt(
  params: BuildDiverseDaylightBrollParams,
): string {
  const visualCue = sanitizeVisualConceptForImagePrompt(
    `${params.actionSummary}. ${params.productName}`,
  );
  const normalizedIdx = Number.isFinite(params.beatIndex)
    ? Math.abs(Math.trunc(params.beatIndex))
    : 0;
  const archetype: DeAiDocumentaryShotArchetype =
    params.archetype ??
    DEAI_DOCUMENTARY_SHOT_ARCHETYPES[normalizedIdx % DEAI_DOCUMENTARY_SHOT_ARCHETYPES.length];
  const visualTheme: DeAiVisualTheme = params.visualTheme ?? 'daylight_authentic';

  const prompt =
    `Vertical 9:16 documentary B-Roll capturing ${visualCue}. ` +
    `${ARCHETYPE_SCENE_PROMPTS[archetype]}, ${THEME_LIGHTING_CLAUSE[visualTheme]}, ` +
    `${ANTI_FACE_GUARDRAIL_CLAUSE}.`;

  return assertNoSilentFaceInBrollPrompt(prompt);
}
