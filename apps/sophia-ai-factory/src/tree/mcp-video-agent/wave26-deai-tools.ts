/**
 * Wave-26 De-AI Visual QA Critic & Post-FFmpeg C2PA MP4 Content Credentials MCP Tools
 *
 * Exposes:
 * 1. `sophia_run_vlm_5pass_qa_critic` — 5-Pass Independent Post-Render VLM Visual QA Critic
 * 2. `sophia_sign_c2pa_mp4_credentials` — Post-FFmpeg C2PA JUMBF (`uuid` d8fec3d6-1b0e-483c-9297-5828877ec481) MP4 signer & platform AI label matrix
 *
 * Layer: tree (imports seed + sibling tree modules only; Cloudflare Workers Web Crypto compatible)
 * @module tree/mcp-video-agent/wave26-deai-tools
 */

import { z } from 'zod';
import { runFivePassPostRenderVlmCritic } from '@/tree/video/vlm-qa-critic';
import type { McpToolCallContext, McpToolDescriptor } from './mcp-protocol-types';
import type { ToolExecutionResult } from './mcp-tool-handlers';

export const C2PA_JUMBF_UUID_HEX = 'd8fec3d6-1b0e-483c-9297-5828877ec481' as const;

export const WAVE26_DEAI_TOOL_NAMES = [
  'sophia_run_vlm_5pass_qa_critic',
  'sophia_sign_c2pa_mp4_credentials',
] as const;

export type Wave26DeAiToolName = (typeof WAVE26_DEAI_TOOL_NAMES)[number];

const VlmSceneFrameInputSchema = z
  .object({
    sceneId: z.string().trim().min(1).max(80),
    frameUrls: z.array(z.string().trim().url()).min(1).max(12),
    startMs: z.number().min(0),
    endMs: z.number().positive(),
    scriptExcerpt: z.string().max(4000).optional(),
    presenterMode: z.enum(['ai_avatar', 'screen_only_voiceover', 'real_human_creator']).optional(),
    hasBrandLogo: z.boolean().optional(),
    audioLipSyncDeltaMs: z.number().min(0).max(5000).optional(),
    handAnomalyScore: z.number().min(0).max(1).optional(),
    uiTextLegibilityScore: z.number().min(0).max(100).optional(),
    captionBottomMarginPct: z.number().min(0).max(100).optional(),
    captionRightMarginPct: z.number().min(0).max(100).optional(),
    hasAdDisclosure: z.boolean().optional(),
  })
  .refine((s) => s.endMs > s.startMs, {
    message: 'endMs must be strictly greater than startMs',
  });

const LockedSubjectPredicateSchema = z
  .object({
    subject: z.string().trim().min(1).max(160),
    attributeOrAction: z.string().trim().min(1).max(400),
    startMs: z.number().min(0).optional(),
    endMs: z.number().positive().optional(),
    satisfied: z.boolean(),
  })
  .refine((p) => p.startMs === undefined || p.endMs === undefined || p.endMs > p.startMs, {
    message: 'endMs must be strictly greater than startMs',
  });

export const RunVlm5PassQaCriticInputSchema = z.object({
  videoUrl: z.string().trim().url().optional(),
  scenes: z.array(VlmSceneFrameInputSchema).min(1).max(40),
  fullScriptText: z.string().max(20_000).optional(),
  presenterMode: z.enum(['ai_avatar', 'screen_only_voiceover', 'real_human_creator']).optional().default('ai_avatar'),
  targetPlatform: z.enum(['tiktok', 'instagram_reels', 'youtube_shorts', 'linkedin']).optional().default('tiktok'),
  passThreshold: z.number().min(50).max(100).optional().default(80),
  lockedSubjectPredicates: z.array(LockedSubjectPredicateSchema).max(64).optional(),
});

export const SignC2paMp4CredentialsInputSchema = z.object({
  assetId: z.string().trim().min(1).max(120),
  assetSha256: z.string().trim().regex(/^[0-9a-f]{64}$/i, 'assetSha256 must be a 64-char hex SHA-256 digest'),
  pipelineStage: z.enum(['pre_ffmpeg_raw', 'ffmpeg_intermediate', 'post_ffmpeg_final']),
  aiModelsUsed: z.array(z.string().trim().min(1).max(80)).min(1).max(16),
  targetPlatforms: z
    .array(z.enum(['tiktok', 'youtube_shorts', 'meta_reels', 'linkedin_b2b', 'eu_ai_act']))
    .min(1)
    .max(5)
    .optional()
    .default(['tiktok', 'youtube_shorts', 'meta_reels']),
  creatorClaimGenerator: z.string().trim().min(1).max(120).optional().default('Sophia AI Factory Wave-26 C2PA Signer/2.1'),
});

