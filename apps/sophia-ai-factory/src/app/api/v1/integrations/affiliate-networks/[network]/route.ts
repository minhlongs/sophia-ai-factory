/**
 * GET    /api/v1/integrations/affiliate-networks/[network]   — status for active workspace
 * DELETE /api/v1/integrations/affiliate-networks/[network]   — remove from active workspace
 * Note: /validate is handled in its own route file.
 * @module app/api/v1/integrations/affiliate-networks/[network]/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import {
  listNetworks,
  deleteCredentials,
  type AffiliateNetwork,
} from '@/land/affiliates/credentials';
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

async function safeGetUser(req: NextRequest) {
  try {
    return await getCurrentUserFromHeaders(req.headers);
  } catch (err) {
    logger.warn('[affiliate-networks] auth lookup threw', {
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function GET(req: NextRequest, { params }: Params) {
  const { network } = await params;
  return withRateLimit(
    async (r: NextRequest) => {
      const user = await safeGetUser(r);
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
        isMutation: false,
        db,
      });
      if (!workspace.ok) {
        return NextResponse.json(
          { error: workspace.error, code: workspace.code },
          { status: workspace.status },
        );
      }

      try {
        const rows = await listNetworks(db, workspace.workspaceId);
        const row = rows.find((item) => item.network === network);
        return NextResponse.json({
          network,
          connected: !!row,
          status: row?.status ?? null,
          last_validated_at: row?.last_validated_at ?? null,
        });
      } catch (err) {
        logger.error(
          '[affiliate-networks] GET [network] failed',
          err instanceof Error ? err : undefined,
        );
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
      }
    },
    { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } },
  )(req);
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { network } = await params;
  return withRateLimit(
    async (r: NextRequest) => {
      const user = await safeGetUser(r);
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
        await deleteCredentials(db, workspace.workspaceId, network as AffiliateNetwork);
        return NextResponse.json({ success: true, network });
      } catch (err) {
        logger.error('[affiliate-networks] DELETE failed', err instanceof Error ? err : undefined);
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
      }
    },
    { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 30 } },
  )(req);
}
