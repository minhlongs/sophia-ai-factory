/**
 * Pre-Spend Video Never-Say & SaaS Comparison Freshness Fact Gate.
 * Deterministic (< 2ms, $0.00) pre-spend guardrail executed before fal.ai rendering.
 * Layer: seed/ai (zero upward imports).
 */

export type VideoFactGateViolationCode =
  | 'FTC_GUARANTEED_INCOME_CLAIM'
  | 'CUSTODIAL_PAYOUT_MISSTATEMENT'
  | 'VENDOR_NEVER_SAY_VIOLATION'
  | 'COMPARISON_MISSING_VERIFIED_AS_OF_DATE'
  | 'COMPARISON_STALE_VERIFIED_DATE';

export type VideoFactGateArchetype =
  | 'standard_review'
  | 'saas_comparison'
  | 'tutorial'
  | 'pain_hook';

export interface ParsedVendorContextPack {
  readonly verifiedAsOfDate: string | null;
  readonly verifiedFacts: readonly string[];
  readonly neverSayRules: readonly string[];
}

export interface VideoFactGateViolation {
  readonly code: VideoFactGateViolationCode;
  readonly message: string;
  readonly matchedText?: string;
  readonly source: 'script' | 'overlay' | 'metadata';
  readonly segmentIndex?: number;
}

export interface EvaluateVideoNeverSayGateInput {
  readonly scriptSegments: readonly string[];
  readonly onScreenOverlays?: readonly string[];
  readonly videoArchetype?: VideoFactGateArchetype;
  readonly isComparisonVideo?: boolean;
  readonly vendorNeverSayPhrases?: readonly string[];
  readonly vendorContextMarkdown?: string;
  readonly verifiedAsOfDate?: string | null;
  readonly nowIsoDate?: string;
  readonly maxComparisonStalenessDays?: number;
}

export interface EvaluateVideoNeverSayGateResult {
  readonly passed: boolean;
  readonly violations: readonly VideoFactGateViolation[];
  readonly checkedSegmentCount: number;
  readonly effectiveVerifiedAsOfDate: string | null;
  readonly requiredOnScreenDisclosure: string | null;
}

export const DEFAULT_MAX_COMPARISON_STALENESS_DAYS = 90;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const FTC_GUARANTEED_INCOME_RE =
  /\b(?:guaranteed\s+(?:passive\s+)?income|guaranteed\s+profit|get\s+rich\s+overnight|make\s+\$\d+[\d,]*\s+effortlessly|100%\s+guaranteed\s+(?:earnings|money|roi))\b/i;

const CUSTODIAL_PAYOUT_RE =
  /\b(?:sophia\s+(?:holds|custodies|pays\s+out|disburses)\s+(?:your\s+)?(?:affiliate\s+)?(?:commissions?|payouts?)|withdraw\s+(?:affiliate\s+)?commissions?\s+from\s+sophia)\b/i;

