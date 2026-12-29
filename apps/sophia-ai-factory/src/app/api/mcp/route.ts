/**
 * Sophia Inbound Video & ZAi Affiliate MCP Server
 *
 * Implements Model Context Protocol (MCP 2025-03-26 Streamable HTTP JSON-RPC 2.0):
 * - GET  /api/mcp : Public capability metadata (zero secrets, zero side effects)
 * - POST /api/mcp : Strict `Authorization: Bearer <raas_api_key>` authenticated
 *                   JSON-RPC 2.0 endpoint (`initialize`, `notifications/*`,
 *                   `ping`, `tools/list`, `tools/call`) — NEVER falls back to cookies.
 *
 * @module app/api/mcp/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyApiKey } from '@/forest/api-keys/d1-store';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { getUserTier } from '@/seed/db/get-user-tier';
import {
  JSON_RPC_ERROR_CODES,
  MCP_DOCS_URL,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_INFO,
  MCP_TOOL_DESCRIPTORS,
  SOPHIA_MCP_TOOL_NAMES,
  buildJsonRpcError,
  buildJsonRpcSuccess,
  createBoundedNonceReplayCache,
  evaluateSovereignMcpAccessGate,
  executeSophiaMcpToolAsync,
  type JsonRpcId,
  type SovereignGateTier,
  type SovereignMcpAccessGateDecision,
} from '@/tree/mcp-video-agent';
import {
  getMemoizedZaiCliSha256ForOrigin,
  getMemoizedZaiSkillsManifestSha256,
} from '@/tree/mcp-video-agent/zai-release-announcement';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 64 * 1024;
// Best-effort per-isolate nonce replay cache within the +/-300s HMAC skew window.
const MCP_NONCE_REPLAY_CACHE = createBoundedNonceReplayCache(2048);

function getRuntimeEnvVar(name: string): string | undefined {
  try {
    const directEnv = (globalThis as unknown as Record<string, Record<string, unknown> | undefined>).__env;
    const directVal = directEnv?.[name];
    if (typeof directVal === 'string' && directVal.trim().length > 0) {
      return directVal.trim();
    }
    const ctx = (
      globalThis as Record<symbol, { env?: Record<string, unknown> }>
    )[Symbol.for('__cloudflare-context__')];
    const cfVal = ctx?.env?.[name];
    if (typeof cfVal === 'string' && cfVal.trim().length > 0) {
      return cfVal.trim();
    }
    if (typeof process !== 'undefined' && typeof process.env?.[name] === 'string') {
      const procVal = process.env[name].trim();
      if (procVal.length > 0) return procVal;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

const JsonRpcEnvelopeSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(120),
  params: z.unknown().optional(),
});

const ToolCallParamsSchema = z.object({
  name: z.enum(SOPHIA_MCP_TOOL_NAMES),
  arguments: z.record(z.string(), z.unknown()).optional(),
});

function getD1(): D1Database | null {
  try {
    const env = (globalThis as unknown as Record<string, Record<string, unknown>>).__env;
    if (env?.DB) return env.DB as D1Database;
    const ctx = (
      globalThis as Record<symbol, { env?: Record<string, unknown> }>
    )[Symbol.for('__cloudflare-context__')];
    if (ctx?.env?.DB) return ctx.env.DB as D1Database;
    return null;
  } catch {
    return null;
  }
}

function extractBearerToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

async function resolveApiKeyOwnerId(db: D1Database, apiKeyId: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT owner_id FROM raas_user_api_keys WHERE id = ?1 AND revoked_at IS NULL')
    .bind(apiKeyId)
    .first<{ owner_id: string }>();
  return row?.owner_id ?? null;
}

function buildZaiBundleHeaders(originUrl?: string): Record<string, string> {
  return {
    'X-Zai-Cli-Sha256': getMemoizedZaiCliSha256ForOrigin(originUrl),
    'X-Zai-Skills-Sha256': getMemoizedZaiSkillsManifestSha256(),
  };
}

function jsonRpcResponse(body: unknown, status: number, originUrl?: string): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
      ...(originUrl ? buildZaiBundleHeaders(originUrl) : {}),
    },
  });
}

interface McpCallerContext {
  readonly ownerId: string;
  readonly keyId: string;
  readonly tier: SovereignGateTier;
  readonly db: D1Database;
  readonly apiKeyPermissions: readonly string[];
  readonly headers: Headers;
  readonly rawBody: string;
  readonly originUrl?: string;
}

function buildGateErrorData(
  gateDecision: Extract<SovereignMcpAccessGateDecision, { readonly allowed: false }>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries({
      code: gateDecision.code,
      requiredTier: gateDecision.requiredTier,
      requiredScope: gateDecision.requiredScope,
      upgradeUrl: gateDecision.upgradeUrl,
      leaseErrorCode: gateDecision.leaseErrorCode,
      hmacErrorCode: gateDecision.hmacErrorCode,
    }).filter(([, val]) => val !== undefined),
  );
}

async function handleToolsCall(
  id: JsonRpcId,
  params: unknown,
  caller: McpCallerContext,
): Promise<NextResponse> {
  const callParams = ToolCallParamsSchema.safeParse(params);
  if (!callParams.success) {
    return jsonRpcResponse(
      buildJsonRpcError(
        id,
        JSON_RPC_ERROR_CODES.INVALID_PARAMS,
        callParams.error.issues[0]?.message ?? 'Invalid tools/call parameters',
      ),
      400,
    );
  }

  const publicKeySpkiPemOrB64Url = getRuntimeEnvVar('ZAI_SOVEREIGN_ED25519_PUBLIC_KEY');
  const privateKeyPkcs8PemOrB64Url = getRuntimeEnvVar('ZAI_SOVEREIGN_ED25519_PRIVATE_KEY');

  const gateDecision = await evaluateSovereignMcpAccessGate({
    tier: caller.tier,
    ownerId: caller.ownerId,
    keyId: caller.keyId,
    apiKeyPermissions: caller.apiKeyPermissions,
    toolName: callParams.data.name,
    toolArguments: callParams.data.arguments ?? {},
    headers: caller.headers,
    publicKeySpkiPemOrB64Url,
    method: 'POST',
    pathname: '/api/mcp',
    rawBody: caller.rawBody,
    seenNonceCache: MCP_NONCE_REPLAY_CACHE,
  });

  if (!gateDecision.allowed) {
    return jsonRpcResponse(
      buildJsonRpcError(
        id,
        JSON_RPC_ERROR_CODES.FORBIDDEN,
        gateDecision.message,
        buildGateErrorData(gateDecision),
      ),
      403,
    );
  }

  const result = await executeSophiaMcpToolAsync(
    callParams.data.name,
    callParams.data.arguments ?? {},
    {
      ownerId: caller.ownerId,
      keyId: caller.keyId,
      tier: caller.tier,
      db: caller.db,
      privateKeyPkcs8PemOrB64Url,
      publicKeySpkiPemOrB64Url,
    },
  );

  if (!result.ok) {
    const isInternal = result.code === 'EXECUTION_ERROR';
    return jsonRpcResponse(
      buildJsonRpcError(
        id,
        isInternal ? JSON_RPC_ERROR_CODES.INTERNAL_ERROR : JSON_RPC_ERROR_CODES.INVALID_PARAMS,
        result.message,
      ),
      isInternal ? 500 : 400,
    );
  }

  return jsonRpcResponse(
    buildJsonRpcSuccess(id, {
      content: [{ type: 'text', text: JSON.stringify(result.data, null, 2) }],
      structuredContent: result.data,
      isError: false,
    }),
    200,
    caller.originUrl,
  );
}

async function dispatchMcpMethod(
  method: string,
  id: JsonRpcId,
  hasId: boolean,
  params: unknown,
  caller: McpCallerContext,
): Promise<NextResponse> {
  if (method.startsWith('notifications/') && !hasId) {
    return new NextResponse(null, {
      status: 202,
      headers: {
        'Cache-Control': 'no-store',
        'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
      },
    });
  }

  switch (method) {
    case 'initialize':
      return jsonRpcResponse(
        buildJsonRpcSuccess(id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: MCP_SERVER_INFO,
        }),
        200,
        caller.originUrl,
      );

    case 'notifications/initialized':
      return new NextResponse(null, {
        status: 202,
        headers: {
          'Cache-Control': 'no-store',
          'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
        },
      });

    case 'ping':
      return jsonRpcResponse(buildJsonRpcSuccess(id, {}), 200);

    case 'resources/list':
      return jsonRpcResponse(buildJsonRpcSuccess(id, { resources: [] }), 200);

    case 'resources/templates/list':
      return jsonRpcResponse(buildJsonRpcSuccess(id, { resourceTemplates: [] }), 200);

    case 'prompts/list':
      return jsonRpcResponse(buildJsonRpcSuccess(id, { prompts: [] }), 200);

    case 'logging/setLevel':
      return jsonRpcResponse(buildJsonRpcSuccess(id, {}), 200);

    case 'completion/complete':
      return jsonRpcResponse(
        buildJsonRpcSuccess(id, { completion: { values: [], total: 0, hasMore: false } }),
        200,
      );

    case 'tools/list':
      return jsonRpcResponse(
        buildJsonRpcSuccess(id, { tools: MCP_TOOL_DESCRIPTORS }),
        200,
        caller.originUrl,
      );

    case 'tools/call':
      return handleToolsCall(id, params, caller);

    default:
      return jsonRpcResponse(
        buildJsonRpcError(id, JSON_RPC_ERROR_CODES.METHOD_NOT_FOUND, `Method not found: ${method}`),
        400,
      );
  }
}

function buildMethodNotAllowedPostOnlyResponse(): NextResponse {
  return new NextResponse(null, {
    status: 405,
    headers: {
      Allow: 'POST',
      'Cache-Control': 'no-store',
      Vary: 'Accept',
      'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
    },
  });
}

export async function GET(req?: NextRequest): Promise<NextResponse> {
  const accept = req?.headers?.get('accept')?.toLowerCase() ?? '';
  if (accept.includes('text/event-stream')) {
    return buildMethodNotAllowedPostOnlyResponse();
  }

  return NextResponse.json(
    {
      serverInfo: MCP_SERVER_INFO,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: 'streamable-http',
      auth: 'Bearer raas_user_api_keys',
      docsUrl: MCP_DOCS_URL,
      toolsCount: MCP_TOOL_DESCRIPTORS.length,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=300',
        Vary: 'Accept',
        'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
      },
    },
  );
}

export async function DELETE(): Promise<NextResponse> {
  return buildMethodNotAllowedPostOnlyResponse();
}

export const POST = withRateLimit(
  async function POST(req: NextRequest): Promise<NextResponse> {
    // 1. Strict Bearer API-key authentication — NEVER fall back to session cookies
    const token = extractBearerToken(req);
    if (!token) {
      return jsonRpcResponse(
        buildJsonRpcError(
          null,
          JSON_RPC_ERROR_CODES.UNAUTHORIZED,
          'Missing or malformed Authorization: Bearer <api_key> header',
        ),
        401,
      );
    }

    const db = getD1();
    if (!db) {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.INTERNAL_ERROR, 'Database unavailable'),
        503,
      );
    }

    let ownerId: string | null = null;
    let keyId = '';
    let apiKeyPermissions: readonly string[] = [];
    try {
      const apiKeyInfo = await verifyApiKey(db, token);
      if (!apiKeyInfo) {
        return jsonRpcResponse(
          buildJsonRpcError(null, JSON_RPC_ERROR_CODES.UNAUTHORIZED, 'Invalid, expired, or revoked API key'),
          401,
        );
      }
      keyId = apiKeyInfo.keyId;
      apiKeyPermissions = apiKeyInfo.permissions ?? [];
      ownerId = await resolveApiKeyOwnerId(db, apiKeyInfo.id);
    } catch {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.INTERNAL_ERROR, 'API key verification unavailable'),
        503,
      );
    }

    if (!ownerId) {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.UNAUTHORIZED, 'API key owner could not be resolved'),
        401,
      );
    }

    // 2. Enforce 64KB max payload size before JSON parse
    const declaredLength = Number(req.headers.get('content-length') ?? '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body exceeds 64KB limit'),
        413,
      );
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body exceeds 64KB limit'),
        413,
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.PARSE_ERROR, 'Invalid JSON payload'),
        400,
      );
    }

    const envelope = JsonRpcEnvelopeSchema.safeParse(parsedJson);
    if (!envelope.success) {
      return jsonRpcResponse(
        buildJsonRpcError(null, JSON_RPC_ERROR_CODES.INVALID_REQUEST, 'Invalid JSON-RPC 2.0 request envelope'),
        400,
      );
    }

    const callerTier: SovereignGateTier = await getUserTier(ownerId);
    const hasId = envelope.data.id !== undefined;
    const id: JsonRpcId = envelope.data.id ?? null;
    const originUrl = req.nextUrl?.origin || (() => { try { return new URL(req.url).origin; } catch { return undefined; } })();
    return await dispatchMcpMethod(envelope.data.method, id, hasId, envelope.data.params, {
      ownerId,
      keyId,
      tier: callerTier,
      db,
      apiKeyPermissions,
      headers: req.headers,
      rawBody,
      originUrl,
    });
  },
  { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 600 } },
);
