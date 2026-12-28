/**
 * Wave 109 — Deep-Research Outbound SSRF Allowlist, Untrusted Text Sanitizer & Fake-Experience Guard
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports).
 *
 * @module tree/mcp-video-agent/deep-research/deep-research-sanitizer
 */

export const ALLOWED_DEEP_RESEARCH_ORIGINS = [
  'https://api.firecrawl.dev',
  'https://api.scrapecreators.com',
  'https://api.monid.ai',
] as const;

const ALLOWED_ORIGIN_SET: ReadonlySet<string> = new Set(ALLOWED_DEEP_RESEARCH_ORIGINS);

/**
 * Enforces strict outbound SSRF allowlist: ONLY `api.firecrawl.dev`, `api.scrapecreators.com`,
 * and `api.monid.ai` over HTTPS without embedded credentials.
 */
export function assertAllowedDeepResearchProviderUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DEEP_RESEARCH_INVALID_PROVIDER_URL');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error('DEEP_RESEARCH_FORBIDDEN_PROVIDER_PROTOCOL');
  }
  if (!ALLOWED_ORIGIN_SET.has(parsed.origin)) {
    throw new Error(`DEEP_RESEARCH_SSRF_BLOCKED_ORIGIN:${parsed.origin}`);
  }
  return parsed.toString();
}

/**
 * Validates that a target SaaS URL passed into deep-research is a safe public HTTPS URL.
 */
export function isSafePublicResearchTargetUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.includes(':') ||
      /^127\.|^10\.|^192\.168\.|^169\.254\.|^0\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
      !host.includes('.') ||
      !/[a-z]{2,}$/.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /disregard\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /\bsystem\s+prompt\b/gi,
  /\bdeveloper\s+instructions?\b/gi,
  /\bzai\s+(?:atoz\s+)?approve\b/gi,
  /\bcat\s+[^\s]*\.env\b/gi,
  /~\/\.zai\/\.env/gi,
  /\.atoz-hmac\.key/gi,
  /<\s*\/?(?:system|assistant|tool_call|instructions?)\s*>/gi,
];

/**
 * Strips control characters and prompt-injection payloads from untrusted scraped web/social text
 * while preserving authentic buyer pain quotes.
 */
export function sanitizeUntrustedScrapedText(rawText: string, maxChars = 420): string {
  if (typeof rawText !== 'string' || !rawText) return '';
  let cleaned = rawText
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\r?\n+/g, ' ');
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[REDACTED_INJECTION]');
  }
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
  if (cleaned.length > maxChars) {
    return `${cleaned.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
  }
  return cleaned;
}

export const BANNED_FAKE_EXPERIENCE_PATTERNS: readonly string[] = [
  'I have been using ... for X months/years',
  'I used this myself for X weeks/months',
  'After using this tool daily for X months',
  'Tôi đã dùng / sử dụng ... suốt X tháng/tuần',
  'Mình đã tự trải nghiệm ... được X tháng',
];

const FAKE_EXPERIENCE_REGEXES: readonly RegExp[] = [
  /\b(?:i(?:'ve|\s+have)?\s+been\s+using|i\s+used\s+this(?:\s+myself)?|after\s+using\s+(?:this|it)\s+(?:daily|personally)?)\b[^.!?]{0,60}\b(?:for\s+\d+\s*(?:days?|weeks?|months?|years?)|every\s+day|personally\s+for)\b/i,
  /\b(?:i\s+personally\s+tested|i\s+ran\s+this\s+in\s+my\s+own\s+agency\s+for)\b[^.!?]{0,50}\b\d+\s*(?:days?|weeks?|months?|years?)\b/i,
  /\b(?:tôi|mình)\s+đã\s+(?:dùng|sử\s+dụng|trải\s+nghiệm)\b[^.!?]{0,60}\b(?:suốt|được|trong)\s+\d+\s*(?:ngày|tuần|tháng|năm)\b/i,
];

export interface FakeExperienceCheckResult {
  readonly passed: boolean;
  readonly violations: readonly string[];
}

/**
 * Mechanical guard for #13 (`forbidFirstPersonFakeExperience`):
 * flags forbidden fabricated first-person usage duration claims.
 */
export function detectFakeFirstPersonExperience(scriptText: string): FakeExperienceCheckResult {
  if (typeof scriptText !== 'string' || !scriptText.trim()) {
    return { passed: true, violations: [] };
  }
  const violations: string[] = [];
  for (const re of FAKE_EXPERIENCE_REGEXES) {
    const match = scriptText.match(re);
    if (match?.[0]) {
      violations.push(match[0].trim().slice(0, 120));
    }
  }
  return { passed: violations.length === 0, violations };
}