const NEVER_SAY_HEADING_RE = /never[\s-]*say|forbidden|guardrail|red\s+line/i;
const VERIFIED_HEADING_RE = /verified|architecture|fact/i;
const IMPERATIVE_NEVER_PREFIX_RE =
  /^(?:never|do\s+not|don't|avoid)\s+(?:say|claim|promise|state|mention|use|imply)\s+(?:that\s+)?(.+)$/i;
const META_RULE_QUALIFIER_RE = /\b(?:other\s+than|without\s+a|unverified|explicit\s+human)\b/i;

function parseIsoDateUtcMs(value: string): number | null {
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[\r\n\t-]+/g, ' ')
    .replace(/[^\p{L}\p{N}%$'\s]/gu, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractForbiddenPhrasesFromRule(rule: string): string[] {
  const phrases: string[] = [];
  const quotedRe =
    /"([^"\r\n]{4,})"|(?:^|[^\p{L}\p{N}])'([^'\r\n]{4,})'(?=$|[^\p{L}\p{N}])|`([^`\r\n]{4,})`/gu;
  let match: RegExpExecArray | null;
  while ((match = quotedRe.exec(rule)) !== null) {
    const candidate = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (candidate.length >= 4) {
      phrases.push(candidate);
    }
  }
  if (phrases.length > 0) return phrases;

  const cleaned = rule.replace(/[*_]/g, '').trim();
  const imperativeMatch = IMPERATIVE_NEVER_PREFIX_RE.exec(cleaned);
  if (imperativeMatch?.[1]) {
    const stem = imperativeMatch[1].replace(/[.!;:,]+$/g, '').trim();
    if (stem.length >= 6 && !META_RULE_QUALIFIER_RE.test(stem)) {
      phrases.push(stem);
    }
    return phrases;
  }

  if (!/^(?:never|do\s+not|don't|avoid)\b/i.test(cleaned)) {
    const bare = cleaned.replace(/[.!;:,]+$/g, '').trim();
    if (bare.length >= 4) {
      phrases.push(bare);
    }
  }
  return phrases;
}

function extractVerifiedDateAndBody(markdown: string): {
  readonly verifiedAsOfDate: string | null;
  readonly body: string;
} {
  const frontmatterMatch = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  const body = frontmatterMatch ? markdown.slice(frontmatterMatch[0].length) : markdown;

  const fmDate = frontmatterMatch?.[1]
    ? /(?:verified_as_of|last_verified)\s*:\s*["']?(\d{4}-\d{2}-\d{2})["']?/i.exec(
        frontmatterMatch[1],
      )?.[1]
    : undefined;
  if (fmDate && parseIsoDateUtcMs(fmDate) !== null) {
    return { verifiedAsOfDate: fmDate, body };
  }

  const bodyDate =
    /(?:\*?\s*last\s+verified\s*:\s*|verified_as_of\s*:\s*["']?)(\d{4}-\d{2}-\d{2})/i.exec(
      body,
    )?.[1];
  const verifiedAsOfDate = bodyDate && parseIsoDateUtcMs(bodyDate) !== null ? bodyDate : null;
  return { verifiedAsOfDate, body };
}

function classifyHeadingSection(heading: string): 'verified' | 'never_say' | 'other' {
  if (NEVER_SAY_HEADING_RE.test(heading)) return 'never_say';
  if (VERIFIED_HEADING_RE.test(heading)) return 'verified';
  return 'other';
}

export function parseVendorContextMarkdown(markdown: string): ParsedVendorContextPack {
  const { verifiedAsOfDate, body } = extractVerifiedDateAndBody(markdown);
  const verifiedFacts: string[] = [];
  const neverSayRules: string[] = [];
  let section: 'verified' | 'never_say' | 'other' = 'other';

  for (const rawLine of body.split(/\r?\n/)) {
    const headingMatch = /^#{1,6}\s+(.+)$/.exec(rawLine.trim());
    if (headingMatch?.[1]) {
      section = classifyHeadingSection(headingMatch[1]);
      continue;
    }

    const item = /^\s*(?:[-*+]|\d+\.)\s+(.+)$/.exec(rawLine)?.[1]?.trim();
    if (!item) continue;

    if (section === 'never_say') neverSayRules.push(item);
    else if (section === 'verified') verifiedFacts.push(item);
  }

  return { verifiedAsOfDate, verifiedFacts, neverSayRules };
}

function collectVendorPhrases(
  explicitPhrases: readonly string[] | undefined,
  parsedContext: ParsedVendorContextPack | null,
): readonly { readonly raw: string; readonly normalized: string }[] {
  const seen = new Set<string>();
  const result: { raw: string; normalized: string }[] = [];

  const addPhrase = (raw: string) => {
    const trimmed = raw.trim();
    const normalized = normalizeForMatch(trimmed);
    if (normalized.length < 3 || seen.has(normalized)) return;
    seen.add(normalized);
    result.push({ raw: trimmed, normalized });
  };

  for (const phrase of explicitPhrases ?? []) {
    addPhrase(phrase);
  }
  for (const rule of parsedContext?.neverSayRules ?? []) {
    for (const extracted of extractForbiddenPhrasesFromRule(rule)) {
      addPhrase(extracted);
    }
  }

  return result;
}

function evaluateComparisonFreshness(
  effectiveVerifiedAsOfDate: string | null,
  verifiedDateMs: number | null,
  input: EvaluateVideoNeverSayGateInput,
  violations: VideoFactGateViolation[],
): string | null {
  if (effectiveVerifiedAsOfDate === null || verifiedDateMs === null) {
    violations.push({
      code: 'COMPARISON_MISSING_VERIFIED_AS_OF_DATE',
      message:
        'Head-to-head SaaS comparison videos require a valid verifiedAsOfDate in ISO YYYY-MM-DD format.',
      source: 'metadata',
    });
    return null;
  }

  const explicitNow = input.nowIsoDate?.trim();
  const todayUtcIso = new Date().toISOString().slice(0, 10);
  const nowMs =
    (explicitNow ? parseIsoDateUtcMs(explicitNow) : null) ??
    parseIsoDateUtcMs(todayUtcIso) ??
    Date.now();
  const maxDays = input.maxComparisonStalenessDays ?? DEFAULT_MAX_COMPARISON_STALENESS_DAYS;
  const ageDays = Math.floor((nowMs - verifiedDateMs) / MS_PER_DAY);
  const minAllowedAgeDays = explicitNow ? 0 : -1;

  if (ageDays < minAllowedAgeDays) {
    violations.push({
      code: 'COMPARISON_MISSING_VERIFIED_AS_OF_DATE',
      message: `SaaS comparison verifiedAsOfDate (${effectiveVerifiedAsOfDate}) cannot be in the future.`,
      matchedText: effectiveVerifiedAsOfDate,
      source: 'metadata',
    });
    return null;
  }

  if (ageDays > maxDays) {
    violations.push({
      code: 'COMPARISON_STALE_VERIFIED_DATE',
      message: `SaaS comparison verifiedAsOfDate (${effectiveVerifiedAsOfDate}) is ${ageDays} days old, exceeding the ${maxDays}-day freshness cap.`,
      matchedText: effectiveVerifiedAsOfDate,
      source: 'metadata',
    });
  }

  return `Pricing & terms verified as of ${effectiveVerifiedAsOfDate}`;
}

function inspectSegmentBatch(
  segments: readonly string[],
  source: 'script' | 'overlay',
  forbiddenPhrases: readonly { readonly raw: string; readonly normalized: string }[],
  violations: VideoFactGateViolation[],
): void {
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index] ?? '';
    if (!segment.trim()) continue;

    const ftcMatch = FTC_GUARANTEED_INCOME_RE.exec(segment);
    if (ftcMatch?.[0]) {
      violations.push({
        code: 'FTC_GUARANTEED_INCOME_CLAIM',
        message: `FTC compliance red line triggered in ${source} segment ${index}: "${ftcMatch[0]}"`,
        matchedText: ftcMatch[0],
        source,
        segmentIndex: index,
      });
    }

    const custodyMatch = CUSTODIAL_PAYOUT_RE.exec(segment);
    if (custodyMatch?.[0]) {
      violations.push({
        code: 'CUSTODIAL_PAYOUT_MISSTATEMENT',
        message: `Zero-payout-custody red line triggered in ${source} segment ${index}: "${custodyMatch[0]}"`,
        matchedText: custodyMatch[0],
        source,
        segmentIndex: index,
      });
    }

    const paddedSegment = ` ${normalizeForMatch(segment)} `;
    for (const phrase of forbiddenPhrases) {
      if (paddedSegment.includes(` ${phrase.normalized} `)) {
        violations.push({
          code: 'VENDOR_NEVER_SAY_VIOLATION',
          message: `Vendor Never-Say phrase "${phrase.raw}" matched in ${source} segment ${index}`,
          matchedText: phrase.raw,
          source,
          segmentIndex: index,
        });
      }
    }
  }
}

