/**
 * High-Converting 22s HeyGen Hyperframes Commercial Ad Prompt Compiler.
 *
 * Produces a structured 1..4000 char director brief for `POST /v3/video-agents`
 * with 9:16 vertical UGC pacing, animated Hyperframes UI callouts (zero static slides),
 * collision-free kinetic captions, ducked BGM, and clean CTA copy.
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-hyperframes-prompt-compiler
 */

const MAX_PROMPT_LENGTH = 4000;
const MIN_DURATION_SEC = 20;
const MAX_DURATION_SEC = 24;
const DEFAULT_DURATION_SEC = 22;

const RAW_URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s,;)]+/gi;
const TRACKING_PATH_PATTERN = /\/api\/track\/[^\s,;)"']+/gi;
const LEGAL_BOILERPLATE_PATTERNS: readonly RegExp[] = [
  /\bcommission\s+possible\.?/gi,
  /\baffiliate\s+disclosure\s*:?/gi,
  /\bmay\s+earn\s+(?:a\s+)?commission\.?/gi,
  /\bpaid\s+partnership\.?/gi,
  /\bresults\s+may\s+vary\.?/gi,
  /c[oó]\s+th[eể]\s+nh[aậ]n\s+hoa\s+h[oồ]ng\.?/gi,
  /li[eê]n\s+k[eế]t\s+ti[eế]p\s+th[iị]\.?/gi,
];

export interface HeyGenHyperframesPromptInput {
  readonly productName: string;
  readonly productDomain: string;
  readonly spokenHook: string;
  readonly proofBullets: readonly string[];
  readonly pricingSignal?: string;
  readonly vanityCoupon?: string | null;
  readonly locale: 'en' | 'vi';
  readonly targetDurationSec?: number;
}

function sanitizeCommercialCopy(raw: string): string {
  let cleaned = raw
    .replace(RAW_URL_PATTERN, ' ')
    .replace(TRACKING_PATH_PATTERN, ' ');
  for (const pattern of LEGAL_BOILERPLATE_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }
  return cleaned.replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim();
}

function sanitizeDomain(rawDomain: string): string {
  const withoutScheme = rawDomain.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const hostOnly = withoutScheme.split(/[/?#]/)[0] ?? '';
  return hostOnly.replace(/[^a-zA-Z0-9.-]/g, '').trim() || 'product';
}

function formatCleanCta(locale: 'en' | 'vi', vanityCoupon?: string | null): string {
  const code = vanityCoupon ? sanitizeCommercialCopy(vanityCoupon).replace(/\s+/g, '').toUpperCase() : '';
  if (locale === 'vi') {
    return code
      ? `Mã: ${code} • Link ở Bình Luận Ghim & Bio`
      : 'Link ở Bình Luận Ghim & Bio';
  }
  return code
    ? `Code: ${code} • Link in Pinned Comment & Bio`
    : 'Link in Pinned Comment & Bio';
}

function clampDurationSec(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_DURATION_SEC;
  return Math.max(MIN_DURATION_SEC, Math.min(MAX_DURATION_SEC, Math.round(raw)));
}

/**
 * Compiles a structured `1..4000` char Hyperframes commercial director brief for
 * HeyGen `POST /v3/video-agents`. Strips raw tracking URLs and spoken legal boilerplate.
 */
export function compileHeyGenHyperframesPrompt(input: HeyGenHyperframesPromptInput): string {
  const durationSec = clampDurationSec(input.targetDurationSec);
  const productName = sanitizeCommercialCopy(input.productName) || 'Featured SaaS';
  const productDomain = sanitizeDomain(input.productDomain);
  const spokenHook = sanitizeCommercialCopy(input.spokenHook) || `Meet ${productName}.`;
  const pricingSignal = input.pricingSignal ? sanitizeCommercialCopy(input.pricingSignal) : '';
  const cleanCta = formatCleanCta(input.locale, input.vanityCoupon);

  const sanitizedBullets = input.proofBullets
    .map((b) => sanitizeCommercialCopy(b))
    .filter((b) => b.length > 0)
    .slice(0, 4);

  const proofLines =
    sanitizedBullets.length > 0
      ? sanitizedBullets.map((b, idx) => `  ${idx + 1}. ${b}`).join('\n')
      : input.locale === 'vi'
        ? `  1. Tăng tốc quy trình với ${productName}.`
        : `  1. Faster workflow with ${productName}.`;

  const languageDirective =
    input.locale === 'vi'
      ? 'Language: Natural, energetic Southern/Northern Vietnamese creator delivery (zero robotic translation).'
      : 'Language: Crisp, conversational American English tech UGC creator delivery.';

  const sections: string[] = [
    `FORMAT: 9:16 vertical TikTok/Reels/YouTube Shorts UGC commercial (${durationSec}s exact pacing, 20-24s window).`,
    `BRAND: ${productName} (${productDomain})`,
    languageDirective,
    'VISUAL DIRECTION (HYPERFRAMES ENGINE):',
    '- Render dynamic HTML5 Hyperframes motion-graphics UI callouts, animated metric counters, and kinetic feature badges.',
    '- ZERO frozen static slides, ZERO motionless PNG posters, ZERO generic stock-photo montages.',
    '- Interleave tight waist-up modern studio UGC creator shots with crisp animated product callout overlays every 2.5-3.5s.',
    'CAPTIONS & SAFE ZONES:',
    '- Collision-free kinetic word-by-word captions centered cleanly above the lower-third social UI safe zone (bottom 22% unobstructed).',
    '- High-contrast sans-serif typography, max 4 words per line.',
    'AUDIO MIX:',
    '- Present, warm creator voiceover at 0 dB lead.',
    '- Subtle upbeat modern tech soundtrack ducked to -18 dB under speech.',
    'BEAT SHEET:',
    `- [0-3s HOOK] Direct-to-camera pattern interrupt: "${spokenHook}"`,
    '- [3-17s PROOF & HYPERFRAMES UI CALLOUTS] Cut briskly through animated Hyperframes feature cards:',
    proofLines,
    pricingSignal
      ? `- [17-${durationSec}s OFFER & CTA] Highlight "${pricingSignal}" with animated pill badge. Close cleanly with on-screen CTA: "${cleanCta}"`
      : `- [17-${durationSec}s CTA] Close with energetic point-down gesture and clean on-screen CTA card: "${cleanCta}"`,
    'CONSTRAINTS: Never display or read raw tracking URLs, query parameters, or spoken legal disclaimers.',
  ];

  const compiled = sections.join('\n');
  if (compiled.length <= MAX_PROMPT_LENGTH) {
    return compiled;
  }
  return `${compiled.slice(0, MAX_PROMPT_LENGTH - 3).trimEnd()}...`;
}
