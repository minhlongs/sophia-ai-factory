/**
 * POST /api/v1/integrations/affiliate-networks/[network]/validate
 * Tests stored credentials for the active workspace against the live network API.
 * @module app/api/v1/integrations/affiliate-networks/[network]/validate/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { validateCredentials, type AffiliateNetwork } from '@/land/affiliates/credentials';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';

export const dynamic = 'force-dynamic';

function getD1(): D1Database | null {
  try {
    const env = (globalThis as unknown as Record<string, Record<string, unknown>>).__env;
    if (env?.DB) return env.DB as D1Database;
    const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (ctx?.env?.DB) return ctx.env.DB as D1Database;
    return null;
  } catch {
    return null;
  }
}

const VALID_NETWORKS = new Set<string>([
  'impact_radius',
  'partnerstack',
  'cj',
  'shareasale',
  'clickbank',
  'binance',
  'bybit',
  'bitget',
  'coinbase',
  'rewardful',
  'awin',
  'tiktok_shop',
  'okx',
  'amazon',
  'accesstrade',
]);

type Params = { params: Promise<{ network: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  const { network } = await params;
  return withRateLimit(
    async (r: NextRequest) => {
      let user: Awaited<ReturnType<typeof getCurrentUserFromHeaders>> | null = null;
      try {
        user = await getCurrentUserFromHeaders(r.headers);
      } catch (err) {
        logger.warn('[affiliate-networks] auth lookup threw', {
          err: err instanceof Error ? err.message : String(err),
        });
      }
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      if (!VALID_NETWORKS.has(network)) {
        return NextResponse.json({ error: 'Unknown network' }, { status: 404 });
      }

      const db = getD1();
      if (!db) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

      const workspace = await resolveRequestWorkspace({
        userId: user.id,
        headers: r.headers,
        cookies: r.cookies,
        isMutation: true,
        db,
      });
      if (!workspace.ok) {
        return NextResponse.json(
          { error: workspace.error, code: workspace.code },
          { status: workspace.status },
        );
      }

      if (!workspace.isSolo && !hasMinimumRole(workspace.role, 'ADMIN')) {
        return NextResponse.json(
          { error: 'Forbidden: ADMIN or OWNER role required', code: 'INSUFFICIENT_WORKSPACE_ROLE' },
          { status: 403 },
        );
      }

      try {
        const result = await validateCredentials(
          db,
          workspace.workspaceId,
          network as AffiliateNetwork,
        );
        return NextResponse.json(result, { status: result.valid ? 200 : 422 });
      } catch (err) {
        logger.error('[affiliate-networks] validate failed', err instanceof Error ? err : undefined);
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
      }
    },
    { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 10 } },
  )(req);
}
