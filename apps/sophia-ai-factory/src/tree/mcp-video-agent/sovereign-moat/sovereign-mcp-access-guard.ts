/**
 * Sophia Sovereign `/api/mcp` Access Guard
 *
 * Pure deterministic tier, scoped API-key permission, Ed25519 capability lease,
 * and replay-proof HMAC-SHA256 request gate for Sophia's inbound MCP server.
 *
 * Layer: tree (imports seed + sibling sovereign-moat modules only)
 * @module tree/mcp-video-agent/sovereign-moat/sovereign-mcp-access-guard
 */

import type { Tier } from '@/seed/types';
import {
  verifyEdgeSovereignLeaseToken,
  verifyReplayProofRequestHmac,
  type BoundedNonceReplayCache,
  type ReplayHmacErrorCode,
  type SovereignLeaseCapability,
  type SovereignLeasePayload,
  type SovereignLeaseVerifyErrorCode,
} from './sovereign-ed25519-edge';
import {
  SOVEREIGN_MOAT_TOOL_NAMES,
  type SovereignMoatToolName,
} from './sovereign-oracle-schemas';

export type SovereignGateTier = Tier | 'FREE';

export const SOVEREIGN_UPGRADE_URL = 'https://aff.mekongmind.com/pricing?tier=MASTER' as const;

export const MCP_PERMISSION_SCOPES = [
  'mcp:*',
  'mcp:read',
  'mcp:execute',
  'mcp:reconcile',
  'mcp:sovereign_oracle',
] as const;

export type McpPermissionScope = (typeof MCP_PERMISSION_SCOPES)[number];

const SOVEREIGN_TOOL_SET: ReadonlySet<string> = new Set<SovereignMoatToolName>(
  SOVEREIGN_MOAT_TOOL_NAMES,
);

const TOOL_REQUIRED_SCOPE_MAP: Readonly<Record<string, Exclude<McpPermissionScope, 'mcp:*'>>> = {
  sophia_zai_hunt_deals: 'mcp:read',
  sophia_list_inspiration_workflows: 'mcp:read',
  sophia_score_video_conversion: 'mcp:read',
  sophia_compute_prime_schedule: 'mcp:read',
  sophia_pull_marketing_telemetry: 'mcp:read',
  sophia_check_byok_balance: 'mcp:read',
  sophia_check_social_channel_readiness: 'mcp:read',
  sophia_plan_1long_3short_funnel: 'mcp:execute',
  sophia_export_fcpxml_110: 'mcp:execute',
  sophia_ingest_zai_handoff: 'mcp:execute',
  sophia_execute_marketing_campaign: 'mcp:execute',
  sophia_compile_geo_seo_pack: 'mcp:execute',
  sophia_zai_reconcile_direct_usd: 'mcp:reconcile',
  sophia_issue_zai_sovereign_lease: 'mcp:sovereign_oracle',
  sophia_sync_zai_sovereign_oracle: 'mcp:sovereign_oracle',
  sophia_sync_master_347_policy_ledger: 'mcp:sovereign_oracle',
  sophia_run_vlm_5pass_qa_critic: 'mcp:read',
  sophia_sign_c2pa_mp4_credentials: 'mcp:execute',
};

export interface SovereignHeadersInput {
  readonly 'x-zai-lease'?: string | null;
  readonly 'x-zai-timestamp'?: string | null;
  readonly 'x-zai-nonce'?: string | null;
  readonly 'x-zai-request-hmac'?: string | null;
  readonly [headerName: string]: string | null | undefined;
}

export interface EvaluateSovereignMcpAccessGateInput {
  readonly tier: SovereignGateTier;
  readonly ownerId: string;
  readonly keyId: string;
  readonly apiKeyPermissions: readonly string[];
  readonly toolName: string;
  readonly toolArguments?: Readonly<Record<string, unknown>>;
  readonly hasAuthoredCreativeOverrides?: boolean;
  readonly headers?: Headers | SovereignHeadersInput;
  readonly requireSignedLease?: boolean;
  readonly publicKeySpkiPemOrB64Url?: string;
  readonly method?: string;
  readonly pathname?: string;
  readonly rawBody?: string;
  readonly nowUnixSec?: number;
  readonly maxSkewSec?: number;
  readonly seenNonceCache?: BoundedNonceReplayCache;
}

