/**
 * Sophia Sovereign Moat MCP Tool Schemas & Descriptors
 *
 * Defines strict Zod validation schemas and MCP `tools/list` descriptors for
 * Sophia's 2 Sovereign Moat `/api/mcp` tools:
 *   1. `sophia_issue_zai_sovereign_lease`
 *   2. `sophia_sync_zai_sovereign_oracle`
 *
 * Layer: tree (imports seed + zod only)
 * @module tree/mcp-video-agent/sovereign-moat/sovereign-oracle-schemas
 */

import { z } from 'zod';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import type { McpToolAnnotations } from '../mcp-protocol-types';

export const SOVEREIGN_MOAT_TOOL_NAMES = [
  'sophia_issue_zai_sovereign_lease',
  'sophia_sync_zai_sovereign_oracle',
] as const;

export type SovereignMoatToolName = (typeof SOVEREIGN_MOAT_TOOL_NAMES)[number];

export interface SovereignMcpToolDescriptor {
  readonly name: SovereignMoatToolName;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly annotations: McpToolAnnotations;
}

const GlobalVideoLocaleSchema = z.enum(GLOBAL_VIDEO_LOCALES);

export const ANONYMOUS_SENTINEL_SIGNAL_TYPES = [
  'commission_cut',
  'cookie_shortened',
  'cross_subdomain_drop',
  'shaving_suspected',
] as const;

export type AnonymousSentinelSignalType = (typeof ANONYMOUS_SENTINEL_SIGNAL_TYPES)[number];

export const AnonymousSentinelSignalSchema = z
  .object({
    domain: z.string().trim().min(3).max(253),
    signalType: z.enum(ANONYMOUS_SENTINEL_SIGNAL_TYPES),
    observedAtIso: z.string().trim().datetime().optional(),
  })
  .strict();

export type AnonymousSentinelSignal = z.infer<typeof AnonymousSentinelSignalSchema>;

export const IssueSovereignLeaseInputSchema = z
  .object({
    requestedTtlHours: z.number().int().min(1).max(168).optional().default(72),
    buildAttestationSha256: z
      .string()
      .trim()
      .regex(/^[0-9a-fA-F]{64}$/, 'buildAttestationSha256 must be a 64-character hex SHA-256 digest')
      .optional(),
    clientVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

export type IssueSovereignLeaseInput = z.infer<typeof IssueSovereignLeaseInputSchema>;

export const SyncSovereignOracleInputSchema = z
  .object({
    domains: z.array(z.string().trim().min(3).max(253)).max(25).optional().default([]),
    nicheCategory: z.string().trim().min(1).max(64).optional(),
    locale: GlobalVideoLocaleSchema.optional().default('en'),
    anonymousSentinelSignals: z.array(AnonymousSentinelSignalSchema).max(50).optional().default([]),
  })
  .strict();

export type SyncSovereignOracleInput = z.infer<typeof SyncSovereignOracleInputSchema>;

export const SOVEREIGN_MOAT_TOOL_DESCRIPTORS: readonly SovereignMcpToolDescriptor[] = [
  {
    name: 'sophia_issue_zai_sovereign_lease',
    description:
      'Issue a signed Ed25519 zai_lease_v1 capability lease token (default 72h, max 168h) with a 32-byte replay-proof session HMAC key for ENTERPRISE or MASTER Sophia tenants.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
      riskLevel: 'mutating',
    },
    inputSchema: {
      type: 'object',
      properties: {
        requestedTtlHours: {
          type: 'integer',
          minimum: 1,
          maximum: 168,
          default: 72,
          description: 'Requested lease duration in hours (1–168, default 72h).',
        },
        buildAttestationSha256: {
          type: 'string',
          pattern: '^[0-9a-fA-F]{64}$',
          description: 'Optional 64-char hex SHA-256 digest of the ZAi CLI binary attestation.',
        },
        clientVersion: {
          type: 'string',
          maxLength: 64,
          description: 'Optional ZAi CLI / MCP client semantic version.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'sophia_sync_zai_sovereign_oracle',
    description:
      'Sync Sophia Cloud Sovereign Threat Registry (intermediary traps, www->app OAuth cookie-drop risks, Safari ITP 7-day caps, predatory clauses) and 12-locale compounding Niche EPC & UCB1 Winning Hook Priors (ENTERPRISE/MASTER only).',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      riskLevel: 'mutating',
    },
    inputSchema: {
      type: 'object',
      properties: {
        domains: {
          type: 'array',
          maxItems: 25,
          items: { type: 'string', minLength: 3, maxLength: 253 },
          description: 'Up to 25 target SaaS domains to evaluate against Sophia Sovereign Threat Registry.',
        },
        nicheCategory: {
          type: 'string',
          maxLength: 64,
          description: 'Optional affiliate SaaS niche category (e.g. ai_video, seo, b2b_outreach, design, creator_tools).',
        },
        locale: {
          type: 'string',
          enum: [...GLOBAL_VIDEO_LOCALES],
          default: 'en',
          description: 'Primary buyer video locale among Sophia’s 12 global markets.',
        },
        anonymousSentinelSignals: {
          type: 'array',
          maxItems: 50,
          items: {
            type: 'object',
            required: ['domain', 'signalType'],
            properties: {
              domain: { type: 'string', minLength: 3, maxLength: 253 },
              signalType: {
                type: 'string',
                enum: [...ANONYMOUS_SENTINEL_SIGNAL_TYPES],
              },
              observedAtIso: { type: 'string', format: 'date-time' },
            },
            additionalProperties: false,
          },
          description: 'Optional anonymized telemetry signals from ZAi Sentinel probes.',
        },
      },
      additionalProperties: false,
    },
  },
];
