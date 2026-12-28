/**
 * Model Context Protocol (MCP 2025-03-26 Streamable HTTP JSON-RPC 2.0) Types
 *
 * Pure domain types and JSON-RPC 2.0 envelope builders for Sophia's inbound
 * Video & ZAi Affiliate MCP Server.
 *
 * Layer: tree (imports seed only, zero side effects)
 * @module tree/mcp-video-agent/mcp-protocol-types
 */

import type { Tier } from '@/seed/types';

export const MCP_PROTOCOL_VERSION = '2025-03-26' as const;

export const MCP_ENDPOINT_URL = 'https://aff.mekongmind.com/api/mcp' as const;

export const MCP_DOCS_URL = 'https://aff.mekongmind.com/vi/guide' as const;

export const MCP_SERVER_INFO = {
  name: 'sophia-video-affiliate-mcp',
  version: '1.0.0',
} as const;

export const JSON_RPC_ERROR_CODES = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32003,
  PAYLOAD_TOO_LARGE: -32013,
} as const;

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: JsonRpcId;
  readonly method: string;
  readonly params?: unknown;
}

export interface JsonRpcErrorObject {
  readonly code: number;
  readonly message: string;
  readonly data?: unknown;
}

export interface JsonRpcSuccessResponse<T = unknown> {
  readonly jsonrpc: '2.0';
  readonly id: JsonRpcId;
  readonly result: T;
}

export interface JsonRpcErrorResponse {
  readonly jsonrpc: '2.0';
  readonly id: JsonRpcId;
  readonly error: JsonRpcErrorObject;
}

export type JsonRpcResponse<T = unknown> =
  | JsonRpcSuccessResponse<T>
  | JsonRpcErrorResponse;

export const SOPHIA_MCP_TOOL_NAMES = [
  'sophia_zai_hunt_deals',
  'sophia_plan_1long_3short_funnel',
  'sophia_score_video_conversion',
  'sophia_export_fcpxml_110',
  'sophia_compute_prime_schedule',
  'sophia_list_inspiration_workflows',
  'sophia_zai_reconcile_direct_usd',
  'sophia_ingest_zai_handoff',
  'sophia_execute_marketing_campaign',
  'sophia_compile_geo_seo_pack',
  'sophia_pull_marketing_telemetry',
  'sophia_issue_zai_sovereign_lease',
  'sophia_sync_zai_sovereign_oracle',
  'sophia_run_vlm_5pass_qa_critic',
  'sophia_sign_c2pa_mp4_credentials',
  'sophia_check_byok_balance',
  'sophia_check_social_channel_readiness',
  'sophia_sync_master_347_policy_ledger',
] as const;

export type SophiaMcpToolName = (typeof SOPHIA_MCP_TOOL_NAMES)[number];

export type McpToolRiskLevel = 'safe' | 'mutating' | 'destructive';

export interface McpToolAnnotations {
  readonly readOnlyHint: boolean;
  readonly destructiveHint: boolean;
  readonly idempotentHint: boolean;
  readonly openWorldHint: boolean;
  readonly riskLevel: McpToolRiskLevel;
}

export interface McpToolDescriptor {
  readonly name: SophiaMcpToolName;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly annotations: McpToolAnnotations;
}

export interface McpToolCallContext {
  readonly ownerId: string;
  readonly keyId?: string;
  readonly tier?: Tier | 'FREE';
  readonly db?: D1Database | null;
  readonly privateKeyPkcs8PemOrB64Url?: string;
  readonly publicKeySpkiPemOrB64Url?: string;
}

export type McpClientId =
  | 'claude_code'
  | 'cursor'
  | 'codex_windsurf'
  | 'claude_desktop'
  | 'openclaw';

export interface McpInspirationWorkflow {
  readonly id: string;
  readonly category: 'deal_radar' | 'conversion_script' | 'nle_export' | 'distribution' | 'localization' | 'full_loop';
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly outcomeBadgeVi: string;
  readonly outcomeBadgeEn: string;
  readonly toolsUsed: readonly SophiaMcpToolName[];
  readonly promptVi: string;
  readonly promptEn: string;
}

export function buildJsonRpcSuccess<T>(
  id: JsonRpcId,
  result: T,
): JsonRpcSuccessResponse<T> {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

export function buildJsonRpcError(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcErrorResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}