export function evaluateVideoNeverSayAndComparisonGate(
  input: EvaluateVideoNeverSayGateInput,
): EvaluateVideoNeverSayGateResult {
  const parsedContext = input.vendorContextMarkdown
    ? parseVendorContextMarkdown(input.vendorContextMarkdown)
    : null;
  const forbiddenPhrases = collectVendorPhrases(input.vendorNeverSayPhrases, parsedContext);
  const violations: VideoFactGateViolation[] = [];
  const overlays = input.onScreenOverlays ?? [];

  inspectSegmentBatch(input.scriptSegments, 'script', forbiddenPhrases, violations);
  inspectSegmentBatch(overlays, 'overlay', forbiddenPhrases, violations);

  const isComparison =
    input.videoArchetype === 'saas_comparison' || input.isComparisonVideo === true;
  const rawVerifiedDate =
    input.verifiedAsOfDate !== undefined && input.verifiedAsOfDate !== null
      ? input.verifiedAsOfDate.trim()
      : (parsedContext?.verifiedAsOfDate ?? null);
  const verifiedDateMs = rawVerifiedDate ? parseIsoDateUtcMs(rawVerifiedDate) : null;
  const effectiveVerifiedAsOfDate = verifiedDateMs !== null ? rawVerifiedDate : null;

  const requiredOnScreenDisclosure = isComparison
    ? evaluateComparisonFreshness(effectiveVerifiedAsOfDate, verifiedDateMs, input, violations)
    : null;

  return {
    passed: violations.length === 0,
    violations,
    checkedSegmentCount: input.scriptSegments.length + overlays.length,
    effectiveVerifiedAsOfDate,
    requiredOnScreenDisclosure,
  };
}
