/**
 * Sophia MCP Tool Zod Schemas & JSON-Schema Descriptors
 *
 * Defines strict Zod validation schemas and MCP `tools/list` descriptors for
 * Sophia's 8 Video & ZAi Affiliate MCP tools.
 *
 * Layer: tree (imports seed + sibling types only)
 * @module tree/mcp-video-agent/mcp-tool-definitions
 */

import { z } from 'zod';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import { DIRECT_BRAND_SAAS_NETWORKS } from '@/tree/affiliate/zai-radar/zai-radar-types';
import type { McpToolDescriptor } from './mcp-protocol-types';
import { MARKETING_EXECUTION_TOOL_DESCRIPTORS } from './marketing-execution';
import { SOVEREIGN_MOAT_TOOL_DESCRIPTORS } from './sovereign-moat';
import { WAVE26_DEAI_TOOL_DESCRIPTORS } from './wave26-deai-tools';
import { CHECK_BYOK_BALANCE_TOOL_DESCRIPTOR } from './byok-balance-mcp-tool';
import { CHECK_SOCIAL_CHANNEL_READINESS_TOOL_DESCRIPTOR } from './social-channel-readiness-mcp-tool';
import { SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR } from './master-347-policy-sync-mcp-tool';
import { DeepResearchInputSchema } from './deep-research';

const GlobalLocaleSchema = z.enum(GLOBAL_VIDEO_LOCALES);

function isSafePublicHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const ZaiHuntDealsInputSchema = z.object({
  minScore: z.number().min(0).max(100).optional(),
  category: z.string().trim().min(1).max(64).optional(),
  query: z.string().trim().min(1).max(120).optional(),
  limit: z.number().int().min(1).max(23).optional().default(8),
  deepResearch: DeepResearchInputSchema.optional(),
});

export const PlanFunnelInputSchema = z.object({
  productName: z.string().trim().min(1).max(120),
  productUrl: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith('https://'), {
      message: 'productUrl must use https://',
    }),
  vanityCoupon: z.string().trim().min(1).max(40).optional(),
  baseSubId: z.string().trim().min(1).max(64).optional(),
  locale: GlobalLocaleSchema.optional().default('en'),
  strategyBrief: z.unknown().optional(),
  deepResearchDossier: z.record(z.string(), z.unknown()).optional(),
  requireLockedStrategy: z.boolean().optional().default(false),
  hasLiveDomProof: z.boolean().optional().default(true),
});

const ScoreVideoBofuRoiInputSchema = z.object({
  incumbentMonthlyUsd: z.number().finite().min(0),
  targetMonthlyUsd: z.number().finite().min(0),
  claimedMonthlySavingsUsd: z.number().finite(),
  claimedAnnualSavingsUsd: z.number().finite().optional(),
  honestFlawAnchor: z
    .object({
      limitationSummary: z.string().trim().min(1).max(320),
      whoShouldNotBuy: z.string().trim().min(1).max(320),
      vocEvidenceSource: z.string().trim().min(1).max(200),
      placementRatio: z.number().min(0).max(1).optional(),
    })
    .nullable()
    .optional(),
});

export const ScoreVideoConversionInputSchema = z.object({
  hookText: z.string().trim().min(1).max(500),
  fullTranscript: z.string().trim().min(1).max(20_000),
  durationSec: z.number().min(5).max(3600),
  vanityCoupon: z.string().trim().min(1).max(40).optional(),
  hasLiveUiProof: z.boolean().optional().default(false),
  locale: GlobalLocaleSchema.optional().default('en'),
  bofuRoi: ScoreVideoBofuRoiInputSchema.optional(),
});

const TimelineVideoClipSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  sourceUri: z.string().trim().url(),
  startMs: z.number().min(0),
  durationMs: z.number().positive(),
  sourceOffsetMs: z.number().min(0).optional(),
  lane: z.number().int().optional(),
});

const TimelineAudioClipSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  sourceUri: z.string().trim().url(),
  startMs: z.number().min(0),
  durationMs: z.number().positive(),
  sourceOffsetMs: z.number().min(0).optional(),
  lane: z.number().int().optional(),
});