export type SovereignGateDenyCode =
  | 'TIER_UPGRADE_REQUIRED'
  | 'INSUFFICIENT_KEY_SCOPE'
  | 'LICENSE_LEASE_REQUIRED'
  | 'LEASE_EXPIRED'
  | 'REPLAY_OR_HMAC_INVALID';

export type SovereignMcpAccessGateDecision =
  | {
      readonly allowed: true;
      readonly httpStatus: 200;
      readonly tier: SovereignGateTier;
      readonly requiredScope: Exclude<McpPermissionScope, 'mcp:*'>;
      readonly legacyUnscopedKey: boolean;
      readonly verifiedLease?: SovereignLeasePayload;
      readonly replayNonce?: string;
    }
  | {
      readonly allowed: false;
      readonly httpStatus: 403;
      readonly code: SovereignGateDenyCode;
      readonly message: string;
      readonly requiredTier?: 'ENTERPRISE' | 'MASTER';
      readonly requiredScope?: Exclude<McpPermissionScope, 'mcp:*'>;
      readonly upgradeUrl?: typeof SOVEREIGN_UPGRADE_URL;
      readonly leaseErrorCode?: SovereignLeaseVerifyErrorCode;
      readonly hmacErrorCode?: ReplayHmacErrorCode;
    };

export function isSovereignTier(tier: SovereignGateTier): tier is 'ENTERPRISE' | 'MASTER' {
  return tier === 'ENTERPRISE' || tier === 'MASTER';
}

export function resolveRequiredScopeForMcpTool(
  toolName: string,
): Exclude<McpPermissionScope, 'mcp:*'> {
  return TOOL_REQUIRED_SCOPE_MAP[toolName] ?? 'mcp:execute';
}

export function resolveRequiredLeaseCapability(
  toolName: string,
  usesDirectorOverrides: boolean,
): SovereignLeaseCapability {
  if (usesDirectorOverrides) {
    return 'claude_director_override';
  }
  if (toolName === 'sophia_sync_zai_sovereign_oracle') {
    return 'sophia_sovereign_oracle';
  }
  if (toolName === 'sophia_issue_zai_sovereign_lease') {
    return 'zai_cli_core';
  }
  return 'sophia_mcp_execute';
}

function readHeaderCaseInsensitive(
  headers: Headers | SovereignHeadersInput | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  if (typeof (headers as { get?: unknown }).get === 'function') {
    return (headers as Headers).get(name);
  }
  const target = name.toLowerCase();
  const record = headers as SovereignHeadersInput;
  for (const [key, value] of Object.entries(record)) {
    if (key.toLowerCase() === target) {
      return value ?? null;
    }
  }
  return null;
}

function detectDirectorOverrides(input: EvaluateSovereignMcpAccessGateInput): boolean {
  if (input.hasAuthoredCreativeOverrides === true) return true;
  if (!input.toolArguments) return false;
  const overrides = input.toolArguments.authoredCreativeOverrides;
  return overrides !== undefined && overrides !== null;
}

function hasRequiredMcpPermission(
  normalizedPermissions: readonly string[],
  requiredScope: Exclude<McpPermissionScope, 'mcp:*'>,
  tier: SovereignGateTier,
): boolean {
  if (normalizedPermissions.includes('mcp:*') || normalizedPermissions.includes(requiredScope)) {
    return true;
  }
  if (requiredScope === 'mcp:read') {
    return normalizedPermissions.includes('video:read');
  }
  if (requiredScope === 'mcp:execute') {
    return normalizedPermissions.includes('video:write');
  }
  if (
    (requiredScope === 'mcp:reconcile' || requiredScope === 'mcp:sovereign_oracle') &&
    isSovereignTier(tier)
  ) {
    return normalizedPermissions.includes('video:write');
  }
  return false;
}

