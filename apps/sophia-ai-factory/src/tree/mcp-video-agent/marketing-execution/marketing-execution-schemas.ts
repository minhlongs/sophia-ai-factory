/**
 * Sophia Cloud Marketing Execution & Telemetry Bridge — Schemas & Guards
 *
 * Strict Zod input schemas, SSRF-safe public HTTPS checks, Direct-Brand-Only
 * network validation, anti-hype guards, and MCP JSON-Schema tool descriptors
 * for ZAi Marketing Kit execution & closed-loop telemetry tools.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/marketing-execution/marketing-execution-schemas
 */

import { z } from 'zod';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  DIRECT_BRAND_SAAS_NETWORKS,
  type ZaiDirectBrandNetworkSlug,
} from '@/tree/affiliate/zai-radar/zai-radar-types';
import type { McpToolAnnotations } from '../mcp-protocol-types';

export { isSafePublicHttpsUrl };

/** Maximum byte size for direct presigned media sync (500 MiB for 4K UHD 16:9 Long + 9:16 Shorts). */
export const MAX_MEDIA_SYNC_BYTE_SIZE = 524_288_000;

export const MARKETING_EXECUTION_TOOL_NAMES = [
  'sophia_execute_marketing_campaign',
  'sophia_compile_geo_seo_pack',
  'sophia_pull_marketing_telemetry',
] as const;

export type MarketingExecutionToolName = (typeof MARKETING_EXECUTION_TOOL_NAMES)[number];

export interface MarketingExecutionToolDescriptor {
  readonly name: MarketingExecutionToolName;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly annotations: McpToolAnnotations;
}

export const ROUTING_MODES = [
  'coupon_micro_bridge',
  'direct_302_bypass',
  'geo_review_presell',
] as const;

export type MarketingRoutingMode = (typeof ROUTING_MODES)[number];

const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;
const MIN_VALID_UNIX_SEC = 1_577_836_800; // 2020-01-01T00:00:00Z
const MAX_VALID_UNIX_SEC = 4_102_444_800; // 2100-01-01T00:00:00Z

const DIRECT_BRAND_SET: ReadonlySet<string> = new Set(DIRECT_BRAND_SAAS_NETWORKS);
const BLOCKED_INTERMEDIARY_SET: ReadonlySet<string> = new Set([
  ...BLOCKED_INTERMEDIARY_NETWORKS,
  'commissionjunction',
  'flexoffers',
  'tradedoubler',
  'linkshare',
  'pepperjam',
]);

const BANNED_HYPE_PATTERNS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'guaranteed millions', pattern: /guaranteed\s+millions/i },
  { label: '100% free money', pattern: /100%\s*free\s+money/i },
  { label: 'get rich overnight', pattern: /get\s+rich\s+overnight/i },
  { label: 'kiếm tiền tỷ chắc chắn', pattern: /kiếm\s+tiền\s+tỷ\s+chắc\s+chắn/i },
  { label: 'fake countdown', pattern: /fake\s+countdown/i },
];

export function validateDirectBrandNetwork(
  rawNetwork: string,
):
  | { readonly ok: true; readonly network: ZaiDirectBrandNetworkSlug }
  | { readonly ok: false; readonly message: string } {
  const normalized = rawNetwork.trim().toLowerCase();
  if (BLOCKED_INTERMEDIARY_SET.has(normalized)) {
    return {
      ok: false,
      message: `Blocked intermediary marketplace "${normalized}". Sophia enforces Direct-Brand-Only SaaS programs (${DIRECT_BRAND_SAAS_NETWORKS.join(', ')}).`,
    };
  }
  if (!DIRECT_BRAND_SET.has(normalized)) {
    return {
      ok: false,
      message: `Unsupported network "${normalized}". Only Direct-Brand SaaS networks are accepted: ${DIRECT_BRAND_SAAS_NETWORKS.join(', ')}.`,
    };
  }
  return { ok: true, network: normalized as ZaiDirectBrandNetworkSlug };
}

export function detectBannedHypePhrase(text: string): string | null {
  const normalized = text.normalize('NFC');
  for (const entry of BANNED_HYPE_PATTERNS) {
    if (entry.pattern.test(normalized)) {
      return entry.label;
    }
  }
  return null;
}

const PublicHttpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(isSafePublicHttpsUrl, {
    message: 'URL must be a public https:// URL without embedded credentials or local hosts',
  });

const VerifiedClaimSchema = z.object({
  claim: z.string().trim().min(1).max(300),
  evidenceSha256: z
    .string()
    .regex(SHA256_HEX_REGEX, 'evidenceSha256 must be a 64-character lowercase hex SHA-256'),
  sourceUrl: PublicHttpsUrlSchema,
});

