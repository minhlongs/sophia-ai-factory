/**
 * Wave 111 — Non-Linear Agency Edit Decision List (EDL), Dual-Clock Coherence,
 * Copy-Budget & Anti-Template Gate, 5-Dimension Blind Taste Rubric, and 1-Checkpoint Preview HTML.
 *
 * Clean-room MIT port & adaptation:
 * - Portions ported from `noamdorr/saas-product-demo-video` (commit `c93c00ff44a65eea25ac1bb773a4565c68893ff9`, MIT License):
 *   creative-direction rules, Dual-Clock resolution, `check-copy` word-budget linter (`<= 4.5` wps,
 *   `<= 12`-word headlines, `<= 30`-word cards), `1-Checkpoint` preview HTML, and 5-Dimension Taste Review rubric.
 * - Portions adapted from `SamurAIGPT/open-ai-video-agent` (commit `890b0feac425e02ef8b8c8101d5580f4a1bfaca7`, MIT License):
 *   Controlled Single-Variable Ad Variant Matrix (`short_01..03`).
 * - Zero AGPL-3.0 code, zero `@remotion/*` dependencies, zero `muapi.ai` code.
 *
 * Layer: tree (imports zod + sibling tree types only)
 * @module tree/mcp-video-agent/agency-director/agency-edl-and-copy-gate
 */

import { z } from 'zod';
import type {
  MarketingStrategyBriefV1,
  SchwartzAwarenessStage,
} from '../marketing-execution/global-marketing-strategy-brief';

export const AGENCY_EDL_SCHEMA_VERSION = 'zai.agency_edl.v1' as const;

const ACTION_VERB_PATTERN =
  /\b(replaces?|turns?|cuts?|eliminates?|automates?|proves?|reveals?|converts?|shifts?|moves?|compresses?|collapses?|shows?|tracks?|recovers?|removes?|ships?|builds?|saves?|transforms?|switches?)\b/i;

const BUZZWORD_ONLY_ARGUMENT_PATTERN =
  /^(?:a\s+)?(?:cinematic|apple[- ]?like|premium|sleek|modern|stunning|ultra[- ]?polished|high[- ]?converting|viral|luxury|next[- ]?gen|epic|amazing|beautiful|engaging|professional|dynamic|innovative|video|demo|showcase|experience|story|film|ad|commercial|clip|reel|short|\s|,|-)+$/i;

const TEMPLATE_SLOP_PATTERNS: ReadonlyArray<{ readonly label: string; readonly pattern: RegExp }> = [
  { label: 'unlock the power of', pattern: /\bunlock\s+the\s+power\s+of\b/i },
  { label: 'revolutionize your', pattern: /\brevolutionize\s+your\b/i },
  { label: 'game-changer', pattern: /\bgame[- ]?changer\b/i },
  { label: 'not just a', pattern: /\bnot\s+just\s+a\b/i },
  { label: 'supercharge your', pattern: /\bsupercharge\s+your\b/i },
  { label: 'seamless synergy', pattern: /\bseamless\s+synergy\b/i },
  { label: 'acme corp', pattern: /\bacme\s+corp\b/i },
  { label: 'dunder mifflin', pattern: /\bdunder\s+mifflin\b/i },
  { label: 'lorem ipsum', pattern: /\blorem\s+ipsum\b/i },
];

export const AgencyPresentationModeSchema = z.enum(['kol_and_screen', 'screen_only']);
export type AgencyPresentationMode = z.infer<typeof AgencyPresentationModeSchema>;

export const AgencyClockModeSchema = z.enum(['narrative_word_timings', 'soundtrack_backbeat']);
export type AgencyClockMode = z.infer<typeof AgencyClockModeSchema>;

export const AgencySignatureMoveSchema = z.enum([
  'focal_card_push_through',
  'split_metric_counter_reveal',
  'directional_mask_handoff',
  'cursor_zoom_punch_payoff',
]);
export type AgencySignatureMove = z.infer<typeof AgencySignatureMoveSchema>;

export const AgencyBeatRoleSchema = z.enum([
  'pattern_interrupt',
  'pain_visualization',
  'product_focal_reveal',
  'verifiable_proof',
  'value_roi_delta',
  'transparent_offer_cta',
]);
export type AgencyBeatRole = z.infer<typeof AgencyBeatRoleSchema>;

