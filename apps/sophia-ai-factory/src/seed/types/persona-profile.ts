/**
 * KOL Persona Vault, Hybrid 20/80 Scene Graph, and Hook Vault Contracts.
 *
 * Layer: seed/types (Foundational Primitives — zero imports from tree/forest/land)
 * @module seed/types/persona-profile
 */

import { z } from 'zod';

export const PERSONA_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{1,80}$/;

export const AnchorStackItemSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  tagline: z.string().max(240).default(''),
  trackLinkId: z.string().regex(/^[a-zA-Z0-9]{8}$/).optional(),
  destinationUrl: z
    .string()
    .url()
    .refine((value) => {
      try {
        const proto = new URL(value).protocol;
        return proto === 'https:' || proto === 'http:';
      } catch {
        return false;
      }
    }, 'destinationUrl must use http or https')
    .optional(),
  vanityCoupon: z.string().max(64).optional(),
  recurringPct: z.number().min(0).max(100).optional(),
  network: z.string().max(40).optional(),
});

export type AnchorStackItem = z.infer<typeof AnchorStackItemSchema>;

export const ToneRulesSchema = z.object({
  voiceStyle: z.string().max(120).optional(),
  catchphrases: z.array(z.string().max(120)).max(12).optional(),
  forbiddenPhrases: z.array(z.string().max(120)).max(12).optional(),
  pacingWpm: z.number().int().min(100).max(240).optional(),
});

export type ToneRules = z.infer<typeof ToneRulesSchema>;

export const PersonaProfileCreateSchema = z.object({
  slug: z.string().regex(PERSONA_SLUG_REGEX, 'Slug must be 2-81 lowercase alphanumeric/hyphen/underscore chars'),
  displayName: z.string().min(1).max(120),
  niche: z.string().min(1).max(80).default('saas_global'),
  heygenAvatarLookId: z.string().trim().min(1).max(128).nullable().optional(),
  elevenlabsVoiceId: z.string().trim().min(1).max(128).nullable().optional(),
  anchorStack: z.array(AnchorStackItemSchema).max(12).default([]),
  contrarianThesis: z.string().max(1000).default(''),
  toneRules: ToneRulesSchema.default({}),
  productionMode: z.boolean().default(true),
});

export type PersonaProfileCreateInput = z.infer<typeof PersonaProfileCreateSchema>;

/**
 * Explicit partial update schema with zero `.default(...)` values so omitted
 * keys parse as `undefined` and never silently wipe stored columns on PATCH.
 */
export const PersonaProfileUpdateSchema = z.object({
  slug: z
    .string()
    .regex(PERSONA_SLUG_REGEX, 'Slug must be 2-81 lowercase alphanumeric/hyphen/underscore chars')
    .optional(),
  displayName: z.string().min(1).max(120).optional(),
  niche: z.string().min(1).max(80).optional(),
  heygenAvatarLookId: z.string().trim().min(1).max(128).nullable().optional(),
  elevenlabsVoiceId: z.string().trim().min(1).max(128).nullable().optional(),
  anchorStack: z.array(AnchorStackItemSchema).max(12).optional(),
  contrarianThesis: z.string().max(1000).optional(),
  toneRules: ToneRulesSchema.optional(),
  productionMode: z.boolean().optional(),
});

export type PersonaProfileUpdateInput = z.infer<typeof PersonaProfileUpdateSchema>;

export interface PersonaProfile {
  id: string;
  tenantId: string;
  slug: string;
  displayName: string;
  niche: string;
  heygenAvatarLookId: string | null;
  elevenlabsVoiceId: string | null;
  anchorStack: AnchorStackItem[];
  contrarianThesis: string;
  toneRules: ToneRules;
  productionMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SpringZoomClickEvent {
  /** Timestamp in milliseconds from recording start */
  timestampMs: number;
  /** Normalized cursor X coordinate in [0, 1] */
  x: number;
  /** Normalized cursor Y coordinate in [0, 1] */
  y: number;
  /** Optional target zoom scale (default 1.65) */
  targetScale?: number;
  /** Hold duration at target zoom in ms (default 1200) */
  holdMs?: number;
}

export interface CameraTransformFrame {
  timestampMs: number;
  scale: number;
  focusX: number;
  focusY: number;
}

export interface WordCaptionTimestamp {
  word: string;
  startMs: number;
  endMs: number;
}

export type HybridSegmentRole = 'aroll_hook' | 'broll_ui_proof' | 'payoff_cta';

export interface HybridSceneSegment {
  id: string;
  role: HybridSegmentRole;
  startMs: number;
  endMs: number;
  narration: string;
  overlayHeadline?: string;
  showPipAvatar: boolean;
  pipPosition?: 'bottom-right' | 'bottom-left';
  zoomTarget?: { x: number; y: number; scale: number };
}

export interface HybridSceneGraph {
  version: '1.0';
  aspectRatio: '9:16';
  totalDurationMs: number;
  avatarRatioPct: number;
  screenRatioPct: number;
  segments: HybridSceneSegment[];
  captions: WordCaptionTimestamp[];
}

export interface PersonaHookVaultEntry {
  id: string;
  tenantId: string;
  personaId: string;
  campaignId: string | null;
  hookPattern: string;
  zoomTemplate: string;
  angleType: 'winning' | 'contrarian';
  clicks: number;
  conversions: number;
  revenueCents: number;
  costCents: number;
  status: 'active' | 'paused' | 'archived';
  createdAt: string;
  updatedAt: string;
}
