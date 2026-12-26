/**
 * MASTER-Gated Self-Service ZAi Workstation Installer Script Endpoint
 *
 * `GET /api/zai/install`
 * Authenticates via `Authorization: Bearer <SOPHIA_API_KEY>` (primary) or
 * browser session cookie (fallback), verifies active `MASTER` subscription tier,
 * and returns a POSIX/bash installer script (`text/x-shellscript; charset=utf-8`).
 *
 * @module app/api/zai/install/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey } from '@/forest/api-keys/d1-store';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getD1, type D1Database } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import {
  buildMasterZaiInstallShellScript,
  deriveOperatorHandleFromEmail,
} from '@/tree/mcp-video-agent/zai-master-installer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

interface ResolvedMasterCaller {
  readonly userId: string;
  readonly email: string | null;
  readonly bearerKeyHint: string | null;
}

type CallerAuthResult =
  | { readonly ok: true; readonly caller: ResolvedMasterCaller }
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

async function lookupUserEmail(db: D1Database | null, userId: string, fallback: string | null): Promise<string | null> {
  if (!db) return fallback;
  try {
    const row = await db
      .prepare('SELECT email FROM "user" WHERE id = ?1 LIMIT 1')
      .bind(userId)
      .first<{ email: string | null }>();
    return row?.email ?? fallback;
  } catch {
    return fallback;
  }
}

async function authenticateMasterCaller(request: NextRequest): Promise<CallerAuthResult> {
  const authHeader = request.headers.get('authorization');
  const db = await getD1();

  let userId: string | null = null;
  let sessionEmail: string | null = null;
  let bearerKeyHint: string | null = null;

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
    bearerKeyHint = token;
  } else {
    try {
      const sessionUser = await getCurrentUserFromHeaders(request.headers);
      if (sessionUser) {
        userId = sessionUser.id;
        sessionEmail = sessionUser.email ?? null;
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

  const email = await lookupUserEmail(db, userId, sessionEmail);
  return { ok: true, caller: { userId, email, bearerKeyHint } };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await authenticateMasterCaller(request);
  if (!auth.ok) {
    return auth.response;
  }

  const originUrl = request.nextUrl?.origin || new URL(request.url).origin;
  const operatorHandle = deriveOperatorHandleFromEmail(auth.caller.email);
  const script = buildMasterZaiInstallShellScript({
    originUrl,
    operatorHandle,
    bearerKeyHint: auth.caller.bearerKeyHint,
  });

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'text/x-shellscript; charset=utf-8',
      ...NO_STORE_HEADERS,
    },
  });
}
