/**
 * GET  /api/v1/integrations/affiliate-networks — list configured networks for active workspace
 * POST /api/v1/integrations/affiliate-networks — upsert network credentials for active workspace
 * @module app/api/v1/integrations/affiliate-networks/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import {
  listNetworks,
  saveCredentials,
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

const VALID_NETWORKS: readonly AffiliateNetwork[] = [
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
];

const nonEmpty = z.string().trim().min(1, 'Value must be a non-empty string');

const UpsertSchema = z.discriminatedUnion('network', [
  z.object({
    network: z.literal('impact_radius'),
    payload: z.object({ client_id: nonEmpty, client_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('partnerstack'),
    payload: z.object({ api_key: nonEmpty }),
  }),
  z.object({
    network: z.literal('cj'),
    payload: z.object({ api_key: nonEmpty }),
  }),
  z.object({
    network: z.literal('shareasale'),
    payload: z.object({ affiliate_id: nonEmpty, api_token: nonEmpty, api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('clickbank'),
    payload: z.object({ api_key: nonEmpty, clerk_key: nonEmpty }),
  }),
  z.object({
    network: z.literal('binance'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('bybit'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('bitget'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty, passphrase: nonEmpty }),
  }),
  z.object({
    network: z.literal('coinbase'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('rewardful'),
    payload: z.object({ api_key: nonEmpty }),
  }),
  z.object({
    network: z.literal('awin'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty.optional() }),
  }),
  z.object({
    network: z.literal('tiktok_shop'),
    payload: z.object({ api_key: nonEmpty.optional(), api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('okx'),
    payload: z.object({ api_key: nonEmpty, api_secret: nonEmpty, passphrase: nonEmpty }),
  }),
  z.object({
    network: z.literal('amazon'),
    payload: z.object({ api_key: nonEmpty.optional(), api_secret: nonEmpty }),
  }),
  z.object({
    network: z.literal('accesstrade'),
    payload: z.object({ api_key: nonEmpty.optional(), api_secret: nonEmpty }),
  }),
]);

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

export const GET = withRateLimit(
  async function GET(req: NextRequest) {
    const user = await safeGetUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = getD1();
    if (!db) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

    const workspace = await resolveRequestWorkspace({
      userId: user.id,
      headers: req.headers,
      cookies: req.cookies,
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
      const configured = new Set(rows.map((r) => r.network));
      const all = VALID_NETWORKS.map((n) => {
        const row = rows.find((r) => r.network === n);
        return {
          network: n,
          connected: configured.has(n),
          status: row?.status ?? null,
          last_validated_at: row?.last_validated_at ?? null,
        };
      });
      return NextResponse.json({ networks: all });
    } catch (err) {
      logger.error('[affiliate-networks] GET failed', err instanceof Error ? err : undefined);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  },
  { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } },
);

export const POST = withRateLimit(
  async function POST(req: NextRequest) {
    const user = await safeGetUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => null);
    const parsed = UpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const db = getD1();
    if (!db) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

    const workspace = await resolveRequestWorkspace({
      userId: user.id,
      headers: req.headers,
      cookies: req.cookies,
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
      const data = parsed.data;
      switch (data.network) {
        case 'impact_radius':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'partnerstack':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'cj':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'shareasale':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'clickbank':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'binance':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'bybit':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'bitget':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'coinbase':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'rewardful':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'awin':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'tiktok_shop':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'okx':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'amazon':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
        case 'accesstrade':
          await saveCredentials(db, workspace.workspaceId, data.network, data.payload);
          break;
      }

      return NextResponse.json({ success: true, network: data.network }, { status: 201 });
    } catch (err) {
      logger.error('[affiliate-networks] POST failed', err instanceof Error ? err : undefined);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  },
  { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 20 } },
);