export async function evaluateSovereignMcpAccessGate(
  input: EvaluateSovereignMcpAccessGateInput,
): Promise<SovereignMcpAccessGateDecision> {
  const usesDirectorOverrides = detectDirectorOverrides(input);
  const requiresSovereignTier =
    SOVEREIGN_TOOL_SET.has(input.toolName) || usesDirectorOverrides;

  if (requiresSovereignTier && !isSovereignTier(input.tier)) {
    const featureLabel = usesDirectorOverrides
      ? 'authoredCreativeOverrides Director Passthrough'
      : `Sovereign MCP tool "${input.toolName}"`;
    return {
      allowed: false,
      httpStatus: 403,
      code: 'TIER_UPGRADE_REQUIRED',
      requiredTier: 'ENTERPRISE',
      upgradeUrl: SOVEREIGN_UPGRADE_URL,
      message: `${featureLabel} requires an ENTERPRISE or MASTER subscription (current tier: ${input.tier}). Upgrade at ${SOVEREIGN_UPGRADE_URL}`,
    };
  }

  const requiredScope = resolveRequiredScopeForMcpTool(input.toolName);
  const legacyUnscopedKey = input.apiKeyPermissions.length === 0;
  const normalizedPermissions = input.apiKeyPermissions
    .map((perm) => perm.trim().toLowerCase())
    .filter((perm) => perm.length > 0);

  if (!legacyUnscopedKey && !hasRequiredMcpPermission(normalizedPermissions, requiredScope, input.tier)) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'INSUFFICIENT_KEY_SCOPE',
      requiredScope,
      message: `API key lacks required scope "${requiredScope}" (or "mcp:*") for tool "${input.toolName}".`,
    };
  }

  const leaseHeader = readHeaderCaseInsensitive(input.headers, 'x-zai-lease')?.trim() ?? '';
  const shouldVerifyLease = input.requireSignedLease === true || leaseHeader.length > 0;

  if (!shouldVerifyLease) {
    return {
      allowed: true,
      httpStatus: 200,
      tier: input.tier,
      requiredScope,
      legacyUnscopedKey,
    };
  }

  if (!leaseHeader) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'LICENSE_LEASE_REQUIRED',
      upgradeUrl: SOVEREIGN_UPGRADE_URL,
      message: 'Signed Ed25519 x-zai-lease header is required for this Sovereign MCP request.',
    };
  }

  const publicKey = input.publicKeySpkiPemOrB64Url?.trim() ?? '';
  if (!publicKey) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'LICENSE_LEASE_REQUIRED',
      message: 'Sovereign Ed25519 public key is not configured for lease verification.',
    };
  }

  const requiredCapability = resolveRequiredLeaseCapability(
    input.toolName,
    usesDirectorOverrides,
  );
  const leaseCheck = await verifyEdgeSovereignLeaseToken(leaseHeader, {
    publicKeySpkiPemOrB64Url: publicKey,
    nowUnixSec: input.nowUnixSec,
    expectedOwnerId: input.ownerId,
    expectedKeyId: input.keyId,
    requiredCapability,
  });

  if (!leaseCheck.ok) {
    const denyCode: SovereignGateDenyCode =
      leaseCheck.code === 'LEASE_EXPIRED' ? 'LEASE_EXPIRED' : 'LICENSE_LEASE_REQUIRED';
    return {
      allowed: false,
      httpStatus: 403,
      code: denyCode,
      leaseErrorCode: leaseCheck.code,
      upgradeUrl: SOVEREIGN_UPGRADE_URL,
      message: leaseCheck.message,
    };
  }

  const hmacCheck = await verifyReplayProofRequestHmac({
    sessionHmacKeyB64Url: leaseCheck.payload.sessionHmacKeyB64Url,
    timestampHeader: readHeaderCaseInsensitive(input.headers, 'x-zai-timestamp'),
    nonceHeader: readHeaderCaseInsensitive(input.headers, 'x-zai-nonce'),
    requestHmacHeader: readHeaderCaseInsensitive(input.headers, 'x-zai-request-hmac'),
    method: input.method ?? 'POST',
    pathname: input.pathname ?? '/api/mcp',
    rawBody: input.rawBody ?? '',
    nowUnixSec: input.nowUnixSec,
    maxSkewSec: input.maxSkewSec,
    seenNonceCache: input.seenNonceCache,
  });

  if (!hmacCheck.ok) {
    return {
      allowed: false,
      httpStatus: 403,
      code: 'REPLAY_OR_HMAC_INVALID',
      hmacErrorCode: hmacCheck.code,
      message: hmacCheck.message,
    };
  }

  return {
    allowed: true,
    httpStatus: 200,
    tier: input.tier,
    requiredScope,
    legacyUnscopedKey,
    verifiedLease: leaseCheck.payload,
    replayNonce: hmacCheck.nonce,
  };
}
