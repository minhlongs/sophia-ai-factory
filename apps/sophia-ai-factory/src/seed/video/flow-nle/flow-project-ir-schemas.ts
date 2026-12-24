/**
 * Zod Schemas & Canonical Types for Sophia Flow Multi-Track NLE Project IR.
 *
 * Layer: seed/video/flow-nle (pure deterministic types & runtime validation)
 * @module seed/video/flow-nle/flow-project-ir-schemas
 */

import { z } from 'zod';

const HTTPS_URL_SCHEMA = z
  .string()
  .url()
  .refine((v) => {
    try {
      return new URL(v).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must use https protocol');

const HTTP_OR_HTTPS_URL_SCHEMA = z
  .string()
  .url()
  .refine((v) => {
    try {
      const p = new URL(v).protocol;
      return p === 'https:' || p === 'http:';
    } catch {
      return false;
    }
  }, 'URL must use http or https protocol');

export const FlowFocalKeyframeSchema = z.object({
  atMs: z.number().min(0),
  normX: z.number().min(0).max(1),
  normY: z.number().min(0).max(1),
  zoom: z.number().min(1).max(4),
  holdMs: z.number().min(0).max(10_000).optional(),
  label: z.string().max(120).optional(),
  sfx: z.enum(['ui_click', 'soft_whoosh']).optional(),
});

export type FlowFocalKeyframe = z.infer<typeof FlowFocalKeyframeSchema>;

export const FlowProductDemoSourceSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('screen_video'),
    videoUrl: HTTP_OR_HTTPS_URL_SCHEMA,
    focalClicks: z.array(FlowFocalKeyframeSchema).readonly(),
  }),
  z.object({
    kind: z.literal('interactive_steps'),
    screenshots: z.array(HTTP_OR_HTTPS_URL_SCHEMA).readonly(),
    steps: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]).readonly(),
    domain: z.string().min(1).max(160),
    productName: z.string().min(1).max(120),
    pricingSignal: z.string().max(120).optional(),
  }),
]);

export type FlowProductDemoSource = z.infer<typeof FlowProductDemoSourceSchema>;

export const SophiaFlowIngredientsSchema = z.object({
  personaId: z.string().min(1).max(120),
  kolPortraitHttpsUrl: HTTPS_URL_SCHEMA,
  kolStudioBackdropHttpsUrl: HTTPS_URL_SCHEMA.optional(),
  productDemoSource: FlowProductDemoSourceSchema,
});

export type SophiaFlowIngredients = z.infer<typeof SophiaFlowIngredientsSchema>;

export const FlowKolLayoutModeSchema = z.enum([
  'fullscreen',
  'split_bottom_40',
  'pip_bottom_right',
]);

export type FlowKolLayoutMode = z.infer<typeof FlowKolLayoutModeSchema>;

export const FlowKolLayoutSegmentSchema = z
  .object({
    startMs: z.number().min(0),
    endMs: z.number().positive(),
    mode: FlowKolLayoutModeSchema,
    videoUrl: HTTP_OR_HTTPS_URL_SCHEMA,
  })
  .refine((s) => s.endMs > s.startMs, 'KOL segment endMs must exceed startMs');

export type FlowKolLayoutSegment = z.infer<typeof FlowKolLayoutSegmentSchema>;

export const FlowCanvasSegmentSchema = z
  .object({
    startMs: z.number().min(0),
    endMs: z.number().positive(),
    kind: z.enum(['kol_primary', 'veo31_continuity', 'guided_micro_demo']),
    mediaUrl: HTTP_OR_HTTPS_URL_SCHEMA.optional(),
    stepIndex: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    focalKeyframes: z.array(FlowFocalKeyframeSchema).readonly().optional(),
    playbackRate: z.number().min(0.5).max(2.5).optional(),
  })
  .refine((s) => s.endMs > s.startMs, 'Canvas segment endMs must exceed startMs');

export type FlowCanvasSegment = z.infer<typeof FlowCanvasSegmentSchema>;

export const FlowCaptionWordSchema = z
  .object({
    word: z.string().min(1),
    startMs: z.number().min(0),
    endMs: z.number().positive(),
    emphasis: z.boolean().optional(),
  })
  .refine((w) => w.endMs >= w.startMs, 'Caption word endMs must be >= startMs');

export type FlowCaptionWord = z.infer<typeof FlowCaptionWordSchema>;

export const FlowOverlayCueSchema = z
  .object({
    kind: z.enum(['roi_pricing_pill', 'cta_coupon_toast']),
    startMs: z.number().min(0),
    endMs: z.number().positive(),
    headline: z.string().min(1).max(160),
    subline: z.string().max(180),
    couponCode: z.string().max(48).optional(),
  })
  .refine((c) => c.endMs > c.startMs, 'Overlay cue endMs must exceed startMs');

export type FlowOverlayCue = z.infer<typeof FlowOverlayCueSchema>;

export const FlowHandheldAuthenticitySchema = z.object({
  enabled: z.boolean(),
  intensity: z.number().min(0).max(1).optional(),
  punchInBoundariesMs: z.array(z.number().min(0)).readonly().optional(),
  jCutLeadMs: z.number().min(0).max(1_000).optional(),
});

export type FlowHandheldAuthenticity = z.infer<typeof FlowHandheldAuthenticitySchema>;

export const SophiaFlowProjectIRSchema = z.object({
  version: z.literal('1.0'),
  width: z.literal(1080),
  height: z.literal(1920),
  fps: z.literal(30),
  durationMs: z.number().min(18_000).max(26_000),
  persistentTopBadge: z.string().min(1).max(120),
  ingredients: SophiaFlowIngredientsSchema,
  kolTrack: z.array(FlowKolLayoutSegmentSchema).min(1).readonly(),
  canvasTrack: z.array(FlowCanvasSegmentSchema).min(1).readonly(),
  captionWords: z.array(FlowCaptionWordSchema).readonly(),
  overlays: z.array(FlowOverlayCueSchema).readonly(),
  audio: z.object({
    voiceoverUrl: HTTP_OR_HTTPS_URL_SCHEMA,
    ambientFoleyUrl: HTTP_OR_HTTPS_URL_SCHEMA.optional(),
    ambientGainDb: z.number().min(-60).max(0),
    sfxGainDb: z.number().min(-60).max(0),
  }),
  handheldAuthenticity: FlowHandheldAuthenticitySchema.optional(),
});

export type SophiaFlowProjectIR = z.infer<typeof SophiaFlowProjectIRSchema>;