export const AgencyVisualModeSchema = z.enum([
  'live_cdp_screencast',
  'dom_focal_card_1_6x',
  'kol_a_roll',
  'veo_b_roll',
]);
export type AgencyVisualMode = z.infer<typeof AgencyVisualModeSchema>;

export const AgencyTransitionVerbSchema = z.enum([
  'hard_backbeat_cut',
  'push_through_zoom',
  'directional_mask_wipe',
  'j_cut_audio_prelap',
  'centroid_match_cut',
  'flf2v_screen_portal_push',
  'jianying_velocity_whip',
  'glass_card_occlusion_wipe',
  'anamorphic_specular_flash',
  'liubai_silence_drop_cut',
  'l_cut_visual_prelap',
]);
export type AgencyTransitionVerb = z.infer<typeof AgencyTransitionVerbSchema>;

export const AgencySfxKindSchema = z.enum(['thump', 'swell', 'ping', 'tick', 'click']);
export type AgencySfxKind = z.infer<typeof AgencySfxKindSchema>;

export const AgencySfxCueSchema = z.object({
  kind: AgencySfxKindSchema,
  atOffsetSec: z.number().min(0).max(30),
});
export type AgencySfxCue = z.infer<typeof AgencySfxCueSchema>;

export const AgencyEdlBeatSchema = z
  .object({
    beatId: z.string().trim().min(2).max(64),
    role: AgencyBeatRoleSchema,
    viewerTakeaway: z.string().trim().min(8).max(240),
    visualMode: AgencyVisualModeSchema,
    meaningfulObject: z.string().trim().min(4).max(160),
    changeAndConsequence: z.string().trim().min(8).max(240),
    readingHoldSec: z.number().min(1.0).max(20),
    durationSec: z.number().min(1.5).max(30),
    transitionVerb: AgencyTransitionVerbSchema,
    cutFramePrePopulated: z.literal(true),
    onScreenHeadline: z.string().trim().min(1).max(160).optional(),
    onScreenCardCopy: z.string().trim().min(1).max(320).optional(),
    claimProvenance: z.enum([
      'sourced_dom_fact',
      'deep_research_verified',
      'operator_supplied_fact',
    ]),
    sfxCues: z.array(AgencySfxCueSchema).max(3),
  })
  .superRefine((beat, ctx) => {
    if (beat.readingHoldSec > beat.durationSec) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'readingHoldSec cannot exceed durationSec.',
        path: ['readingHoldSec'],
      });
    }
    for (let i = 0; i < beat.sfxCues.length; i += 1) {
      if (beat.sfxCues[i].atOffsetSec > beat.durationSec) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'sfxCue atOffsetSec cannot exceed beat durationSec.',
          path: ['sfxCues', i, 'atOffsetSec'],
        });
      }
    }
    const tickOffsets = beat.sfxCues
      .filter((cue) => cue.kind === 'tick')
      .map((cue) => cue.atOffsetSec)
      .sort((a, b) => a - b);
    for (let i = 0; i + 2 < tickOffsets.length; i += 1) {
      if (tickOffsets[i + 2] - tickOffsets[i] <= 1.0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Consecutive tick SFX spam (> 2 ticks within 1.0s) is forbidden.',
          path: ['sfxCues'],
        });
        break;
      }
    }
  });
export type AgencyEdlBeat = z.infer<typeof AgencyEdlBeatSchema>;

export const ControlledVariantSlotSchema = z.object({
  slot: z.enum(['short_01', 'short_02', 'short_03']),
  variantValue: z.string().trim().min(4).max(180),
  subIdSuffix: z.string().regex(/^[A-Za-z0-9_-]{3,32}$/),
  measurementHypothesis: z.string().trim().min(10).max(280),
});
export type ControlledVariantSlot = z.infer<typeof ControlledVariantSlotSchema>;

