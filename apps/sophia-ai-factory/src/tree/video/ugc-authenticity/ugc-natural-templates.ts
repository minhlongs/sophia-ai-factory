/**
 * Natural Spoken UGC Templates & Anti-AI-Slop Cliché Guard (EN + VI)
 *
 * Deterministic 8-variant conversational templates used as the de-AI offline
 * fallback and by `synthesizeNicheScript` when `deAiNaturalCadence` is enabled.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/ugc-authenticity/ugc-natural-templates
 */

import type { SceneRole } from '@/tree/video/render/niche-script-synthesizer';
import { VI_NATURAL_UGC_TEMPLATES } from './ugc-natural-templates-vi';

export const AI_SLOP_CLICHE_PATTERNS: readonly RegExp[] = [
  /tested\s+a\s+dozen\s+ai\s+tools/i,
  /juggling\s+five\s+messy\s+tabs/i,
  /\bgame[\s-]?changer\b/i,
  /\brevolutionize[sd]?\b/i,
  /\bstreamlined\s+workflow\b/i,
  /\bstands\s+out\b/i,
  /\bdelve[sd]?\b/i,
  /\bunlock(?:s|ed|ing)?\b/i,
  /\bseamless(?:ly)?\b/i,
  /bạn\s+có\s+tin\s+không/i,
  /hơn\s+bạn\s+nghĩ/i,
  /thực\s+sự\s+hữu\s+ích/i,
  /cực\s+kỳ\s+ấn\s+tượng/i,
  /không\s+cần\s+lo\s+lắng/i,
  /did\s+you\s+know\s+that/i,
  /more\s+\w+\s+than\s+you\s+think/i,
];

/**
 * Returns true if the spoken text contains any banned brochure/AI-slop cliché.
 */
export function containsAiSlopCliche(text: string): boolean {
  return AI_SLOP_CLICHE_PATTERNS.some((pattern) => pattern.test(text));
}

export interface NaturalUgcTemplate {
  readonly hook: (product: string) => string;
  readonly agitation: (product: string) => string;
  readonly solution: (product: string, proof?: string, tier?: string) => string;
  readonly cta: (product: string, coupon?: string | null) => string;
}