const AuthoredSlotOverrideSchema = z.object({
  slotId: z.enum(['long_01', 'short_01', 'short_02', 'short_03']),
  spokenHook: z.string().trim().min(5).max(500).optional(),
  fullTranscript: z.string().trim().min(20).max(20_000).optional(),
  cta: z.string().trim().min(5).max(400).optional(),
  brollVisualPrompts: z.array(z.string().trim().min(5).max(600)).min(1).max(12).optional(),
});

const HyperframesKineticCopyOverrideSchema = z.object({
  hookBannerText: z.string().trim().min(3).max(140).optional(),
  proofCalloutText: z.string().trim().min(3).max(180).optional(),
  couponToastText: z.string().trim().min(3).max(140).optional(),
});

export const AuthoredCreativeOverridesSchema = z.object({
  slots: z
    .array(AuthoredSlotOverrideSchema)
    .max(4)
    .refine(
      (slots) => new Set(slots.map((s) => s.slotId)).size === slots.length,
      'Duplicate slotId entries are not allowed',
    )
    .optional(),
  hyperframesKineticCopy: HyperframesKineticCopyOverrideSchema.optional(),
});

export type AuthoredCreativeOverrides = z.infer<typeof AuthoredCreativeOverridesSchema>;

export const ZaiProvenanceSealInputSchema = z.object({
  schema: z.literal('zai.provenance_seal.v1'),
  campaignId: z.string().trim().min(1).max(120),
  programId: z.string().trim().min(1).max(120),
  registrableDomain: z.string().trim().min(3).max(255),
  evidenceMerkleRoot: z.string().regex(SHA256_HEX_REGEX),
  leafHashes: z.array(z.string().regex(SHA256_HEX_REGEX)).min(1).max(50),
  approvalCommitmentSha256: z.string().regex(SHA256_HEX_REGEX),
  buildAttestationSha256: z.string().regex(SHA256_HEX_REGEX).nullable(),
  compositeSealSha256: z.string().regex(SHA256_HEX_REGEX),
  claimCount: z.number().int().positive(),
  settlementModel: z.literal('brand_direct_to_creator'),
  sealedAtIso: z.string().trim().min(10).max(64),
});

export type ZaiProvenanceSealInput = z.infer<typeof ZaiProvenanceSealInputSchema>;

export const VIRAL_PACK_JOB_KEYS = [
  'kol_hook',
  'kol_hook_2',
  'kol_hook_3',
  'kol_trust',
  'kol_cta',
  'broll_1',
  'broll_2',
  'foley',
  'flf2v_bridge',
] as const;

export type ViralPackJobKey = (typeof VIRAL_PACK_JOB_KEYS)[number];

export const ViralPackPollJobInputSchema = z.object({
  jobKey: z.enum(VIRAL_PACK_JOB_KEYS),
  modelId: z.string().trim().min(3).max(120),
  statusUrl: PublicHttpsUrlSchema,
  responseUrl: PublicHttpsUrlSchema.optional(),
  fallbackImageUrl: PublicHttpsUrlSchema.optional(),
  fallbackAudioUrl: PublicHttpsUrlSchema.optional(),
  fallbackPrompt: z.string().trim().max(1000).optional(),
  fallbackDurationSec: z.number().min(1).max(30).optional(),
});

export type ViralPackPollJobInput = z.infer<typeof ViralPackPollJobInputSchema>;

const MIME_TYPE_REGEX = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i;

const SYNTHESIZE_BYOK_TEXT_FIELDS = [
  'voiceoverText',
  'brollPrompt',
  'hookText',
  'hook2Text',
  'hook3Text',
  'bodyText',
  'short2BodyText',
  'short3BodyText',
  'mechanismText',
  'trustText',
  'proofText',
  'ctaText',
  'kolPortraitPrompt',
  'brollPrompt1',
  'brollPrompt2',
  'foleyPrompt',
] as const;

function checkSynthesizeByokHypePhrases(
  val: Record<string, unknown>,
  longChaptersText: readonly string[] | undefined,
  ctx: z.RefinementCtx,
): void {
  for (const field of SYNTHESIZE_BYOK_TEXT_FIELDS) {
    const text = val[field];
    if (typeof text !== 'string' || !text) continue;
    const hype = detectBannedHypePhrase(text);
    if (hype) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [field],
        message: `Rejected manipulative hype phrase "${hype}" inside synthesizeByokFalMedia.${field}.`,
      });
    }
  }
  for (const [idx, chapter] of (longChaptersText ?? []).entries()) {
    const hype = detectBannedHypePhrase(chapter);
    if (hype) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['longChaptersText', idx],
        message: `Rejected manipulative hype phrase "${hype}" inside synthesizeByokFalMedia.longChaptersText[${idx}].`,
      });
    }
  }
}