export const ControlledVariantMatrixSchema = z
  .object({
    changedVariable: z.enum([
      'hook_archetype',
      'opening_visual_frame',
      'proof_beat_order',
      'cta_framing',
    ]),
    unchangedControls: z
      .array(z.string().trim().min(2).max(80))
      .min(2)
      .refine(
        (controls) =>
          controls.includes('product_ui_proof') && controls.includes('verified_claims'),
        {
          message:
            'unchangedControls must lock both "product_ui_proof" and "verified_claims" for valid single-variable testing.',
        },
      ),
    variants: z.array(ControlledVariantSlotSchema).length(3),
  })
  .superRefine((matrix, ctx) => {
    const slots = new Set(matrix.variants.map((v) => v.slot));
    if (slots.size !== 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'controlledVariantMatrix.variants must contain distinct short_01, short_02, short_03 slots.',
        path: ['variants'],
      });
    }
    const subIds = new Set(matrix.variants.map((v) => v.subIdSuffix.toLowerCase()));
    if (subIds.size !== 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'controlledVariantMatrix.variants must have 3 distinct subIdSuffix values.',
        path: ['variants'],
      });
    }
  });
export type ControlledVariantMatrix = z.infer<typeof ControlledVariantMatrixSchema>;

export const AgencyEdlV1Schema = z
  .object({
    schemaVersion: z.literal(AGENCY_EDL_SCHEMA_VERSION).default(AGENCY_EDL_SCHEMA_VERSION),
    visualArgument: z
      .string()
      .trim()
      .min(16)
      .max(320)
      .refine(
        (val) => ACTION_VERB_PATTERN.test(val) && !BUZZWORD_ONLY_ARGUMENT_PATTERN.test(val),
        {
          message:
            'visualArgument must state an observable transformation with a concrete action verb (not vague buzzwords).',
        },
      ),
    presentationMode: AgencyPresentationModeSchema,
    clockMode: AgencyClockModeSchema,
    cutsPerMinute: z.number().min(4).max(30).optional(),
    minShotDurationSec: z.number().min(1.5).max(15).optional(),
    tonalArc: z.object({
      problemTone: z.literal('dark_ink'),
      workTone: z.literal('mid_slate'),
      resolutionTone: z.literal('bright_clarity'),
    }),
    oneSignatureMove: AgencySignatureMoveSchema,
    oneAccentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    beats: z.array(AgencyEdlBeatSchema).min(3).max(7),
    controlledVariantMatrix: ControlledVariantMatrixSchema,
  })
  .superRefine((edl, ctx) => {
    if (edl.presentationMode === 'kol_and_screen' && edl.clockMode !== 'narrative_word_timings') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Dual-Clock conflict: presentationMode="kol_and_screen" must use clockMode="narrative_word_timings" so music beat-grid does not fight voiceover.',
        path: ['clockMode'],
      });
    }
    if (edl.clockMode === 'soundtrack_backbeat') {
      const totalSec = edl.beats.reduce((sum, b) => sum + b.durationSec, 0);
      const effectiveCpm =
        edl.cutsPerMinute ?? (totalSec > 0 ? (edl.beats.length / totalSec) * 60 : 0);
      if (effectiveCpm < 8 || effectiveCpm > 15) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `soundtrack_backbeat requires cutsPerMinute in 8..15 (got ${effectiveCpm.toFixed(1)}).`,
          path: ['cutsPerMinute'],
        });
      }
      const effectiveMinShot =
        edl.minShotDurationSec ?? Math.min(...edl.beats.map((b) => b.durationSec));
      if (effectiveMinShot < 3.5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `soundtrack_backbeat requires minShotDurationSec >= 3.5s (got ${effectiveMinShot}s).`,
          path: ['minShotDurationSec'],
        });
      }
      for (let i = 0; i < edl.beats.length; i += 1) {
        if (edl.beats[i].durationSec < 3.5) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `soundtrack_backbeat beat "${edl.beats[i].beatId}" durationSec must be >= 3.5s.`,
            path: ['beats', i, 'durationSec'],
          });
        }
      }
    }
  });
export type AgencyEdlV1 = z.infer<typeof AgencyEdlV1Schema>;

export interface CompileDefaultAgencyEdlInput {
  readonly productDomain: string;
  readonly productName?: string;
  readonly presentationMode?: AgencyPresentationMode;
  readonly targetSchwartzStage?: SchwartzAwarenessStage;
  readonly buyingTrigger?: string;
  readonly concreteJobToBeDone?: string;
  readonly primaryAdvantage?: string;
  readonly offerSummary?: string;
  readonly oneAccentHex?: string;
  readonly oneSignatureMove?: AgencySignatureMove;
  readonly brief?: MarketingStrategyBriefV1;
}

function sanitizeSubIdToken(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  return slug || 'offer';
}

