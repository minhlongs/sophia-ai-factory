/**
 * MASTER-Gated Zero-IP ZAi Workstation CLI Bundle Endpoint
 *
 * `GET /api/zai/cli.mjs`
 * Authenticates via `Authorization: Bearer <SOPHIA_API_KEY>` (primary) or
 * browser session cookie (fallback), verifies active `MASTER` subscription tier,
 * and returns a zero-dependency Node ESM CLI (`application/javascript; charset=utf-8`).
 *
 * @module app/api/zai/cli.mjs/route
 */

import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey } from '@/forest/api-keys/d1-store';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getD1, type D1Database } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { ZAI_HARNESS_PROTOCOL_VERSION } from '@/tree/mcp-video-agent/zai-skills-manifest';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function normalizeEtagValue(rawTag: string): string {
  let tag = rawTag.trim();
  if (tag.startsWith('W/') || tag.startsWith('w/')) {
    tag = tag.slice(2).trim();
  }
  if (tag.startsWith('"') && tag.endsWith('"') && tag.length >= 2) {
    tag = tag.slice(1, -1);
  }
  return tag;
}

function matchesIfNoneMatch(headerValue: string | null, sha256: string): boolean {
  if (!headerValue) return false;
  for (const candidate of headerValue.split(',')) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    if (trimmed === '*') return true;
    if (normalizeEtagValue(trimmed) === sha256) return true;
  }
  return false;
}

type AuthGateResult =
  | { readonly ok: true; readonly userId: string }
  | { readonly ok: false; readonly response: NextResponse };

function extractBearerToken(header: string): string | null {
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

async function authenticateMasterCaller(request: NextRequest): Promise<AuthGateResult> {
  const authHeader = request.headers.get('authorization');
  const db = await getD1();

  let userId: string | null = null;

  if (authHeader) {
    const token = extractBearerToken(authHeader);
    if (!token || !db) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'INVALID_API_KEY' }, { status: 401, headers: NO_STORE_HEADERS }),
      };
    }
    const keyInfo = await verifyApiKey(db, token);
    if (!keyInfo) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'INVALID_API_KEY' }, { status: 401, headers: NO_STORE_HEADERS }),
      };
    }
    const ownerId = await resolveApiKeyOwnerId(db, keyInfo.id);
    if (!ownerId) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'INVALID_API_KEY' }, { status: 401, headers: NO_STORE_HEADERS }),
      };
    }
    userId = ownerId;
  } else {
    try {
      const sessionUser = await getCurrentUserFromHeaders(request.headers);
      if (sessionUser) {
        userId = sessionUser.id;
      }
    } catch {
      userId = null;
    }
  }

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'UNAUTHORIZED',
          message: 'Provide Authorization: Bearer <YOUR_SOPHIA_API_KEY>.',
        },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }

  const tier = await getUserTier(userId);
  if (tier !== 'MASTER') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'MASTER_TIER_REQUIRED',
          tier,
          message: 'ZAi Workstation CLI requires an active MASTER subscription.',
        },
        { status: 403, headers: NO_STORE_HEADERS },
      ),
    };
  }

  return { ok: true, userId };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await authenticateMasterCaller(request);
  if (!auth.ok) {
    return auth.response;
  }

  const originUrl = request.nextUrl?.origin || new URL(request.url).origin;
  const cliScript = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: `${originUrl}/api/mcp`,
  });
  const cliSha256 = createHash('sha256').update(cliScript, 'utf8').digest('hex');
  const etag = `"${cliSha256}"`;
  const responseHeaders = {
    'Content-Type': 'application/javascript; charset=utf-8',
    ETag: etag,
    'X-Zai-Cli-Sha256': cliSha256,
    'X-Zai-Protocol-Version': ZAI_HARNESS_PROTOCOL_VERSION,
    Vary: 'Authorization, Cookie',
    'Cache-Control': 'private, no-cache',
    'X-Content-Type-Options': 'nosniff',
  };

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), cliSha256)) {
    return new NextResponse(null, {
      status: 304,
      headers: responseHeaders,
    });
  }

  return new NextResponse(cliScript, {
    status: 200,
    headers: responseHeaders,
  });
}
