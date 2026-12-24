/**
 * GET    /api/v1/integrations/channels — list OAuth channel accounts & status for active workspace
 * DELETE /api/v1/integrations/channels?channelId=<id> — safely disconnect a single channel account
 * @module app/api/v1/integrations/channels/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { CHANNEL_STATUS_PROVIDERS } from '@/seed/config/channels/supported-providers';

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

interface ChannelAccountRow {
  id: string;
  provider: string;
  external_account_id: string | null;
  display_name: string | null;
  status: string;
  expires_at: number | null;
}

interface TelegramRow {
  first_name: string | null;
}

export interface ChannelAccountSummary {
  channelId: string;
  provider: string;
  externalAccountId: string | null;
  displayName: string | null;
  status: string;
  expiresAt: number | null;
}

async function safeGetUser(req: NextRequest) {
  try {
    return await getCurrentUserFromHeaders(req.headers);
  } catch (err) {
    logger.warn('[channels] auth lookup threw — treating as unauth', {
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
      const { results } = await db
        .prepare(
          `SELECT id, provider, external_account_id, display_name, status, expires_at
           FROM publishing_channels
           WHERE tenant_id = ?1 AND status != 'disconnected'
           ORDER BY provider ASC, status = 'active' DESC, updated_at DESC`,
        )
        .bind(workspace.workspaceId)
        .all<ChannelAccountRow>();

      const rows = results ?? [];
      const accounts: ChannelAccountSummary[] = rows.map((row) => ({
        channelId: row.id,
        provider: row.provider,
        externalAccountId: row.external_account_id ?? null,
        displayName: row.display_name ?? null,
        status: row.status,
        expiresAt: row.expires_at ?? null,
      }));

      const connectedMap = new Map<string, ChannelAccountRow>();
      for (const row of rows) {
        if (!connectedMap.has(row.provider) || row.status === 'active') {
          connectedMap.set(row.provider, row);
        }
      }

      const telegram = await db
        .prepare('SELECT first_name FROM telegram_paired_chats WHERE paired_by = ?1 LIMIT 1')
        .bind(user.id)
        .first<TelegramRow>();

      const channels = CHANNEL_STATUS_PROVIDERS.map((p) => {
        if (p === 'telegram') {
          return {
            provider: p,
            connected: Boolean(telegram),
            display_name: telegram?.first_name ?? null,
            status: telegram ? 'active' : null,
          };
        }

        const row = connectedMap.get(p);
        return {
          provider: p,
          connected: row?.status === 'active',
          display_name: row?.display_name ?? null,
          status: row?.status ?? null,
        };
      });

      return NextResponse.json({ accounts, channels });
    } catch (err) {
      logger.error('[channels] GET failed', err instanceof Error ? err : undefined);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  },
  { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } },
);

export const DELETE = withRateLimit(
  async function DELETE(req: NextRequest) {
    const user = await safeGetUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const channelId = req.nextUrl.searchParams.get('channelId')?.trim() ?? '';
    if (!channelId) {
      return NextResponse.json(
        { error: 'Missing required channelId query parameter', code: 'CHANNEL_ID_REQUIRED' },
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
      const nowSec = Math.floor(Date.now() / 1000);
      const result = await db
        .prepare(
          `UPDATE publishing_channels
           SET status = 'disconnected',
               access_token = '',
               refresh_token = NULL,
               refreshing_at = NULL,
               updated_at = ?1
           WHERE id = ?2 AND tenant_id = ?3`,
        )
        .bind(nowSec, channelId, workspace.workspaceId)
        .run();

      const changes = result.meta?.changes ?? 0;
      if (changes === 0) {
        return NextResponse.json(
          { error: 'Channel not found in active workspace', code: 'CHANNEL_NOT_FOUND' },
          { status: 404 },
        );
      }

      return NextResponse.json({ success: true, channelId });
    } catch (err) {
      logger.error('[channels] DELETE failed', err instanceof Error ? err : undefined);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  },
  { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 30 } },
);
