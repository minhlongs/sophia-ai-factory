/**
 * Generative Media Prompt Banned-Words Sanitizer & Protected Brand Copy Passthrough.
 *
 * Strips platform names and fake-UI/watermark trigger phrases from positive prompt clauses
 * before prompts reach image/video diffusion models (Flux, Muse Video 2, Kling, Veo 3.1),
 * preventing hallucinated platform icons, fake buttons, watermarks, or gibberish text,
 * while preserving caller-specified protected brand nouns and trailing negative safety guards.
 *
 * @module seed/ai/generative-prompt-sanitizer
 */

export interface SanitizeGenerativeMediaPromptInput {
  readonly prompt: string;
  readonly protectedPhrases?: readonly string[];
  readonly appendAntiTextGuard?: boolean;
}

export interface SanitizeGenerativeMediaPromptResult {
  readonly sanitizedPrompt: string;
  readonly strippedTerms: readonly string[];
  readonly replacedPhrases: readonly string[];
}

export interface PromptSafeReplacement {
  readonly phrase: string;
  readonly replacement: string;
}

/**
 * Multi-word fake-UI and screen-text trigger phrases mapped to neutral visual descriptors.
 * Ordered longest-first so compound phrases match before shorter sub-phrases.
 */
export const PROMPT_SAFE_REPLACEMENTS: readonly PromptSafeReplacement[] = [
  { phrase: 'analytics dashboard screenshot', replacement: 'ambient monitor glow' },
  { phrase: 'call to action button', replacement: 'clean focal composition' },
  { phrase: 'dashboard screenshot', replacement: 'ambient monitor glow' },
  { phrase: 'analytics dashboard', replacement: 'clean workspace display' },
  { phrase: 'social media ad', replacement: 'creator studio shot' },
  { phrase: 'dashboard text', replacement: 'soft ambient screen glow' },
  { phrase: 'computer screen', replacement: 'softly lit matte display' },
  { phrase: 'laptop screen', replacement: 'softly lit matte display' },
  { phrase: 'iphone screen', replacement: 'matte glass device' },
  { phrase: 'phone screen', replacement: 'matte glass device' },
  { phrase: 'social feed', replacement: 'editorial story frame' },
  { phrase: 'cta button', replacement: 'clean focal composition' },
  { phrase: 'ui button', replacement: 'clean tactile surface' },
  { phrase: 'banner ad', replacement: 'clean editorial frame' },
] as const;

/**
 * Standalone platform names and ad-UI trigger terms stripped from positive clauses.
 */
export const PROMPT_BANNED_TRIGGER_TERMS: readonly string[] = [
  'tiktok',
  'youtube',
  'instagram',
  'reels',
  'shorts',
  'facebook',
  'linkedin',
  'pinterest',
  'amazon',
  'shopify',
  'screenshots',
  'screenshot',
  'banners',
  'banner',
  'thumbnails',
  'thumbnail',
  'watermarks',
  'watermark',
  'wireframes',
  'wireframe',
  'mockups',
  'mockup',
  'subtitles',
  'captions',
  'clickbait',
  'ui',
  'hud',
  'cta',
] as const;

const ANTI_TEXT_GUARD_CLAUSE = 'strictly NO on-screen text, NO subtitles, NO watermarks';

const EXISTING_ANTI_TEXT_GUARD_RE =
  /\b(?:no\s+subtitles|zero\s+(?:on-screen\s+)?text|no\s+on-screen\s+text)\b/i;

const NEGATIVE_ITEM_SOURCE =
  '(?:strictly\\s+)?(?:no|zero|without)\\s+(?:(?:on-screen|yellow|lower-third|fake|floating|embedded|visible)\\s+){0,2}(?:subtitles?|captions?|watermarks?|logos?|text|graphics?|overlays?|banners?|thumbnails?|ui|hud|buttons?|icons?|badges?|cta|mockups?|wireframes?|screenshots?)';

const TRAILING_NEGATIVE_CLAUSE_RE = new RegExp(
  `((?:[,.;]\\s*|\\s+)${NEGATIVE_ITEM_SOURCE}(?:(?:\\s*,\\s*|\\s*;\\s*|\\s+and\\s+)${NEGATIVE_ITEM_SOURCE})*[.\\s]*)$`,
  'i',
);

const INLINE_NEGATIVE_PHRASE_RE = new RegExp(`\\b${NEGATIVE_ITEM_SOURCE}\\b`, 'gi');

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseRegex(phrase: string): RegExp {
  const escaped = escapeRegExp(phrase);
  const startBoundary = /^\w/.test(phrase) ? '\\b' : '';
  const endBoundary = /\w$/.test(phrase) ? '\\b' : '';
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, 'gi');
}

function collapsePunctuationAndWhitespace(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;])\s*([,;])+/g, '$1')
    .replace(/^[\s,;]+/, '')
    .replace(/[\s,;]+$/, '')
    .trim();
}

