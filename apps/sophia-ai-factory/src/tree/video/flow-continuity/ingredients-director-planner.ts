/**
 * Google Flow Ingredients Director Planner (21.5s Anti-Ad SaaS Micro-Demo).
 *
 * Locks Ingredient 1 (canonical creator portrait + wardrobe/lighting) and
 * Ingredient 2 (3-stage interactive SaaS micro-demo focal plan, zero AI UI text),
 * plus an Anti-Slop Prompt Guard on all Veo 3.1 continuity prompts.
 *
 * Layer: tree (imports sibling tree/video/realism only — never land/forest)
 * @module tree/video/flow-continuity/ingredients-director-planner
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { assertHttpsMediaUrl } from '@/tree/video/realism/fal-queue-ssrf-client';

function assertSafeIngredientUrl(rawUrl: string, label: string): string {
  return assertSafePublicHttpsUrl(assertHttpsMediaUrl(rawUrl, label)).toString();
}

export const ANTI_SLOP_NEGATIVE_CONSTRAINTS =
  'no garbled text on screens, no random secondary actors, maintain exact reference character identity and studio lighting, no morphing faces, no synthetic AI dashboard text';

export const MICRO_DEMO_FOCAL_ZOOM = 1.85;

/** Structurally compatible with `SaasProofCard` without violating tree -> land boundary. */
export interface FlowSaasProofCardInput {
  readonly url: string;
  readonly title: string;
  readonly pricingSignals: readonly string[];
  readonly demoActionSteps: readonly [string, string, string];
  readonly ogImageUrl?: string;
}

export interface FlowIngredientsPlanInput {
  readonly kolPortraitHttpsUrl: string;
  readonly studioRefImageUrls?: readonly string[];
  readonly wardrobeDescriptor?: string;
  readonly studioLightingDescriptor?: string;
  readonly proofCard: FlowSaasProofCardInput;
  readonly customerScreenClipUrl?: string;
  readonly hookVisualAction?: string;
  readonly agitationVisualAction?: string;
  readonly ctaVisualAction?: string;
}

export interface LockedCreatorAnchor {
  readonly kolPortraitHttpsUrl: string;
  readonly ingredientsImageUrls: readonly string[];
  readonly wardrobeDescriptor: string;
  readonly studioLightingDescriptor: string;
  readonly identityLockClause: string;
}

export interface MicroDemoFocalPoint {
  readonly normX: number;
  readonly normY: number;
  readonly zoom: number;
}

export interface MicroDemoWorkflowStage {
  readonly index: 1 | 2 | 3;
  readonly stageKey: 'input_setup' | 'automation_trigger' | 'verified_output_pricing';
  readonly label: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly actionText: string;
  readonly pricingAnchor?: string;
  readonly focalPoint: MicroDemoFocalPoint;
  readonly backgroundMediaType: 'video' | 'image';
  readonly backgroundMediaUrl?: string;
  readonly allowAiGeneratedUiText: false;
}

export interface LockedFlowIngredientsPlan {
  readonly totalDurationSec: 21.5;
  readonly productTitle: string;
  readonly creatorAnchor: LockedCreatorAnchor;
  readonly microDemoStages: readonly [MicroDemoWorkflowStage, MicroDemoWorkflowStage, MicroDemoWorkflowStage];
  readonly antiSlopNegativePrompt: string;
  readonly guardedPrompts: {
    readonly hook: string;
    readonly agitationBroll: string;
    readonly ctaOutro: string;
  };
}

const DEFAULT_WARDROBE = 'minimalist dark crew-neck knitwear, natural everyday creator styling';
const DEFAULT_LIGHTING = 'warm softbox key light at 45 degrees in a clean modern home-office studio';

function sanitizeDescriptor(value: string | undefined, fallback: string): string {
  const cleaned = (value ?? '').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : fallback;
}

/** Enforces creator identity continuity and anti-slop negative constraints on a Veo 3.1 prompt. */
export function applyAntiSlopPromptGuard(sceneAction: string, creatorAnchor: LockedCreatorAnchor): string {
  const base = sceneAction.replace(/\s+/g, ' ').trim();
  return `${base} Continuity lock: ${creatorAnchor.identityLockClause}. Strict constraints: ${ANTI_SLOP_NEGATIVE_CONSTRAINTS}.`;
}

function buildCreatorAnchor(input: FlowIngredientsPlanInput): LockedCreatorAnchor {
  const portraitUrl = assertSafeIngredientUrl(input.kolPortraitHttpsUrl, 'kolPortraitHttpsUrl');
  const extraRefs = (input.studioRefImageUrls ?? [])
    .slice(0, 2)
    .map((url, idx) => assertSafeIngredientUrl(url, `studioRefImageUrls[${idx}]`));
  const wardrobeDescriptor = sanitizeDescriptor(input.wardrobeDescriptor, DEFAULT_WARDROBE);
  const studioLightingDescriptor = sanitizeDescriptor(input.studioLightingDescriptor, DEFAULT_LIGHTING);
  const identityLockClause =
    `Exact same single human creator from reference image wearing ${wardrobeDescriptor}, ` +
    `filmed in ${studioLightingDescriptor}`;

  return {
    kolPortraitHttpsUrl: portraitUrl,
    ingredientsImageUrls: [portraitUrl, ...extraRefs],
    wardrobeDescriptor,
    studioLightingDescriptor,
    identityLockClause,
  };
}