function buildBeatSequenceForStage(stage: SchwartzAwarenessStage): readonly AgencyBeatRole[] {
  if (stage === 'problem_aware') {
    return [
      'pattern_interrupt',
      'pain_visualization',
      'product_focal_reveal',
      'verifiable_proof',
      'transparent_offer_cta',
    ];
  }
  if (stage === 'product_aware' || stage === 'most_aware') {
    return [
      'pattern_interrupt',
      'verifiable_proof',
      'value_roi_delta',
      'product_focal_reveal',
      'transparent_offer_cta',
    ];
  }
  return [
    'pattern_interrupt',
    'product_focal_reveal',
    'verifiable_proof',
    'value_roi_delta',
    'transparent_offer_cta',
  ];
}

export function compileDefaultAgencyEdlFromBrief(input: CompileDefaultAgencyEdlInput): AgencyEdlV1 {
  const domain = input.productDomain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'product.app';
  const brand = input.productName?.trim() || domain.split('.')[0] || 'Product';
  const presentationMode: AgencyPresentationMode = input.presentationMode ?? 'kol_and_screen';
  const clockMode: AgencyClockMode =
    presentationMode === 'kol_and_screen' ? 'narrative_word_timings' : 'soundtrack_backbeat';
  const stage: SchwartzAwarenessStage =
    input.targetSchwartzStage ?? input.brief?.awarenessAndVoc.targetSchwartzStage ?? 'solution_aware';

  const trigger =
    input.buyingTrigger?.trim() ||
    input.brief?.primaryIcp.buyingTrigger ||
    'Manual workflow delays and rising per-seat tool costs';
  const job =
    input.concreteJobToBeDone?.trim() ||
    input.brief?.primaryIcp.concreteJobToBeDone ||
    `Complete the core workflow inside ${brand} in minutes`;
  const advantage =
    input.primaryAdvantage?.trim() ||
    input.brief?.competitorSwitchingWedge.primaryAdvantage ||
    `${brand} replaces fragmented manual steps with one verifiable screen`;
  const offer =
    input.offerSummary?.trim() ||
    input.brief?.offerAndBehavioralCounter.ethicalCounterMove ||
    `Verify ${brand} public pricing and partner terms on ${domain}`;

  const beatRoles = buildBeatSequenceForStage(stage);
  const baseDurSec = clockMode === 'soundtrack_backbeat' ? 5.0 : 4.5;
  const isScreenOnly = presentationMode === 'screen_only';

  const beatCatalog: Record<AgencyBeatRole, Omit<AgencyEdlBeat, 'beatId'>> = {
    pattern_interrupt: {
      role: 'pattern_interrupt',
      viewerTakeaway: `Spot the hidden cost of ${trigger.slice(0, 120)}`,
      visualMode: isScreenOnly ? 'dom_focal_card_1_6x' : 'kol_a_roll',
      meaningfulObject: `${brand} live focal interface card`,
      changeAndConsequence: `Cuts directly from stalled manual workflow into ${brand} active state`,
      readingHoldSec: 1.4,
      durationSec: baseDurSec,
      transitionVerb: 'hard_backbeat_cut',
      cutFramePrePopulated: true,
      onScreenHeadline: `Stop paying for manual bottlenecks`,
      onScreenCardCopy: `${brand} replaces fragmented steps in one live view.`,
      claimProvenance: 'sourced_dom_fact',
      sfxCues: [{ kind: 'thump', atOffsetSec: 0.04 }],
    },
    pain_visualization: {
      role: 'pain_visualization',
      viewerTakeaway: 'See why legacy tabs leak time and budget every week',
      visualMode: 'dom_focal_card_1_6x',
      meaningfulObject: 'Cost and delay comparison row',
      changeAndConsequence: 'Highlights the exact manual bottleneck before switching',
      readingHoldSec: 1.5,
      durationSec: baseDurSec,
      transitionVerb: 'j_cut_audio_prelap',
      cutFramePrePopulated: true,
      onScreenHeadline: 'Where hours disappear each week',
      onScreenCardCopy: trigger.slice(0, 110),
      claimProvenance: 'deep_research_verified',
      sfxCues: [{ kind: 'tick', atOffsetSec: 0.4 }],
    },
    product_focal_reveal: {
      role: 'product_focal_reveal',
      viewerTakeaway: `Watch ${brand} execute the workflow on live UI at 1.6x scale`,
      visualMode: 'live_cdp_screencast',
      meaningfulObject: `${domain} primary workspace controls`,
      changeAndConsequence: `Cursor clicks trigger immediate visible state update for ${brand}`,
      readingHoldSec: 1.6,
      durationSec: clockMode === 'soundtrack_backbeat' ? 5.5 : 5.0,
      transitionVerb: 'push_through_zoom',
      cutFramePrePopulated: true,
      onScreenHeadline: `${brand} live workspace walkthrough`,
      onScreenCardCopy: job.slice(0, 110),
      claimProvenance: 'sourced_dom_fact',
      sfxCues: [
        { kind: 'swell', atOffsetSec: 0.2 },
        { kind: 'click', atOffsetSec: 1.5 },
      ],
    },
    verifiable_proof: {
      role: 'verifiable_proof',
      viewerTakeaway: 'Confirm real pricing and verified output directly from live DOM',
      visualMode: 'dom_focal_card_1_6x',
      meaningfulObject: `${domain} verified pricing and metrics card`,
      changeAndConsequence: 'Locks verifiable numbers on screen with zero invented claims',
      readingHoldSec: 1.6,
      durationSec: baseDurSec,
      transitionVerb: 'directional_mask_wipe',
      cutFramePrePopulated: true,
      onScreenHeadline: 'Verified product proof on screen',
      onScreenCardCopy: advantage.slice(0, 110),
      claimProvenance: 'sourced_dom_fact',
      sfxCues: [{ kind: 'ping', atOffsetSec: 0.9 }],
    },
    value_roi_delta: {
      role: 'value_roi_delta',
      viewerTakeaway: 'Compare before-and-after payback inside 30 days',
      visualMode: 'dom_focal_card_1_6x',
      meaningfulObject: '30-day payback delta metric card',
      changeAndConsequence: 'Shows concrete time and seat cost reduction side by side',
      readingHoldSec: 1.5,
      durationSec: baseDurSec,
      transitionVerb: 'hard_backbeat_cut',
      cutFramePrePopulated: true,
      onScreenHeadline: 'Clear 30-day payback math',
      onScreenCardCopy: `Compare ${brand} published plan cost against legacy tool sprawl.`,
      claimProvenance: 'deep_research_verified',
      sfxCues: [{ kind: 'tick', atOffsetSec: 0.5 }],
    },
    transparent_offer_cta: {
      role: 'transparent_offer_cta',
      viewerTakeaway: `Check honest fit and test ${brand} via the tracked partner link`,
      visualMode: isScreenOnly ? 'dom_focal_card_1_6x' : 'kol_a_roll',
      meaningfulObject: `${brand} transparent offer and fit checklist`,
      changeAndConsequence: 'Guides qualified buyers to inspect pricing and start with clear expectations',
      readingHoldSec: 1.5,
      durationSec: baseDurSec,
      transitionVerb: 'j_cut_audio_prelap',
      cutFramePrePopulated: true,
      onScreenHeadline: `Inspect ${brand} fit and pricing`,
      onScreenCardCopy: offer.slice(0, 110),
      claimProvenance: 'operator_supplied_fact',
      sfxCues: [{ kind: 'ping', atOffsetSec: 0.6 }],
    },
  };

  const beats: AgencyEdlBeat[] = beatRoles.map((role, index) => ({
    beatId: `beat_${String(index + 1).padStart(2, '0')}_${role}`,
    ...beatCatalog[role],
  }));

  const slug = sanitizeSubIdToken(domain);

  return AgencyEdlV1Schema.parse({
    schemaVersion: AGENCY_EDL_SCHEMA_VERSION,
    visualArgument: `${brand} replaces manual workflow bottlenecks with a live 1.6x focal product proof that shows measurable payback on ${domain}.`,
    presentationMode,
    clockMode,
    ...(clockMode === 'soundtrack_backbeat'
      ? { cutsPerMinute: 12, minShotDurationSec: 3.5 }
      : {}),
    tonalArc: {
      problemTone: 'dark_ink',
      workTone: 'mid_slate',
      resolutionTone: 'bright_clarity',
    },
    oneSignatureMove: input.oneSignatureMove ?? 'focal_card_push_through',
    oneAccentHex: input.oneAccentHex ?? '#6366F1',
    beats,
    controlledVariantMatrix: {
      changedVariable: 'hook_archetype',
      unchangedControls: ['product_ui_proof', 'verified_claims', 'transparent_offer_cta'],
      variants: [
        {
          slot: 'short_01',
          variantValue: 'Problem-Aware cost/time leak pattern interrupt',
          subIdSuffix: `${slug}_v1_pain`,
          measurementHypothesis:
            'Opening on the quantified manual bottleneck lifts 3-second hold rate among problem-aware buyers.',
        },
        {
          slot: 'short_02',
          variantValue: 'Solution-Aware live 1.6x DOM focal UI speedrun',
          subIdSuffix: `${slug}_v2_ui`,
          measurementHypothesis:
            'Showing real live UI transformation in frame 0 lifts qualified outbound SubID CTR.',
        },
        {
          slot: 'short_03',
          variantValue: 'Product-Aware honest switching wedge and payback math',
          subIdSuffix: `${slug}_v3_roi`,
          measurementHypothesis:
            'Leading with transparent best-for/not-ideal-for payback math lifts trial-to-paid conversion.',
        },
      ],
    },
  });
}