function shieldProtectedAndNegativeClauses(
  positivePart: string,
  protectedPhrases?: readonly string[],
): {
  readonly shielded: string;
  readonly protectedMap: Map<string, string>;
  readonly inlineNegativeMap: Map<string, string>;
} {
  let working = positivePart;
  const protectedMap = new Map<string, string>();
  let protectedCounter = 0;
  const uniqueProtected = Array.from(
    new Set((protectedPhrases ?? []).map((p) => p.trim()).filter((p) => p.length > 0)),
  ).sort((a, b) => b.length - a.length);

  for (const phrase of uniqueProtected) {
    working = working.replace(buildPhraseRegex(phrase), (matched) => {
      const token = `__PROTECTED_PHRASE_${protectedCounter}__`;
      protectedCounter += 1;
      protectedMap.set(token, matched);
      return token;
    });
  }

  const inlineNegativeMap = new Map<string, string>();
  let inlineNegCounter = 0;
  working = working.replace(INLINE_NEGATIVE_PHRASE_RE, (matched) => {
    const token = `__INLINE_NEGATIVE_${inlineNegCounter}__`;
    inlineNegCounter += 1;
    inlineNegativeMap.set(token, matched);
    return token;
  });

  return { shielded: working, protectedMap, inlineNegativeMap };
}

function applyReplacementsAndStripping(positivePart: string): {
  readonly cleaned: string;
  readonly replacedPhrases: string[];
  readonly strippedTerms: string[];
} {
  let working = positivePart;
  const replacedPhrases: string[] = [];
  for (const entry of PROMPT_SAFE_REPLACEMENTS) {
    const regex = buildPhraseRegex(entry.phrase);
    if (regex.test(working)) {
      regex.lastIndex = 0;
      working = working.replace(regex, entry.replacement);
      replacedPhrases.push(entry.phrase);
    }
  }

  const strippedTermsSet = new Set<string>();
  for (const term of PROMPT_BANNED_TRIGGER_TERMS) {
    const regex = buildPhraseRegex(term);
    if (regex.test(working)) {
      regex.lastIndex = 0;
      working = working.replace(regex, '');
      strippedTermsSet.add(term.toLowerCase());
    }
  }

  return { cleaned: working, replacedPhrases, strippedTerms: Array.from(strippedTermsSet) };
}

function rejoinPositiveAndNegativeTail(cleanedPositive: string, negativeTail: string): string {
  const cleanedTail = negativeTail.replace(/\s+/g, ' ').trim();
  if (!cleanedPositive || !cleanedTail) {
    return cleanedPositive || cleanedTail.replace(/^[,.;:\s]+/, '').trim();
  }
  const startsWithPunctuation = /^[,.;:]/.test(cleanedTail);
  const endsWithSentencePunct = /[.!?]$/.test(cleanedPositive);
  if (startsWithPunctuation) {
    return endsWithSentencePunct
      ? `${cleanedPositive} ${cleanedTail.replace(/^[,.;:\s]+/, '')}`
      : `${cleanedPositive}${cleanedTail}`;
  }
  return endsWithSentencePunct
    ? `${cleanedPositive} ${cleanedTail}`
    : `${cleanedPositive}, ${cleanedTail}`;
}

/**
 * Sanitizes a generative image/video prompt in 6 deterministic steps:
 * 1. Separates trailing negative safety clauses and shields inline negative clauses.
 * 2. Extracts non-empty `protectedPhrases` (longest first) into deterministic placeholders.
 * 3. Replaces multi-word fake-UI trigger phrases with neutral visual descriptors.
 * 4. Strips standalone platform & ad-UI trigger words from positive clauses only.
 * 5. Restores protected phrases and shielded negative clauses verbatim.
 * 6. Collapses whitespace/punctuation and optionally appends the anti-text guard.
 */
export function sanitizeGenerativeMediaPrompt(
  input: SanitizeGenerativeMediaPromptInput,
): SanitizeGenerativeMediaPromptResult {
  const rawPrompt = input.prompt.replace(/[\x00-\x1F\x7F]+/g, ' ').trim();
  if (!rawPrompt) {
    return { sanitizedPrompt: '', strippedTerms: [], replacedPhrases: [] };
  }

  const tailMatch = TRAILING_NEGATIVE_CLAUSE_RE.exec(rawPrompt);
  const hasTail = Boolean(tailMatch && typeof tailMatch.index === 'number');
  const rawPositive = hasTail ? rawPrompt.slice(0, tailMatch!.index) : rawPrompt;
  const negativeTail = hasTail ? (tailMatch![1] ?? '') : '';

  const { shielded, protectedMap, inlineNegativeMap } = shieldProtectedAndNegativeClauses(
    rawPositive,
    input.protectedPhrases,
  );
  const { cleaned, replacedPhrases, strippedTerms } = applyReplacementsAndStripping(shielded);

  let restored = cleaned;
  for (const [token, original] of inlineNegativeMap) {
    restored = restored.split(token).join(original);
  }
  for (const [token, original] of protectedMap) {
    restored = restored.split(token).join(original);
  }

  let combined = rejoinPositiveAndNegativeTail(
    collapsePunctuationAndWhitespace(restored),
    negativeTail,
  );
  if (input.appendAntiTextGuard === true && combined && !EXISTING_ANTI_TEXT_GUARD_RE.test(combined)) {
    const sep = /[.!?]$/.test(combined) ? ' ' : ', ';
    combined = `${combined}${sep}${ANTI_TEXT_GUARD_CLAUSE}`;
  }

  return {
    sanitizedPrompt: combined.replace(/\s+/g, ' ').trim(),
    strippedTerms,
    replacedPhrases,
  };
}