const TimelineSubtitleCueSchema = z.object({
  id: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(500),
  startMs: z.number().min(0),
  durationMs: z.number().positive(),
  stylePreset: z.enum(['douyin_bold', 'cinema_clean', 'coupon_toast']).optional(),
});

export const ExportFcpxmlInputSchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  width: z.number().int().min(360).max(7680).optional(),
  height: z.number().int().min(360).max(7680).optional(),
  fps: z.number().int().min(12).max(120).optional(),
  videoTracks: z.array(TimelineVideoClipSchema).min(1).max(64),
  audioTracks: z.array(TimelineAudioClipSchema).max(32).optional().default([]),
  subtitleCues: z.array(TimelineSubtitleCueSchema).max(200).optional().default([]),
});

const MIN_VALID_UNIX_SEC = 1_577_836_800; // 2020-01-01T00:00:00Z
const MAX_VALID_UNIX_SEC = 4_102_444_800; // 2100-01-01T00:00:00Z

export const ComputePrimeScheduleInputSchema = z.object({
  videoLocale: GlobalLocaleSchema,
  nowUnixSec: z.number().finite().min(MIN_VALID_UNIX_SEC).max(MAX_VALID_UNIX_SEC).optional(),
  seedKey: z.string().trim().min(1).max(128),
  lastChannelPostUnixSec: z
    .number()
    .finite()
    .min(MIN_VALID_UNIX_SEC)
    .max(MAX_VALID_UNIX_SEC)
    .optional(),
});

export const ListInspirationWorkflowsInputSchema = z.object({
  locale: z.enum(['vi', 'en']).optional().default('en'),
  category: z
    .enum([
      'deal_radar',
      'conversion_script',
      'nle_export',
      'distribution',
      'localization',
      'full_loop',
    ])
    .optional(),
});

export const ZaiReconcileDirectUsdInputSchema = z.object({
  brandName: z.string().trim().min(1).max(120),
  network: z.string().trim().min(1).max(40),
  vendorPortalUrl: z
    .string()
    .trim()
    .url()
    .refine(isSafePublicHttpsUrl, {
      message: 'vendorPortalUrl must be a public https:// URL without embedded credentials',
    })
    .optional(),
  periodLabel: z.string().trim().min(1).max(40).optional().default('current_month'),
  expectedUsd: z.number().finite().min(0).max(10_000_000),
  reportedPortalUsd: z.number().finite().min(0).max(10_000_000),
  trackedClicks: z.number().int().min(0).max(100_000_000).optional(),
  trackedConversions: z.number().int().min(0).max(10_000_000).optional(),
  locale: z.enum(['vi', 'en']).optional().default('en'),
});

export const IngestZaiHandoffInputSchema = z.object({
  schemaVersion: z.literal('zai.sophia_handoff.v1').optional().default('zai.sophia_handoff.v1'),
  dealSlug: z.string().trim().min(1).max(80).optional(),
  brandName: z.string().trim().min(1).max(120),
  productUrl: z
    .string()
    .trim()
    .url()
    .refine(isSafePublicHttpsUrl, {
      message: 'productUrl must be a public https:// URL without embedded credentials',
    }),
  network: z.string().trim().min(1).max(40),
  humanApprovalProof: z
    .string()
    .trim()
    .min(1, 'humanApprovalProof is required to ingest a ZAi handoff')
    .max(256),
  vanityCoupon: z.string().trim().min(1).max(40).optional(),
  baseSubId: z.string().trim().min(1).max(64).optional(),
  commissionTerms: z.string().trim().min(1).max(160).optional(),
  evBaseUsd: z.number().finite().min(0).max(1_000_000).optional(),
  locale: GlobalLocaleSchema.optional().default('en'),
  nowUnixSec: z.number().finite().min(MIN_VALID_UNIX_SEC).max(MAX_VALID_UNIX_SEC).optional(),
});