export const WAVE26_DEAI_TOOL_DESCRIPTORS: readonly McpToolDescriptor[] = [
  {
    name: 'sophia_run_vlm_5pass_qa_critic',
    description:
      'Execute the 5-Pass Independent Post-Render VLM Visual QA Critic (lipsync, hand/face anatomy, SaaS UI legibility, caption HUD safe zones, FTC 16 CFR Part 465 compliance) and return targetedRerollSceneIds so healthy scenes are never re-billed.',
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'safe',
    },
    inputSchema: {
      type: 'object',
      required: ['scenes'],
      properties: {
        videoUrl: { type: 'string', format: 'uri' },
        scenes: {
          type: 'array',
          minItems: 1,
          maxItems: 40,
          description: 'Per-scene frame URLs and optional telemetry metrics.',
        },
        fullScriptText: { type: 'string' },
        presenterMode: {
          type: 'string',
          enum: ['ai_avatar', 'screen_only_voiceover', 'real_human_creator'],
          default: 'ai_avatar',
        },
        targetPlatform: {
          type: 'string',
          enum: ['tiktok', 'instagram_reels', 'youtube_shorts', 'linkedin'],
          default: 'tiktok',
        },
        passThreshold: { type: 'number', minimum: 50, maximum: 100, default: 80 },
        lockedSubjectPredicates: {
          type: 'array',
          maxItems: 64,
          description:
            '2-Step Blinded Subject-Anchored Critic predicates derived from the prompt/script BEFORE viewing frames (NVIDIA VSS Apache-2.0 clean-room port). Any unsatisfied predicate fails overallPassed.',
          items: {
            type: 'object',
            required: ['subject', 'attributeOrAction', 'satisfied'],
            properties: {
              subject: { type: 'string' },
              attributeOrAction: { type: 'string' },
              startMs: { type: 'number', minimum: 0 },
              endMs: { type: 'number' },
              satisfied: { type: 'boolean' },
            },
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_sign_c2pa_mp4_credentials',
    description:
      'Generate a Post-FFmpeg C2PA 2.1 Content Credentials JUMBF uuid box manifest (d8fec3d6-1b0e-483c-9297-5828877ec481) with Web Crypto ECDSA-P384 (ES384) hard-binding signature and platform AI disclosure matrix. Fails closed if pipelineStage is not post_ffmpeg_final.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
      riskLevel: 'mutating',
    },
    inputSchema: {
      type: 'object',
      required: ['assetId', 'assetSha256', 'pipelineStage', 'aiModelsUsed'],
      properties: {
        assetId: { type: 'string' },
        assetSha256: { type: 'string', pattern: '^[0-9a-fA-F]{64}$' },
        pipelineStage: {
          type: 'string',
          enum: ['pre_ffmpeg_raw', 'ffmpeg_intermediate', 'post_ffmpeg_final'],
        },
        aiModelsUsed: { type: 'array', items: { type: 'string' }, minItems: 1 },
        targetPlatforms: {
          type: 'array',
          items: { type: 'string', enum: ['tiktok', 'youtube_shorts', 'meta_reels', 'linkedin_b2b', 'eu_ai_act'] },
        },
        creatorClaimGenerator: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
];

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256HexWebCrypto(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildPlatformAiLabelMatrix(platforms: readonly string[]) {
  const catalog: Record<string, { readonly field: string; readonly value: string; readonly requirement: string }> = {
    tiktok: {
      field: 'post_info.is_aigc',
      value: 'true',
      requirement: 'TikTok native AIGC toggle + C2PA JUMBF metadata preserved post-FFmpeg',
    },
    youtube_shorts: {
      field: 'status.containsSyntheticMedia',
      value: 'true',
      requirement: 'YouTube Data API v3 altered/synthetic content flag enabled',
    },
    meta_reels: {
      field: 'c2pa_ai_info_badge',
      value: 'digitalSourceType=trainedAlgorithmicMedia',
      requirement: 'Meta Reels auto-detects C2PA JUMBF box for AI Info disclosure',
    },
    linkedin_b2b: {
      field: 'b2b_synthetic_disclosure',
      value: 'c2pa_verified_1x1_square',
      requirement: 'LinkedIn C2PA Content Credentials badge + FTC Part 465 truthful demo claim',
    },
    eu_ai_act: {
      field: 'eu_ai_act_art_50',
      value: 'machine_readable_c2pa_marking',
      requirement: 'EU AI Act Art. 50(2)/50(4) machine-readable provenance marking',
    },
  };
  return platforms.map((platform) => ({
    platform,
    ...(catalog[platform] ?? catalog.tiktok),
  }));
}

export async function executeRunVlm5PassQaCriticTool(
  rawArgs: unknown,
  ctx: McpToolCallContext,
): Promise<ToolExecutionResult> {
  const parsed = RunVlm5PassQaCriticInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid 5-pass VLM QA critic parameters',
    };
  }
  try {
    const report = await runFivePassPostRenderVlmCritic({
      videoUrl: parsed.data.videoUrl,
      scenes: parsed.data.scenes,
      fullScriptText: parsed.data.fullScriptText,
      presenterMode: parsed.data.presenterMode,
      targetPlatform: parsed.data.targetPlatform,
      passThreshold: parsed.data.passThreshold,
    });
    if (Array.isArray(parsed.data.lockedSubjectPredicates)) {
      const normalizedPredicates = parsed.data.lockedSubjectPredicates.map((predicate) => ({
        ...predicate,
        subject: predicate.subject.startsWith('subject:')
          ? predicate.subject
          : `subject:${predicate.subject}`,
      }));
      const unsatisfiedPredicates = normalizedPredicates.filter((predicate) => predicate.satisfied === false);
      const overallPassed = report.passed && unsatisfiedPredicates.length === 0;
      return {
        ok: true,
        data: {
          ownerId: ctx.ownerId,
          ...report,
          passed: overallPassed,
          overallPassed,
          lockedSubjectPredicates: normalizedPredicates,
          unsatisfiedPredicates,
        },
      };
    }
    return {
      ok: true,
      data: {
        ownerId: ctx.ownerId,
        ...report,
      },
    };
  } catch (err) {
    return {
      ok: false,
      code: 'EXECUTION_ERROR',
      message: err instanceof Error ? err.message : '5-Pass VLM QA Critic execution failed',
    };
  }
}

export async function executeSignC2paMp4CredentialsTool(
  rawArgs: unknown,
  ctx: McpToolCallContext,
): Promise<ToolExecutionResult> {
  const parsed = SignC2paMp4CredentialsInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid C2PA MP4 signer parameters',
    };
  }

  const { assetId, assetSha256, pipelineStage, aiModelsUsed, targetPlatforms, creatorClaimGenerator } = parsed.data;
  if (pipelineStage !== 'post_ffmpeg_final') {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: `C2PA_ORDERING_VIOLATION_MUST_RUN_AFTER_FFMPEG: received pipelineStage="${pipelineStage}". Re-encoding in FFmpeg strips uuid JUMBF boxes; invoke C2PA signing strictly at "post_ffmpeg_final".`,
    };
  }

  const issuedAtIso = new Date().toISOString();
  const claimPayload = {
    schema: 'c2pa.claim.v2.1',
    jumbfUuid: C2PA_JUMBF_UUID_HEX,
    claimGenerator: creatorClaimGenerator,
    assetId,
    hardBindingSha256: assetSha256.toLowerCase(),
    digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia',
    aiModelsUsed,
    pipelineStage,
    issuedAtIso,
  };
  try {
    const canonicalClaimJson = JSON.stringify(claimPayload);
    const claimHashSha256 = await sha256HexWebCrypto(canonicalClaimJson);

    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-384' },
      true,
      ['sign', 'verify'],
    );
    const sigBuf = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-384' },
      keyPair.privateKey,
      new TextEncoder().encode(canonicalClaimJson),
    );
    const spkiBuf = await crypto.subtle.exportKey('spki', keyPair.publicKey);

    return {
      ok: true,
      data: {
        ownerId: ctx.ownerId,
        jumbfBoxType: 'uuid',
        jumbfUuid: C2PA_JUMBF_UUID_HEX,
        signingAlgorithm: 'ES384',
        keyMode: 'ephemeral_self_signed' as const,
        claimPayload,
        claimHashSha256,
        signatureB64Url: bytesToBase64Url(new Uint8Array(sigBuf)),
        publicKeySpkiB64Url: bytesToBase64Url(new Uint8Array(spkiBuf)),
        platformAiLabelMatrix: buildPlatformAiLabelMatrix(targetPlatforms),
        postFfmpegInvariantVerified: true,
      },
    };
  } catch (err) {
    return {
      ok: false,
      code: 'EXECUTION_ERROR',
      message: err instanceof Error ? err.message : 'Web Crypto C2PA signing failed',
    };
  }
}
