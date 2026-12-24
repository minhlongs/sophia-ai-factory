/**
 * Locale Language Purity Guard
 *
 * Ensures spoken UGC scripts, custom hooks, and scraped proof bullets stay
 * 100% pure in the target video locale (blocking English contrarianThesis or
 * raw scraped English website boilerplate from leaking into Vietnamese or
 * non-Latin scripts).
 *
 * Layer: tree (imports seed only)
 * @module tree/video/ugc-authenticity/locale-language-purity
 */

const VI_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi;

const NON_LATIN_SCRIPT_PATTERNS: Readonly<Record<string, RegExp>> = {
  ja: /[぀-ゟ゠-ヿ一-鿿]/,
  ko: /[가-힯ᄀ-ᇿ㄰-㆏]/,
  zh: /[一-鿿]/,
  th: /[฀-๿]/,
  hi: /[ऀ-ॿ]/,
  ar: /[؀-ۿ]/,
};

const STAGE_DIRECTION_RE = /\[[a-z_\s-]{2,24}\]/gi;
const URL_RE = /https?:\/\/\S+|[a-z0-9.-]+\/api\/track\/\S+/gi;
const PRICING_TOKEN_RE = /[$€£¥₫]\s*\d+(?:[.,]\d+)?\+?(?:\/[a-z]+)?/gi;
const ASCII_ENGLISH_WORD_RE = /^[A-Za-z]+(?:['-][A-Za-z]+)*$/;

const ENGLISH_FUNCTION_WORDS: ReadonlySet<string> = new Set([
  'the',
  'and',
  'for',
  'with',
  'your',
  'that',
  'this',
  'from',
  'without',
  'most',
  'more',
  'than',
  'by',
  'on',
  'to',
  'of',
  'is',
  'are',
  'you',
  'our',
  'have',
  'has',
  'can',
  'will',
  'just',
  'into',
  'over',
  'their',
  'they',
  'them',
  'when',
  'where',
  'what',
  'why',
  'how',
  'not',
  'but',
  'all',
  'every',
  'about',
  'after',
  'before',
  'while',
  'through',
  'under',
  'between',
  'other',
  'only',
  'also',
  'very',
  'some',
  'such',
  'even',
  'still',
  'much',
  'many',
  'each',
  'both',
  'same',
  'different',
  'tools',
  'teams',
]);

const ENGLISH_MORPHOLOGY_RE =
  /[fjwz]|(?:ing|tion|sion|ment|ness|able|ible|ous|ive|ed|ly|ers?)$/i;

function hasPositiveEnglishSignal(words: readonly string[]): boolean {
  return words.some((word) => {
    const lower = word.toLowerCase();
    return ENGLISH_FUNCTION_WORDS.has(lower) || ENGLISH_MORPHOLOGY_RE.test(lower);
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripNonLinguisticTokens(text: string, allowedTokens?: readonly string[]): string {
  let cleaned = text
    .normalize('NFC')
    .replace(STAGE_DIRECTION_RE, ' ')
    .replace(URL_RE, ' ')
    .replace(PRICING_TOKEN_RE, ' ');

  if (allowedTokens && allowedTokens.length > 0) {
    for (const rawToken of allowedTokens) {
      const token = rawToken.trim();
      if (token.length < 2) continue;
      const re = new RegExp(`(?<![A-Za-z0-9_-])${escapeRegExp(token)}(?![A-Za-z0-9_-])`, 'gi');
      cleaned = cleaned.replace(re, ' ');
    }
  }

  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Detects runs of `minRun` or more consecutive pure-ASCII English words.
 * Sentence/clause punctuation resets the run so isolated brand tokens never false-positive,
 * and positive English evidence prevents false positives on pure Vietnamese level-tone
 * (thanh ngang) phrases such as "Cho anh em xem nhanh".
 */
export function hasConsecutiveAsciiEnglishWords(text: string, minRun = 4): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  let runWords: string[] = [];

  for (const raw of tokens) {
    const hasBoundaryPunct = /[.!?;:()—–]$/.test(raw);
    const core = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (core.length > 0 && ASCII_ENGLISH_WORD_RE.test(core)) {
      runWords.push(core);
      if (runWords.length >= minRun && hasPositiveEnglishSignal(runWords)) {
        return true;
      }
    } else {
      runWords = [];
    }
    if (hasBoundaryPunct) {
      runWords = [];
    }
  }

  return false;
}

/**
 * Counts total pure-ASCII English words in a short string (used to reject long
 * English pricing sentences when synthesizing non-English scripts).
 */
export function countAsciiEnglishWords(text: string, allowedTokens?: readonly string[]): number {
  const cleaned = stripNonLinguisticTokens(text, allowedTokens);
  if (!cleaned) return 0;
  let count = 0;
  for (const raw of cleaned.split(/\s+/)) {
    const core = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (core.length > 0 && ASCII_ENGLISH_WORD_RE.test(core)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Returns true if `text` is linguistically compatible with `locale`:
 * - `vi`: requires at least 2 Vietnamese diacritic characters AND zero runs of
 *   4+ consecutive pure-ASCII English words (excluding product name / coupon / pricing).
 * - Non-Latin (`ja`, `ko`, `zh`, `th`, `hi`, `ar`): requires native script characters
 *   AND zero runs of 4+ consecutive pure-ASCII English words.
 * - Other Latin locales (`en`, `es`, `pt`, `de`, `fr`, `id`): requires non-empty text.
 */
export function isTextCompatibleWithLocale(
  text: string,
  locale: string,
  allowedTokens?: readonly string[],
): boolean {
  if (!text || !text.trim()) return false;
  const normLocale = locale.trim().toLowerCase().split(/[-_]/)[0] ?? 'en';
  const cleaned = stripNonLinguisticTokens(text, allowedTokens);
  if (!cleaned) return false;

  if (normLocale === 'vi') {
    const diacriticCount = cleaned.match(VI_DIACRITIC_RE)?.length ?? 0;
    if (diacriticCount < 2) return false;
    if (hasConsecutiveAsciiEnglishWords(cleaned, 4)) return false;
    return true;
  }

  const nonLatinRe = NON_LATIN_SCRIPT_PATTERNS[normLocale];
  if (nonLatinRe) {
    if (!nonLatinRe.test(cleaned)) return false;
    if (hasConsecutiveAsciiEnglishWords(cleaned, 4)) return false;
    return true;
  }

  return true;
}