export const SynthesizeByokFalMediaInputSchema = z
  .object({
    enabled: z.boolean().default(true),
    mode: z
      .enum([
        'sync_fast',
        'submit_viral_pack',
        'poll_viral_pack',
        'initiate_media_sync',
        'commit_media_sync',
        'stage_local_pack_metadata',
      ])
      .optional()
      .default('sync_fast'),
    kolEngine: z.enum(['muse_v2', 'kling_v2']).optional().default('muse_v2'),
    voiceoverText: z.string().trim().min(5).max(1500).optional(),
    voiceId: z.string().trim().min(1).max(64).optional().default('af_heart'),
    speed: z.number().finite().min(0.75).max(1.35).optional().default(1.0),
    brollPrompt: z.string().trim().min(10).max(1000).optional(),
    timeoutMs: z.number().int().min(2000).max(25_000).optional().default(18_000),
    hookText: z.string().trim().min(5).max(500).optional(),
    hook2Text: z.string().trim().min(3).max(500).optional(),
    hook3Text: z.string().trim().min(3).max(500).optional(),
    longChaptersText: z.array(z.string().trim().min(5).max(650)).max(6).optional(),
    bodyText: z.string().trim().min(10).max(1500).optional(),
    short2BodyText: z.string().trim().min(5).max(1500).optional(),
    short3BodyText: z.string().trim().min(5).max(1500).optional(),
    mechanismText: z.string().trim().min(5).max(1000).optional(),
    trustText: z.string().trim().min(5).max(500).optional(),
    proofText: z.string().trim().min(5).max(1000).optional(),
    ctaText: z.string().trim().min(5).max(500).optional(),
    skipCinemaBroll: z.boolean().optional().default(false),
    brollOnly: z.boolean().optional().default(false),
    speakerGender: z.enum(['male', 'female']).optional().default('male'),
    talkingHeadTier: z.enum(['flagship', 'cost_optimized']).optional().default('cost_optimized'),
    kolPortraitUrl: PublicHttpsUrlSchema.optional(),
    kolPortraitPrompt: z.string().trim().min(10).max(1000).optional(),
    brollPrompt1: z.string().trim().min(10).max(1000).optional(),
    brollPrompt2: z.string().trim().min(10).max(1000).optional(),
    foleyPrompt: z.string().trim().min(10).max(600).optional(),
    foleyVideoUrl: PublicHttpsUrlSchema.optional(),
    upgradeFoleyToVideoSynced: z.boolean().optional().default(false),
    enableFlf2vBridge: z.boolean().optional().default(false),
    flf2vFirstFrameUrl: PublicHttpsUrlSchema.optional(),
    uiProofFirstFrameUrl: PublicHttpsUrlSchema.optional(),
    reshootOnlyJobKey: z.enum(VIRAL_PACK_JOB_KEYS).optional(),
    pollJobs: z.array(ViralPackPollJobInputSchema).min(1).max(9).optional(),
    syncRunId: z.string().trim().min(1).max(120).optional(),
    syncCampaignId: z.string().trim().min(1).max(120).optional(),
    syncTitle: z.string().trim().min(1).max(200).optional(),
    syncFilename: z.string().trim().min(1).max(120).optional(),
    syncContentType: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(MIME_TYPE_REGEX, 'syncContentType must be a valid MIME type (e.g. video/mp4)')
      .optional(),
    syncFileUrl: PublicHttpsUrlSchema.optional(),
    syncByteSize: z.number().int().min(1).max(MAX_MEDIA_SYNC_BYTE_SIZE).optional(),
    syncDurationSec: z.number().min(0.5).max(3600).optional(),
    syncSha256: z.string().regex(SHA256_HEX_REGEX).optional(),
    syncAffiliateTargetUrl: PublicHttpsUrlSchema.optional(),
    syncScriptSummary: z.string().trim().max(8000).optional(),
    syncKolModel: z.string().trim().max(120).optional(),
    syncEstimatedCostCents: z.number().int().min(0).max(100_000).optional(),
    stageMetadataOnFalQuotaExhausted: z.boolean().optional().default(false),
    syncSlotsManifest: z
      .array(
        z.object({
          slotId: z.enum(['long_01', 'short_01', 'short_02', 'short_03']),
          filename: z.string().trim().min(1).max(160),
          sha256: z.string().regex(SHA256_HEX_REGEX),
          byteSize: z.number().int().min(1).max(MAX_MEDIA_SYNC_BYTE_SIZE).optional(),
          durationSec: z.number().min(0.5).max(3600).optional(),
          subId: z.string().trim().min(1).max(80).optional(),
        }),
      )
      .max(4)
      .optional(),
  })
  .superRefine((val, ctx) => {
    checkSynthesizeByokHypePhrases(val, val.longChaptersText, ctx);
    if (val.mode === 'poll_viral_pack' && (!val.pollJobs || val.pollJobs.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pollJobs'],
        message: 'pollJobs is required with at least 1 job when mode is "poll_viral_pack".',
      });
    }
    if ((val.mode === 'initiate_media_sync' || val.mode === 'stage_local_pack_metadata') && !val.syncRunId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['syncRunId'],
        message: `syncRunId is required when mode is "${val.mode}".`,
      });
    }
    if (val.mode === 'commit_media_sync') {
      const requiredFields = [
        ['syncRunId', val.syncRunId],
        ['syncFileUrl', val.syncFileUrl],
        ['syncByteSize', val.syncByteSize],
        ['syncDurationSec', val.syncDurationSec],
        ['syncSha256', val.syncSha256],
      ] as const;
      for (const [field, value] of requiredFields) {
        if (value === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${field} is required when mode is "commit_media_sync".`,
          });
        }
      }
    }
  });

export type SynthesizeByokFalMediaInput = z.infer<typeof SynthesizeByokFalMediaInputSchema>;

export const ExecuteMarketingCampaignInputSchema = z.object({
  schemaVersion: z
    .literal('zai.marketing_campaign.v1')
    .optional()
    .default('zai.marketing_campaign.v1'),
  campaignId: z.string().trim().min(1).max(80),
  dealSlug: z.string().trim().min(1).max(80).optional(),
  brandName: z.string().trim().min(1).max(120),
  productUrl: PublicHttpsUrlSchema,
  network: z.string().trim().min(1).max(40),
  humanApprovalProof: z
    .string()
    .trim()
    .min(5, 'humanApprovalProof is required (min 5 characters)')
    .max(256),
  disclosureText: z
    .string()
    .trim()
    .min(20, 'disclosureText must be a clear FTC/Global disclosure (min 20 characters)')
    .max(600),
  verifiedClaims: z.array(VerifiedClaimSchema).min(1).max(25),
  hookVariants: z.array(z.string().trim().min(5).max(240)).min(1).max(5).optional(),
  authoredCreativeOverrides: AuthoredCreativeOverridesSchema.optional(),
  provenanceSeal: ZaiProvenanceSealInputSchema.optional(),
  synthesizeByokFalMedia: SynthesizeByokFalMediaInputSchema.optional(),
  vanityCoupon: z.string().trim().min(1).max(40).optional(),
  routingMode: z.enum(ROUTING_MODES).optional().default('coupon_micro_bridge'),
  byokRenderBudgetCeilingUsd: z.number().finite().min(0.25).max(50).optional().default(2.5),
  locale: z.enum(GLOBAL_VIDEO_LOCALES).optional().default('en'),
  nowUnixSec: z
    .number()
    .finite()
    .min(MIN_VALID_UNIX_SEC)
    .max(MAX_VALID_UNIX_SEC)
    .optional(),
});

export type ExecuteMarketingCampaignInput = z.infer<typeof ExecuteMarketingCampaignInputSchema>;

export const CompileGeoSeoPackInputSchema = z.object({
  brandName: z.string().trim().min(1).max(120),
  dealSlug: z.string().trim().min(1).max(80).optional(),
  productUrl: PublicHttpsUrlSchema,
  network: z.string().trim().min(1).max(40),
  locale: z.enum(['vi', 'en']).optional().default('en'),
  vanityCoupon: z.string().trim().min(1).max(40).optional(),
  entryMonthlyPriceUsd: z.number().finite().min(0).max(100_000).optional(),
  freeTrialDays: z.number().int().min(0).max(365).optional(),
  commissionTerms: z.string().trim().min(1).max(160).optional(),
  evidenceSha256: z
    .string()
    .regex(SHA256_HEX_REGEX, 'evidenceSha256 must be a 64-character lowercase hex SHA-256'),
  disclosureText: z.string().trim().min(20).max(600).optional(),
});

export type CompileGeoSeoPackInput = z.infer<typeof CompileGeoSeoPackInputSchema>;

const HookTelemetryVariantSchema = z.object({
  variantId: z.string().trim().min(1).max(40),
  subId: z.string().trim().min(1).max(64),
  impressions3s: z.number().int().min(0),
  retainedAt3s: z.number().int().min(0),
  bridgeClicks: z.number().int().min(0),
  couponCopies: z.number().int().min(0),
  outboundVendorClicks: z.number().int().min(0),
  attributedRevenueUsd: z.number().finite().min(0).max(10_000_000),
});

const PostPublishSnapshotSchema = z.object({
  platform: z.enum(['youtube_long', 'youtube_shorts', 'tiktok', 'instagram_reels']),
  elapsedHours: z.number().finite().min(0).max(8760),
  impressions: z.number().int().min(0),
  views: z.number().int().min(0),
  ctrPct: z.number().finite().min(0).max(100).optional(),
  retention3sPct: z.number().finite().min(0).max(100),
  bodyWatchTimeSharePct: z.number().finite().min(0).max(100).optional(),
  pinnedLinkAlive: z.boolean().optional(),
  bridgeClicks: z.number().int().min(0),
  topComments: z.array(z.string().max(300)).max(12).optional(),
});

export const PullMarketingTelemetryInputSchema = z.object({
  campaignId: z.string().trim().min(1).max(80),
  brandName: z.string().trim().min(1).max(120),
  network: z.string().trim().min(1).max(40),
  hookVariants: z.array(HookTelemetryVariantSchema).min(1).max(8),
  expectedUsd: z.number().finite().min(0).max(10_000_000).optional().default(0),
  reportedPortalUsd: z.number().finite().min(0).max(10_000_000).optional().default(0),
  observedTrialSignups: z.number().int().min(0).max(1_000_000).optional(),
  observedPaidConversions: z.number().int().min(0).max(1_000_000).optional(),
  matureTrialsPastWindow: z.number().int().min(0).max(1_000_000).optional(),
  expectedClickToTrialRate: z.number().finite().min(0.001).max(0.95).optional(),
  postPublishSnapshots: z.array(PostPublishSnapshotSchema).max(12).optional(),
  locale: z.enum(['vi', 'en']).optional().default('en'),
});

export type PullMarketingTelemetryInput = z.infer<typeof PullMarketingTelemetryInputSchema>;

export const MARKETING_EXECUTION_TOOL_DESCRIPTORS: readonly MarketingExecutionToolDescriptor[] = [
  {
    name: 'sophia_execute_marketing_campaign',
    description:
      'Execute a human-approved ZAi Marketing Kit campaign into a 1-Long + 3-Short video production pack, HyperFrames 60fps proof blocks, 3-arm UCB1 hook experiment, Dual-Read GEO hub assets, and 12-locale prime schedule (Direct-Brand SaaS only, zero unverified claims).',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
      riskLevel: 'mutating',
    },
    inputSchema: {
      type: 'object',
      required: [
        'campaignId',
        'brandName',
        'productUrl',
        'network',
        'humanApprovalProof',
        'disclosureText',
        'verifiedClaims',
      ],
      properties: {
        schemaVersion: {
          type: 'string',
          enum: ['zai.marketing_campaign.v1'],
          default: 'zai.marketing_campaign.v1',
        },
        campaignId: { type: 'string', minLength: 1, maxLength: 80 },
        dealSlug: { type: 'string', minLength: 1, maxLength: 80 },
        brandName: { type: 'string', minLength: 1, maxLength: 120 },
        productUrl: { type: 'string', format: 'uri' },
        network: {
          type: 'string',
          enum: [...DIRECT_BRAND_SAAS_NETWORKS],
          description: 'Direct-brand SaaS network only: direct, firstpromoter, rewardful, tolt, promotekit',
        },
        humanApprovalProof: { type: 'string', minLength: 5, maxLength: 256 },
        disclosureText: { type: 'string', minLength: 20, maxLength: 600 },
        verifiedClaims: {
          type: 'array',
          minItems: 1,
          maxItems: 25,
          items: {
            type: 'object',
            required: ['claim', 'evidenceSha256', 'sourceUrl'],
            properties: {
              claim: { type: 'string', minLength: 1, maxLength: 300 },
              evidenceSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
              sourceUrl: { type: 'string', format: 'uri' },
            },
            additionalProperties: false,
          },
        },
        hookVariants: {
          type: 'array',
          minItems: 1,
          maxItems: 5,
          items: { type: 'string', minLength: 5, maxLength: 240 },
        },
        provenanceSeal: {
          type: 'object',
          description:
            'Optional RFC 6962 binary SHA-256 Merkle Provenance Seal (zai.provenance_seal.v1) verified fail-closed against verifiedClaims and humanApprovalProof.',
        },
        synthesizeByokFalMedia: {
          type: 'object',
          description:
            'Optional Worker-RAM BYOK fal.ai media synthesizer supporting sync_fast (Kokoro TTS + Flux Schnell), submit_viral_pack (ElevenLabs v3 word-timestamps + Flux Portrait + Kling Avatar v2 / Veo 3.1 / MMAudio v2 async queue), and poll_viral_pack (stateless queue status poll with self-healing failover) using the authenticated account’s vaulted fal-ai key without ever exposing raw key bytes.',
          properties: {
            enabled: { type: 'boolean', default: true },
            mode: {
              type: 'string',
              enum: [
                'sync_fast',
                'submit_viral_pack',
                'poll_viral_pack',
                'initiate_media_sync',
                'commit_media_sync',
                'stage_local_pack_metadata',
              ],
              default: 'sync_fast',
            },
            kolEngine: {
              type: 'string',
              enum: ['muse_v2', 'kling_v2'],
              default: 'muse_v2',
            },
            voiceoverText: { type: 'string', minLength: 5, maxLength: 1500 },
            voiceId: { type: 'string', minLength: 1, maxLength: 64, default: 'af_heart' },
            speed: { type: 'number', minimum: 0.75, maximum: 1.35, default: 1.0 },
            brollPrompt: { type: 'string', minLength: 10, maxLength: 1000 },
            timeoutMs: { type: 'integer', minimum: 2000, maximum: 25_000, default: 18_000 },
            hookText: { type: 'string', minLength: 5, maxLength: 500 },
            hook2Text: { type: 'string', minLength: 3, maxLength: 500 },
            hook3Text: { type: 'string', minLength: 3, maxLength: 500 },
            longChaptersText: {
              type: 'array',
              maxItems: 6,
              items: { type: 'string', minLength: 5, maxLength: 650 },
            },
            bodyText: { type: 'string', minLength: 10, maxLength: 1500 },
            short2BodyText: { type: 'string', minLength: 5, maxLength: 1500 },
            short3BodyText: { type: 'string', minLength: 5, maxLength: 1500 },
            mechanismText: { type: 'string', minLength: 5, maxLength: 1000 },
            trustText: { type: 'string', minLength: 5, maxLength: 500 },
            proofText: { type: 'string', minLength: 5, maxLength: 1000 },
            ctaText: { type: 'string', minLength: 5, maxLength: 500 },
            skipCinemaBroll: { type: 'boolean', default: false },
            brollOnly: {
              type: 'boolean',
              default: false,
              description:
                'When true in submit_viral_pack mode, skips TTS/Portrait/KOL/Foley synthesis and queues ONLY broll_1 + broll_2 (for partial disk-cache hits).',
            },
            speakerGender: { type: 'string', enum: ['male', 'female'], default: 'male' },
            talkingHeadTier: {
              type: 'string',
              enum: ['flagship', 'cost_optimized'],
              default: 'cost_optimized',
            },
            kolPortraitUrl: { type: 'string', format: 'uri' },
            kolPortraitPrompt: { type: 'string', minLength: 10, maxLength: 1000 },
            brollPrompt1: { type: 'string', minLength: 10, maxLength: 1000 },
            brollPrompt2: { type: 'string', minLength: 10, maxLength: 1000 },
            foleyPrompt: { type: 'string', minLength: 10, maxLength: 600 },
            foleyVideoUrl: { type: 'string', format: 'uri' },
            upgradeFoleyToVideoSynced: { type: 'boolean', default: false },
            enableFlf2vBridge: { type: 'boolean', default: false },
            flf2vFirstFrameUrl: { type: 'string', format: 'uri' },
            uiProofFirstFrameUrl: { type: 'string', format: 'uri' },
            reshootOnlyJobKey: { type: 'string', enum: [...VIRAL_PACK_JOB_KEYS] },
            pollJobs: {
              type: 'array',
              minItems: 1,
              maxItems: 9,
              items: {
                type: 'object',
                required: ['jobKey', 'modelId', 'statusUrl'],
                properties: {
                  jobKey: { type: 'string', enum: [...VIRAL_PACK_JOB_KEYS] },
                  modelId: { type: 'string', minLength: 3, maxLength: 120 },
                  statusUrl: { type: 'string', format: 'uri' },
                  responseUrl: { type: 'string', format: 'uri' },
                  fallbackImageUrl: { type: 'string', format: 'uri' },
                  fallbackAudioUrl: { type: 'string', format: 'uri' },
                  fallbackPrompt: { type: 'string', maxLength: 1000 },
                  fallbackDurationSec: { type: 'number', minimum: 1, maximum: 30 },
                },
                additionalProperties: false,
              },
            },
            syncRunId: { type: 'string', minLength: 1, maxLength: 120 },
            syncCampaignId: { type: 'string', minLength: 1, maxLength: 120 },
            syncTitle: { type: 'string', minLength: 1, maxLength: 200 },
            syncFilename: { type: 'string', minLength: 1, maxLength: 120 },
            syncContentType: { type: 'string', minLength: 3, maxLength: 80 },
            syncFileUrl: { type: 'string', format: 'uri' },
            syncByteSize: { type: 'integer', minimum: 1, maximum: MAX_MEDIA_SYNC_BYTE_SIZE },
            syncDurationSec: { type: 'number', minimum: 0.5, maximum: 3600 },
            syncSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
            syncAffiliateTargetUrl: { type: 'string', format: 'uri' },
            syncScriptSummary: { type: 'string', maxLength: 8000 },
            syncKolModel: { type: 'string', maxLength: 120 },
            syncEstimatedCostCents: { type: 'integer', minimum: 0, maximum: 100_000 },
            stageMetadataOnFalQuotaExhausted: {
              type: 'boolean',
              default: false,
              description:
                'When true on initiate_media_sync without BYOS S3/R2 and fal.storage returns HTTP 403 (Exhausted balance), stages campaign & SHA-256 local pack metadata in Web UI D1 instead of failing.',
            },
            syncSlotsManifest: {
              type: 'array',
              maxItems: 4,
              items: {
                type: 'object',
                required: ['slotId', 'filename', 'sha256'],
                properties: {
                  slotId: { type: 'string', enum: ['long_01', 'short_01', 'short_02', 'short_03'] },
                  filename: { type: 'string', minLength: 1, maxLength: 160 },
                  sha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
                  byteSize: { type: 'integer', minimum: 1, maximum: MAX_MEDIA_SYNC_BYTE_SIZE },
                  durationSec: { type: 'number', minimum: 0.5, maximum: 3600 },
                  subId: { type: 'string', minLength: 1, maxLength: 80 },
                },
                additionalProperties: false,
              },
            },
          },
          additionalProperties: false,
        },
        authoredCreativeOverrides: {
          type: 'object',
          description:
            'Optional Claude Code Director Passthrough overrides preserving 100% verbatim authored hooks, full transcripts, CTAs, B-roll visual prompts, and HyperFrames kinetic copy after NFC anti-hype verification.',
          properties: {
            slots: {
              type: 'array',
              maxItems: 4,
              items: {
                type: 'object',
                required: ['slotId'],
                properties: {
                  slotId: { type: 'string', enum: ['long_01', 'short_01', 'short_02', 'short_03'] },
                  spokenHook: { type: 'string', minLength: 5, maxLength: 500 },
                  fullTranscript: { type: 'string', minLength: 20, maxLength: 20_000 },
                  cta: { type: 'string', minLength: 5, maxLength: 400 },
                  brollVisualPrompts: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 12,
                    items: { type: 'string', minLength: 5, maxLength: 600 },
                  },
                },
                additionalProperties: false,
              },
            },
            hyperframesKineticCopy: {
              type: 'object',
              properties: {
                hookBannerText: { type: 'string', minLength: 3, maxLength: 140 },
                proofCalloutText: { type: 'string', minLength: 3, maxLength: 180 },
                couponToastText: { type: 'string', minLength: 3, maxLength: 140 },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
        vanityCoupon: { type: 'string', minLength: 1, maxLength: 40 },
        routingMode: { type: 'string', enum: [...ROUTING_MODES], default: 'coupon_micro_bridge' },
        byokRenderBudgetCeilingUsd: { type: 'number', minimum: 0.25, maximum: 50, default: 2.5 },
        locale: { type: 'string', enum: [...GLOBAL_VIDEO_LOCALES], default: 'en' },
        nowUnixSec: { type: 'number', minimum: MIN_VALID_UNIX_SEC, maximum: MAX_VALID_UNIX_SEC },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_compile_geo_seo_pack',
    description:
      'Compile a Dual-Read GEO SEO hub pack (HTML + /md companions for /review, /compare, /best, /deals), deterministic Schema.org JSON-LD (SoftwareApplication, FAQPage, BreadcrumbList without inventing prices), FTC disclosure, and <4KB Coupon-Lock Bridge CTA contract.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['brandName', 'productUrl', 'network', 'evidenceSha256'],
      properties: {
        brandName: { type: 'string', minLength: 1, maxLength: 120 },
        dealSlug: { type: 'string', minLength: 1, maxLength: 80 },
        productUrl: { type: 'string', format: 'uri' },
        network: {
          type: 'string',
          enum: [...DIRECT_BRAND_SAAS_NETWORKS],
          description: 'Direct-brand SaaS network only: direct, firstpromoter, rewardful, tolt, promotekit',
        },
        locale: { type: 'string', enum: ['vi', 'en'], default: 'en' },
        vanityCoupon: { type: 'string', minLength: 1, maxLength: 40 },
        entryMonthlyPriceUsd: { type: 'number', minimum: 0, maximum: 100_000 },
        freeTrialDays: { type: 'integer', minimum: 0, maximum: 365 },
        commissionTerms: { type: 'string', minLength: 1, maxLength: 160 },
        evidenceSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
        disclosureText: { type: 'string', minLength: 20, maxLength: 600 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_pull_marketing_telemetry',
    description:
      'Compute closed-loop UCB1 multi-armed bandit hook scores, dead-hook culling, funnel stage conversion rates, direct-brand portal reconciliation variance, and bilingual bottleneck diagnosis for ZAi analytics.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['campaignId', 'brandName', 'network', 'hookVariants'],
      properties: {
        campaignId: { type: 'string', minLength: 1, maxLength: 80 },
        brandName: { type: 'string', minLength: 1, maxLength: 120 },
        network: {
          type: 'string',
          enum: [...DIRECT_BRAND_SAAS_NETWORKS],
          description: 'Direct-brand SaaS network only: direct, firstpromoter, rewardful, tolt, promotekit',
        },
        hookVariants: {
          type: 'array',
          minItems: 1,
          maxItems: 8,
          items: {
            type: 'object',
            required: [
              'variantId',
              'subId',
              'impressions3s',
              'retainedAt3s',
              'bridgeClicks',
              'couponCopies',
              'outboundVendorClicks',
              'attributedRevenueUsd',
            ],
            properties: {
              variantId: { type: 'string', minLength: 1, maxLength: 40 },
              subId: { type: 'string', minLength: 1, maxLength: 64 },
              impressions3s: { type: 'integer', minimum: 0 },
              retainedAt3s: { type: 'integer', minimum: 0 },
              bridgeClicks: { type: 'integer', minimum: 0 },
              couponCopies: { type: 'integer', minimum: 0 },
              outboundVendorClicks: { type: 'integer', minimum: 0 },
              attributedRevenueUsd: { type: 'number', minimum: 0 },
            },
            additionalProperties: false,
          },
        },
        expectedUsd: { type: 'number', minimum: 0, maximum: 10_000_000, default: 0 },
        reportedPortalUsd: { type: 'number', minimum: 0, maximum: 10_000_000, default: 0 },
        observedTrialSignups: { type: 'integer', minimum: 0, maximum: 1_000_000 },
        observedPaidConversions: { type: 'integer', minimum: 0, maximum: 1_000_000 },
        matureTrialsPastWindow: { type: 'integer', minimum: 0, maximum: 1_000_000 },
        expectedClickToTrialRate: { type: 'number', minimum: 0.001, maximum: 0.95 },
        postPublishSnapshots: {
          type: 'array',
          maxItems: 12,
          items: {
            type: 'object',
            required: ['platform', 'elapsedHours', 'impressions', 'views', 'retention3sPct', 'bridgeClicks'],
            properties: {
              platform: { type: 'string', enum: ['youtube_long', 'youtube_shorts', 'tiktok', 'instagram_reels'] },
              elapsedHours: { type: 'number', minimum: 0, maximum: 8760 },
              impressions: { type: 'integer', minimum: 0 },
              views: { type: 'integer', minimum: 0 },
              ctrPct: { type: 'number', minimum: 0, maximum: 100 },
              retention3sPct: { type: 'number', minimum: 0, maximum: 100 },
              bodyWatchTimeSharePct: { type: 'number', minimum: 0, maximum: 100 },
              pinnedLinkAlive: { type: 'boolean' },
              bridgeClicks: { type: 'integer', minimum: 0 },
              topComments: { type: 'array', maxItems: 12, items: { type: 'string', maxLength: 300 } },
            },
            additionalProperties: false,
          },
        },
        locale: { type: 'string', enum: ['vi', 'en'], default: 'en' },
      },
      additionalProperties: false,
    },
  },
];