export const MCP_TOOL_DESCRIPTORS: readonly McpToolDescriptor[] = [
  {
    name: 'sophia_zai_hunt_deals',
    description:
      'Filter and rank verified direct-brand SaaS affiliate deals from Sophia ZAi Deal Radar by minimum score, network/category, and search query.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      properties: {
        minScore: { type: 'number', minimum: 0, maximum: 100 },
        category: {
          type: 'string',
          description:
            'Direct-brand SaaS affiliate network or keyword category (e.g. direct, firstpromoter, rewardful, tolt, promotekit, video, seo)',
        },
        query: { type: 'string', description: 'Search brand, domain, or hook angle' },
        limit: { type: 'integer', minimum: 1, maximum: 23, default: 8 },
        deepResearch: {
          type: 'object',
          description:
            'Optional Wave 109 2-Pass Deep Research (Firecrawl, ScrapeCreators, Monid.ai optional MASTER BYOK in Worker RAM) emitting DeepResearchDossierV1.',
          properties: {
            enabled: { type: 'boolean', default: false },
            targetUrl: { type: 'string', format: 'uri' },
            brandName: { type: 'string' },
            targetCountry: { type: 'string' },
            competitors: { type: 'array', items: { type: 'string' }, maxItems: 6 },
            nicheTags: { type: 'array', items: { type: 'string' }, maxItems: 8 },
            maxMonidSpendCents: { type: 'integer', minimum: 0, maximum: 500, default: 25 },
            maxMonidPerCallUsd: { type: 'number', minimum: 0, maximum: 5, default: 0.15 },
            forceRefresh: { type: 'boolean', default: false },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_plan_1long_3short_funnel',
    description:
      'Deterministically plan a 1 Long (16:9 YouTube) + 3 Short (9:16 Hook Shorts) affiliate conversion pack with slot specs, scripts/angles, and sub_ids.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['productName', 'productUrl'],
      properties: {
        productName: { type: 'string' },
        productUrl: { type: 'string', format: 'uri' },
        vanityCoupon: { type: 'string' },
        baseSubId: { type: 'string' },
        locale: { type: 'string', enum: [...GLOBAL_VIDEO_LOCALES], default: 'en' },
        strategyBrief: { type: 'object', description: 'Optional MarketingStrategyBriefV1 (NO_ICP_NO_VIDEO_GATE).' },
        deepResearchDossier: {
          type: 'object',
          description:
            'Optional Wave 109 DeepResearchDossierV1 payload hydrating 4 hook variants, target country, presentation mode, KOL profile, and corroborated claims.',
        },
        requireLockedStrategy: { type: 'boolean', default: false },
        hasLiveDomProof: { type: 'boolean', default: true },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_score_video_conversion',
    description:
      'Deterministically score a short or long affiliate video script and timing on a 0–99 5-axis conversion scale with actionable auto-fixes.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['hookText', 'fullTranscript', 'durationSec'],
      properties: {
        hookText: { type: 'string' },
        fullTranscript: { type: 'string' },
        durationSec: { type: 'number', minimum: 5, maximum: 3600 },
        vanityCoupon: { type: 'string' },
        hasLiveUiProof: { type: 'boolean', default: false },
        locale: { type: 'string', enum: [...GLOBAL_VIDEO_LOCALES], default: 'en' },
        bofuRoi: {
          type: 'object',
          description: 'Optional BOFU ROI math & 1-honest-flaw anti-shill gate input.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_export_fcpxml_110',
    description:
      'Generate DTD-valid Adobe Premiere Pro / DaVinci Resolve FCPXML 1.10 XML from HTTPS clip URLs and timed caption cues.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['projectId', 'title', 'videoTracks'],
      properties: {
        projectId: { type: 'string' },
        title: { type: 'string' },
        width: { type: 'integer', default: 1080 },
        height: { type: 'integer', default: 1920 },
        fps: { type: 'integer', default: 30 },
        videoTracks: { type: 'array', minItems: 1 },
        audioTracks: { type: 'array' },
        subtitleCues: { type: 'array' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_compute_prime_schedule',
    description:
      'Compute 12-market buyer prime-time staggered publish timestamps (08:00 / 19:30 local buyer time; YouTube +0m, TikTok +32m, Reels +64m).',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['videoLocale', 'seedKey'],
      properties: {
        videoLocale: { type: 'string', enum: [...GLOBAL_VIDEO_LOCALES] },
        nowUnixSec: { type: 'number' },
        seedKey: { type: 'string' },
        lastChannelPostUnixSec: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_list_inspiration_workflows',
    description:
      'Return Sophia’s 7 curated bilingual Agentic Workflow blueprints for autonomous affiliate video production.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      properties: {
        locale: { type: 'string', enum: ['vi', 'en'], default: 'en' },
        category: {
          type: 'string',
          enum: [
            'deal_radar',
            'conversion_script',
            'nle_export',
            'distribution',
            'localization',
            'full_loop',
          ],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_zai_reconcile_direct_usd',
    description:
      'Audit direct-brand SaaS USD commission variance (expectedUsd vs reportedPortalUsd), hard-rejecting all intermediary marketplaces, returning payoutHandledBySophia=false, leak diagnostics, and a vendor portal self-withdrawal checklist.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['brandName', 'network', 'expectedUsd', 'reportedPortalUsd'],
      properties: {
        brandName: { type: 'string' },
        network: {
          type: 'string',
          enum: [...DIRECT_BRAND_SAAS_NETWORKS],
          description: 'Direct-brand SaaS network only: direct, firstpromoter, rewardful, tolt, promotekit',
        },
        vendorPortalUrl: { type: 'string', format: 'uri' },
        periodLabel: { type: 'string', default: 'current_month' },
        expectedUsd: { type: 'number', minimum: 0 },
        reportedPortalUsd: { type: 'number', minimum: 0 },
        trackedClicks: { type: 'integer', minimum: 0 },
        trackedConversions: { type: 'integer', minimum: 0 },
        locale: { type: 'string', enum: ['vi', 'en'], default: 'en' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_ingest_zai_handoff',
    description:
      'Ingest a zai.sophia_handoff.v1 bundle from ZAi CLI (enforcing Direct-Brand-Only network guard & non-empty humanApprovalProof) and atomically generate a 1-Long (16:9 1920x1080) + 3-Short (9:16 1080x1920) Flagship 2026 Video Funnel, HyperFrames 60fps Motion Block recommendation, and Buyer Prime-Time Schedule.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
      riskLevel: 'mutating',
    },
    inputSchema: {
      type: 'object',
      required: ['brandName', 'productUrl', 'network', 'humanApprovalProof'],
      properties: {
        schemaVersion: { type: 'string', enum: ['zai.sophia_handoff.v1'], default: 'zai.sophia_handoff.v1' },
        dealSlug: { type: 'string' },
        brandName: { type: 'string' },
        productUrl: { type: 'string', format: 'uri' },
        network: {
          type: 'string',
          enum: [...DIRECT_BRAND_SAAS_NETWORKS],
          description: 'Direct-brand SaaS network only: direct, firstpromoter, rewardful, tolt, promotekit',
        },
        humanApprovalProof: { type: 'string', minLength: 1 },
        vanityCoupon: { type: 'string' },
        baseSubId: { type: 'string' },
        commissionTerms: { type: 'string' },
        evBaseUsd: { type: 'number', minimum: 0 },
        locale: { type: 'string', enum: [...GLOBAL_VIDEO_LOCALES], default: 'en' },
        nowUnixSec: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  ...MARKETING_EXECUTION_TOOL_DESCRIPTORS,
  ...SOVEREIGN_MOAT_TOOL_DESCRIPTORS,
  ...WAVE26_DEAI_TOOL_DESCRIPTORS,
  CHECK_BYOK_BALANCE_TOOL_DESCRIPTOR,
  CHECK_SOCIAL_CHANNEL_READINESS_TOOL_DESCRIPTOR,
  SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR,
];