function resolveDemoBackground(input: FlowIngredientsPlanInput): { type: 'video' | 'image'; url?: string } {
  if (input.customerScreenClipUrl?.trim()) {
    return { type: 'video', url: assertSafeIngredientUrl(input.customerScreenClipUrl, 'customerScreenClipUrl') };
  }
  if (input.proofCard.ogImageUrl?.trim()) {
    return { type: 'image', url: assertSafeIngredientUrl(input.proofCard.ogImageUrl, 'proofCard.ogImageUrl') };
  }
  return { type: 'image', url: undefined };
}

function toWorkflowStage(
  cfg: {
    index: 1 | 2 | 3;
    stageKey: MicroDemoWorkflowStage['stageKey'];
    label: string;
    startSec: number;
    endSec: number;
    normX: number;
    normY: number;
    text: string;
    fallback: string;
    pricing?: string;
  },
  bg: { type: 'video' | 'image'; url?: string },
): MicroDemoWorkflowStage {
  return {
    index: cfg.index,
    stageKey: cfg.stageKey,
    label: cfg.label,
    startSec: cfg.startSec,
    endSec: cfg.endSec,
    actionText: sanitizeDescriptor(cfg.text, cfg.fallback),
    ...(cfg.pricing ? { pricingAnchor: cfg.pricing } : {}),
    focalPoint: { normX: cfg.normX, normY: cfg.normY, zoom: MICRO_DEMO_FOCAL_ZOOM },
    backgroundMediaType: bg.type,
    backgroundMediaUrl: bg.url,
    allowAiGeneratedUiText: false,
  };
}

/** Builds the locked Google Flow Ingredients Drawer for a 21.5s Anti-Ad SaaS Affiliate Micro-Demo. */
export function buildLockedFlowIngredientsPlan(input: FlowIngredientsPlanInput): LockedFlowIngredientsPlan {
  const creatorAnchor = buildCreatorAnchor(input);
  const bg = resolveDemoBackground(input);
  const [step1, step2, step3] = input.proofCard.demoActionSteps;
  const pricingAnchor = input.proofCard.pricingSignals[0]?.trim() || undefined;
  const productTitle = sanitizeDescriptor(input.proofCard.title, 'SaaS Workflow');

  const microDemoStages: readonly [MicroDemoWorkflowStage, MicroDemoWorkflowStage, MicroDemoWorkflowStage] = [
    toWorkflowStage({ index: 1, stageKey: 'input_setup', label: 'Input Setup', startSec: 3, endSec: 8, normX: 0.28, normY: 0.34, text: step1, fallback: `Configure ${productTitle} input` }, bg),
    toWorkflowStage({ index: 2, stageKey: 'automation_trigger', label: '1-Click Automation Trigger', startSec: 8, endSec: 13.5, normX: 0.52, normY: 0.5, text: step2, fallback: `Trigger 1-click automation in ${productTitle}` }, bg),
    toWorkflowStage({ index: 3, stageKey: 'verified_output_pricing', label: 'Verified Output & Pricing Anchor', startSec: 13.5, endSec: 18.5, normX: 0.72, normY: 0.64, text: step3, fallback: `Review verified ${productTitle} result`, pricing: pricingAnchor }, bg),
  ];

  const hookBase = sanitizeDescriptor(
    input.hookVisualAction,
    `9:16 vertical close-up of the creator speaking naturally to camera about ${productTitle}`,
  );
  const agitationBase = sanitizeDescriptor(
    input.agitationVisualAction,
    '9:16 over-the-shoulder shot of the same creator reacting candidly at their desk with laptop screen softly out of focus',
  );
  const ctaBase = sanitizeDescriptor(
    input.ctaVisualAction,
    '9:16 vertical medium shot of the same creator smiling warmly and gesturing downward toward the link',
  );

  return {
    totalDurationSec: 21.5,
    productTitle,
    creatorAnchor,
    microDemoStages,
    antiSlopNegativePrompt: ANTI_SLOP_NEGATIVE_CONSTRAINTS,
    guardedPrompts: {
      hook: applyAntiSlopPromptGuard(hookBase, creatorAnchor),
      agitationBroll: applyAntiSlopPromptGuard(agitationBase, creatorAnchor),
      ctaOutro: applyAntiSlopPromptGuard(ctaBase, creatorAnchor),
    },
  };
}