const EN_TEMPLATES: readonly NaturalUgcTemplate[] = [
  {
    hook: (p) => `[skeptical] Quick honest take on ${p} after using it on real client work all week.`,
    agitation: () => `I kept burning an hour every morning just fixing the same repetitive handoff.`,
    solution: (p, proof, tier) =>
      proof
        ? `Look at what happens when ${p} runs it — ${proof}${tier ? ` on ${tier}` : ''}.`
        : `Look at what happens when ${p} handles it in one pass instead of manual copy-paste.`,
    cta: (p, c) =>
      c ? `Drop into the pinned comment for ${p} and use code ${c} if you want to try it.`
        : `I left the ${p} link in the pinned comment and bio if you want to try it.`,
  },
  {
    hook: (p) => `[curious] Nobody talks about the one part of ${p} that actually saves time.`,
    agitation: () => `Most setups look great in a demo... then fall apart the second you ship daily.`,
    solution: (p, proof, tier) =>
      proof
        ? `Here is the exact reason I kept ${p}: ${proof}${tier ? ` (${tier})` : ''}.`
        : `Here is why ${p} stuck in my daily stack — it finishes the messy middle step automatically.`,
    cta: (p, c) =>
      c ? `Grab ${p} from the pinned comment with code ${c} and test it on one real task.`
        : `Check the pinned comment or bio for ${p} and test it on one real task today.`,
  },
  {
    hook: (p) => `[curious] Wait — why did nobody show me ${p} before I rebuilt my whole setup?`,
    agitation: () => `Every Friday I was still cleaning up half-finished drafts by hand.`,
    solution: (p, proof, tier) =>
      proof
        ? `Watch my screen here: ${p} gives you ${proof}${tier ? ` starting at ${tier}` : ''}.`
        : `Watch my screen here: ${p} takes the raw input and outputs ready-to-use results fast.`,
    cta: (p, c) =>
      c ? `The ${p} link plus code ${c} is sitting right in the first comment.`
        : `I put the ${p} link right in the first comment and bio so you can find it fast.`,
  },
  {
    hook: (p) => `[skeptical] I almost skipped ${p} — glad I gave it ten minutes on my laptop.`,
    agitation: () => `Switching tools usually costs more time than the problem you are trying to fix.`,
    solution: (p, proof, tier) =>
      proof
        ? `What changed my mind on ${p} was simple: ${proof}${tier ? ` on the ${tier} plan` : ''}.`
        : `What changed my mind on ${p} was how little setup it needed before producing usable output.`,
    cta: (p, c) =>
      c ? `Link to ${p} is in the pinned comment — code ${c} works there too.`
        : `Link to ${p} is in the pinned comment and bio if you want to poke around.`,
  },
  {
    hook: (p) => `[curious] If you still do this manually, look at what ${p} just did in thirty seconds.`,
    agitation: () => `You know that annoying bottleneck right before publishing? That used to eat my afternoon.`,
    solution: (p, proof, tier) =>
      proof
        ? `With ${p}, you get ${proof}${tier ? ` at ${tier}` : ''} — right inside one screen.`
        : `With ${p}, the repetitive formatting happens automatically while you focus on the actual idea.`,
    cta: (p, c) =>
      c ? `Try ${p} via the pinned comment and punch in code ${c}.`
        : `Try ${p} via the link in the pinned comment or my bio.`,
  },
  {
    hook: (p) => `[skeptical] Real talk: is ${p} actually worth opening every day, or just hype?`,
    agitation: () => `Half the apps I bookmark never survive past day three of actual deadlines.`,
    solution: (p, proof, tier) =>
      proof
        ? `Three weeks in, ${p} earned its spot because of ${proof}${tier ? ` (${tier})` : ''}.`
        : `Three weeks in, ${p} earned its spot because it cuts out the slowest step in my routine.`,
    cta: (p, c) =>
      c ? `I pinned ${p} with code ${c} in comment one — judge it for yourself.`
        : `I pinned ${p} in comment one and my bio — judge it for yourself.`,
  },
  {
    hook: (p) => `[curious] Here is the tiny workflow tweak with ${p} that gave me my evenings back.`,
    agitation: () => `Small manual checks look harmless... until you do them twenty times a week.`,
    solution: (p, proof, tier) =>
      proof
        ? `Look closely at this part of ${p}: ${proof}${tier ? ` on ${tier}` : ''}.`
        : `Look closely at this part of ${p} — it turns a twenty-minute chore into two clicks.`,
    cta: (p, c) =>
      c ? `Tap the pinned comment for ${p} and use code ${c} when you sign up.`
        : `Tap the pinned comment or bio link to test ${p} yourself.`,
  },
  {
    hook: (p) => `[skeptical] Honest three-sentence review of ${p} from someone who hates bloated software.`,
    agitation: () => `I do not have patience for twenty settings panels just to finish one deliverable.`,
    solution: (p, proof, tier) =>
      proof
        ? `${p} stays out of the way and delivers ${proof}${tier ? ` (${tier})` : ''}.`
        : `${p} stays out of the way — open it, drop your inputs, and export clean work.`,
    cta: (p, c) =>
      c ? `${p} is linked in the first comment with code ${c} ready to copy.`
        : `${p} is linked in the first comment and bio if you want to check it out.`,
  },
];

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  return hash >>> 0;
}

export function pickNaturalUgcTemplate(seed: string, locale: 'en' | 'vi'): NaturalUgcTemplate {
  const pool = locale === 'vi' ? VI_NATURAL_UGC_TEMPLATES : EN_TEMPLATES;
  return pool[hashSeed(seed) % pool.length] ?? pool[0]!;
}

export function buildNaturalSceneNarration(params: {
  role: SceneRole;
  template: NaturalUgcTemplate;
  productName: string;
  proofStep?: string;
  pricingTier?: string;
  vanityCoupon?: string | null;
}): string {
  const { role, template, productName, proofStep, pricingTier, vanityCoupon } = params;
  if (role === 'hook') return template.hook(productName);
  if (role === 'agitation') return template.agitation(productName);
  if (role === 'solution') return template.solution(productName, proofStep, pricingTier);
  return template.cta(productName, vanityCoupon);
}
