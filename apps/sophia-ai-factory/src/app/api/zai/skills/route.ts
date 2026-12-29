/**
 * Authenticated MASTER/ENTERPRISE ZAi Skills Manifest Endpoint
 *
 * `GET /api/zai/skills`
 * Authenticates via `Authorization: Bearer <SOPHIA_API_KEY>` (primary) or
 * active Better Auth session cookie (fallback), enforces `MASTER` or
 * `ENTERPRISE` subscription tier, and returns a SHA-256 digest-pinned ZAi
 * skills manifest with `ETag` / `If-None-Match` `304 Not Modified` support.
 *
 * @module app/api/zai/skills/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyApiKey } from '@/forest/api-keys/d1-store';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getD1, type D1Database } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import {
  buildZaiSovereignSkillsManifest,
  ZAI_HARNESS_PROTOCOL_VERSION,
} from '@/tree/mcp-video-agent/zai-skills-manifest';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const ALLOWED_SKILLS_TIERS: ReadonlySet<string> = new Set(['MASTER', 'ENTERPRISE']);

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

function matchesIfNoneMatch(headerValue: string | null, manifestSha256: string): boolean {
  if (!headerValue) return false;
  const candidates = headerValue.split(',');
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    if (trimmed === '*') return true;
    if (normalizeEtagValue(trimmed) === manifestSha256) {
      return true;
    }
  }
  return false;
}

async function authenticateSkillsCaller(request: NextRequest): Promise<AuthGateResult> {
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
          message: 'Provide Authorization: Bearer <YOUR_SOPHIA_API_KEY> or an active session.',
        },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }

  const tier = await getUserTier(userId);
  if (!ALLOWED_SKILLS_TIERS.has(tier)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'TIER_UPGRADE_REQUIRED',
          tier,
          message: 'ZAi skills manifest sync requires an active MASTER or ENTERPRISE subscription.',
        },
        { status: 403, headers: NO_STORE_HEADERS },
      ),
    };
  }

  return { ok: true, userId };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await authenticateSkillsCaller(request);
  if (!auth.ok) {
    return auth.response;
  }

  const manifest = buildZaiSovereignSkillsManifest();
  const etag = `"${manifest.manifestSha256}"`;
  const responseHeaders = {
    ETag: etag,
    'Cache-Control': 'private, no-cache',
    Vary: 'Authorization, Cookie',
    'X-Zai-Skills-Sha256': manifest.manifestSha256,
    'X-Zai-Protocol-Version': ZAI_HARNESS_PROTOCOL_VERSION,
    'X-Content-Type-Options': 'nosniff',
  };

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), manifest.manifestSha256)) {
    return new NextResponse(null, {
      status: 304,
      headers: responseHeaders,
    });
  }

  return NextResponse.json(manifest, {
    status: 200,
    headers: responseHeaders,
  });
}