export interface AgencyCopyAndTemplateGateInput {
  readonly runtimeSec?: number;
  readonly headlines?: readonly string[];
  readonly cards?: readonly string[];
  readonly extraCopy?: readonly string[];
  readonly accentHexesInFrame?: readonly string[];
  readonly edl?: AgencyEdlV1;
  readonly maxWordsPerSecond?: number;
  readonly maxHeadlineWords?: number;
  readonly maxCardWords?: number;
}

export interface AgencyCopyViolation {
  readonly index: number;
  readonly text: string;
  readonly wordCount: number;
  readonly limit: number;
}

export interface AgencyCopyAndTemplateGateResult {
  readonly passed: boolean;
  readonly totalOnScreenWords: number;
  readonly runtimeSec: number;
  readonly wordsPerSecond: number;
  readonly maxWordsPerSecond: number;
  readonly headlineViolations: readonly AgencyCopyViolation[];
  readonly cardViolations: readonly AgencyCopyViolation[];
  readonly templateSlopTells: readonly string[];
  readonly reasons: readonly string[];
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function evaluateAgencyCopyAndTemplateGate(
  input: AgencyCopyAndTemplateGateInput,
): AgencyCopyAndTemplateGateResult {
  const maxWordsPerSecond = input.maxWordsPerSecond ?? 4.5;
  const maxHeadlineWords = input.maxHeadlineWords ?? 12;
  const maxCardWords = input.maxCardWords ?? 30;

  const headlines: string[] = [
    ...(input.headlines ?? []),
    ...(input.edl?.beats.map((b) => b.onScreenHeadline).filter((v): v is string => Boolean(v)) ?? []),
  ];
  const cards: string[] = [
    ...(input.cards ?? []),
    ...(input.edl?.beats.map((b) => b.onScreenCardCopy).filter((v): v is string => Boolean(v)) ?? []),
  ];
  const extraCopy: string[] = [...(input.extraCopy ?? [])];

  const runtimeSec =
    input.runtimeSec ??
    (input.edl ? input.edl.beats.reduce((sum, b) => sum + b.durationSec, 0) : 0);

  const headlineViolations: AgencyCopyViolation[] = [];
  headlines.forEach((text, index) => {
    const wc = countWords(text);
    if (wc > maxHeadlineWords) {
      headlineViolations.push({ index, text, wordCount: wc, limit: maxHeadlineWords });
    }
  });

  const cardViolations: AgencyCopyViolation[] = [];
  cards.forEach((text, index) => {
    const wc = countWords(text);
    if (wc > maxCardWords) {
      cardViolations.push({ index, text, wordCount: wc, limit: maxCardWords });
    }
  });

  const allText = [...headlines, ...cards, ...extraCopy];
  const totalOnScreenWords = allText.reduce((sum, item) => sum + countWords(item), 0);
  const safeRuntime = runtimeSec > 0 ? runtimeSec : 1;
  const wordsPerSecond = Math.round((totalOnScreenWords / safeRuntime) * 100) / 100;

  const joined = allText.join(' \n ');
  const templateSlopTells: string[] = [];
  for (const rule of TEMPLATE_SLOP_PATTERNS) {
    if (rule.pattern.test(joined)) {
      templateSlopTells.push(rule.label);
    }
  }

  const distinctAccents = new Set(
    (input.accentHexesInFrame ?? []).map((hex) => hex.trim().toLowerCase()).filter(Boolean),
  );
  if (distinctAccents.size > 1) {
    templateSlopTells.push(
      `multiple_competing_accents_in_frame (${Array.from(distinctAccents).join(', ')})`,
    );
  }

  const reasons: string[] = [];
  if (runtimeSec <= 0) {
    reasons.push('runtimeSec must be > 0.');
  }
  if (wordsPerSecond > maxWordsPerSecond) {
    reasons.push(
      `On-screen word rate ${wordsPerSecond} wps exceeds ceiling ${maxWordsPerSecond} wps (${totalOnScreenWords} words / ${safeRuntime}s).`,
    );
  }
  if (headlineViolations.length > 0) {
    reasons.push(
      `${headlineViolations.length} headline(s) exceed ${maxHeadlineWords}-word ceiling.`,
    );
  }
  if (cardViolations.length > 0) {
    reasons.push(`${cardViolations.length} card(s) exceed ${maxCardWords}-word ceiling.`);
  }
  if (templateSlopTells.length > 0) {
    reasons.push(`Template slop detected: ${templateSlopTells.join(', ')}.`);
  }

  return {
    passed: reasons.length === 0,
    totalOnScreenWords,
    runtimeSec,
    wordsPerSecond,
    maxWordsPerSecond,
    headlineViolations,
    cardViolations,
    templateSlopTells,
    reasons,
  };
}

export interface FiveDimensionTasteRubricInput {
  readonly specificity: boolean;
  readonly clarity: boolean;
  readonly continuity: boolean;
  readonly contrast: boolean;
  readonly finish: boolean;
  readonly couldSwapLogoToUnrelatedSaas: boolean;
  readonly notes?: Partial<
    Record<'specificity' | 'clarity' | 'continuity' | 'contrast' | 'finish', string>
  >;
}

export interface FiveDimensionTasteRubricResult {
  readonly passed: boolean;
  readonly passedCount: number;
  readonly failedDimensions: readonly string[];
  readonly logoSwapFailure: boolean;
  readonly verdict: 'TASTE_PASS' | 'TASTE_REJECTED';
}

export function evaluateFiveDimensionTasteRubric(
  input: FiveDimensionTasteRubricInput,
): FiveDimensionTasteRubricResult {
  const dims: ReadonlyArray<
    readonly ['specificity' | 'clarity' | 'continuity' | 'contrast' | 'finish', boolean]
  > = [
    ['specificity', input.specificity],
    ['clarity', input.clarity],
    ['continuity', input.continuity],
    ['contrast', input.contrast],
    ['finish', input.finish],
  ];

  const failedDimensions = dims.filter(([, ok]) => !ok).map(([name]) => name);
  const logoSwapFailure = input.couldSwapLogoToUnrelatedSaas === true;
  if (logoSwapFailure && !failedDimensions.includes('specificity')) {
    failedDimensions.unshift('specificity');
  }

  const passed = !logoSwapFailure && failedDimensions.length === 0;
  return {
    passed,
    passedCount: 5 - failedDimensions.length,
    failedDimensions,
    logoSwapFailure,
    verdict: passed ? 'TASTE_PASS' : 'TASTE_REJECTED',
  };
}

export interface OneCheckpointPreviewHtmlInput {
  readonly campaignTitle: string;
  readonly previewVideoSrc: string;
  readonly candidateAlphaVideoSrc?: string;
  readonly candidateBetaVideoSrc?: string;
  readonly candidateAlphaRevealLabel?: string;
  readonly candidateBetaRevealLabel?: string;
  readonly beatScripts: ReadonlyArray<{
    readonly beatId: string;
    readonly role: string;
    readonly spokenOrCardText: string;
  }>;
  readonly metrics: {
    readonly wordsPerSecond: number;
    readonly avDriftSec: number;
    readonly sfxCueCount: number;
    readonly unplannedJerkCount: number;
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOneCheckpointPreviewHtml(input: OneCheckpointPreviewHtmlInput): string {
  const title = escapeHtml(input.campaignTitle);
  const previewSrc = escapeHtml(input.previewVideoSrc);
  const alphaSrc = escapeHtml(input.candidateAlphaVideoSrc ?? input.previewVideoSrc);
  const betaSrc = escapeHtml(input.candidateBetaVideoSrc ?? input.previewVideoSrc);
  const alphaReveal = escapeHtml(input.candidateAlphaRevealLabel ?? 'Variant A');
  const betaReveal = escapeHtml(input.candidateBetaRevealLabel ?? 'Variant B');

  const scriptRows = input.beatScripts
    .map(
      (b) =>
        `<tr><td><code>${escapeHtml(b.beatId)}</code></td><td>${escapeHtml(b.role)}</td><td>${escapeHtml(b.spokenOrCardText)}</td></tr>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>1-Checkpoint Preview — ${title}</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090A10; color: #F8F9FC; padding: 24px; line-height: 1.5; }
  .wrap { max-width: 1080px; margin: 0 auto; }
  h1, h2 { margin: 0 0 12px; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin: 16px 0 24px; }
  .metric { background: #141724; border: 1px solid #262B40; border-radius: 10px; padding: 14px; }
  .metric .k { font-size: 12px; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.04em; }
  .metric .v { font-size: 22px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
  video { width: 100%; max-height: 460px; background: #000; border-radius: 10px; border: 1px solid #262B40; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0 28px; background: #141724; border-radius: 10px; overflow: hidden; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #262B40; vertical-align: top; }
  th { font-size: 12px; text-transform: uppercase; color: #94A3B8; }
  .ballot { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; margin-top: 16px; }
  .card { background: #141724; border: 1px solid #262B40; border-radius: 12px; padding: 16px; }
  button { background: #6366F1; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; margin-top: 10px; }
  .reveal { margin-top: 10px; color: #A5B4FC; font-size: 14px; display: none; }
</style>
</head>
<body>
<div class="wrap">
  <h1>1-Checkpoint Preview: ${title}</h1>
  <p>Scene 1 (Opening) + First Product Scene verification before full 4-video render.</p>
  <video controls playsinline preload="metadata" src="${previewSrc}"></video>

  <div class="grid">
    <div class="metric"><div class="k">Words / Sec</div><div class="v">${escapeHtml(String(input.metrics.wordsPerSecond))}</div></div>
    <div class="metric"><div class="k">A/V Drift (s)</div><div class="v">${escapeHtml(String(input.metrics.avDriftSec))}</div></div>
    <div class="metric"><div class="k">Foley SFX Cues</div><div class="v">${escapeHtml(String(input.metrics.sfxCueCount))}</div></div>
    <div class="metric"><div class="k">Unplanned Jerks</div><div class="v">${escapeHtml(String(input.metrics.unplannedJerkCount))}</div></div>
  </div>

  <h2>Verbatim Beat Script</h2>
  <table>
    <thead><tr><th>Beat</th><th>Role</th><th>Copy / Narration</th></tr></thead>
    <tbody>${scriptRows}</tbody>
  </table>

  <h2>Blind A/B Human Review Ballot</h2>
  <p>Version and author tags stay hidden until you lock a pick.</p>
  <div class="ballot">
    <div class="card">
      <h3>Candidate_Alpha</h3>
      <video controls playsinline preload="metadata" src="${alphaSrc}"></video>
      <button type="button" data-pick="Candidate_Alpha">Select Candidate_Alpha</button>
      <div class="reveal" data-blind-reveal="alpha">Revealed identity: ${alphaReveal}</div>
    </div>
    <div class="card">
      <h3>Candidate_Beta</h3>
      <video controls playsinline preload="metadata" src="${betaSrc}"></video>
      <button type="button" data-pick="Candidate_Beta">Select Candidate_Beta</button>
      <div class="reveal" data-blind-reveal="beta">Revealed identity: ${betaReveal}</div>
    </div>
  </div>
  <p id="ballot-status" aria-live="polite"></p>
</div>
<script>
  document.querySelectorAll('button[data-pick]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pick = btn.getAttribute('data-pick') || '';
      document.querySelectorAll('.reveal').forEach(function (el) { el.style.display = 'block'; });
      var status = document.getElementById('ballot-status');
      if (status) { status.textContent = 'Locked blind selection: ' + pick; }
    });
  });
</script>
</body>
</html>`;
}
