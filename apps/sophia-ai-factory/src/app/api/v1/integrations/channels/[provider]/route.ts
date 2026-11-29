/**
 * DELETE /api/v1/integrations/channels/[provider] — revoke/disconnect channel safely
 * - If [provider] is a known provider and >1 non-disconnected accounts exist in workspace, fails closed with 409.
 * - If [provider] is not a known provider, treats it as channelId scoped to active workspace.
 * @module app/api/v1/integrations/channels/[provider]/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { OAUTH_CHANNEL_PROVIDERS } from '@/seed/config/channels/supported-providers';

export const dynamic = 'force-dynamic';

const ALLOWED_PROVIDERS = new Set<string>([...OAUTH_CHANNEL_PROVIDERS]);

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

interface CountRow {
  cnt: number;
}

type Params = { params: Promise<{ provider: string }> };

export async function DELETE(req: NextRequest, { params }: Params) {
  const { provider: rawParam } = await params;
  const param = rawParam.trim();

  return withRateLimit(
    async (r: NextRequest) => {
      let user: Awaited<ReturnType<typeof getCurrentUserFromHeaders>> | null = null;
      try {
        user = await getCurrentUserFromHeaders(r.headers);
      } catch (err) {
        logger.warn('[channels] auth lookup threw', {
          err: err instanceof Error ? err.message : String(err),
        });
      }
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      if (!param) return NextResponse.json({ error: 'Invalid channel identifier' }, { status: 400 });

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

      const nowSec = Math.floor(Date.now() / 1000);

      try {
        if (ALLOWED_PROVIDERS.has(param)) {
          const countRow = await db
            .prepare(
              `SELECT COUNT(*) AS cnt
               FROM publishing_channels
               WHERE tenant_id = ?1 AND provider = ?2 AND status != 'disconnected'`,
            )
            .bind(workspace.workspaceId, param)
            .first<CountRow>();

          const activeCount = Number(countRow?.cnt ?? 0);
          if (activeCount > 1) {
            return NextResponse.json(
              {
                error:
                  'Multiple accounts connected for this provider. Specify channelId via DELETE /api/v1/integrations/channels?channelId=<id>.',
                code: 'MULTIPLE_ACCOUNTS_USE_CHANNEL_ID',
              },
              { status: 409 },
            );
          }

          if (activeCount === 0) {
            return NextResponse.json(
              { error: 'No active channel found for provider', code: 'CHANNEL_NOT_FOUND' },
              { status: 404 },
            );
          }

          await db
            .prepare(
              `UPDATE publishing_channels
               SET status = 'disconnected',
                   access_token = '',
                   refresh_token = NULL,
                   refreshing_at = NULL,
                   updated_at = ?1
               WHERE tenant_id = ?2 AND provider = ?3 AND status != 'disconnected'`,
            )
            .bind(nowSec, workspace.workspaceId, param)
            .run();

          return NextResponse.json({ success: true });
        }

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
          .bind(nowSec, param, workspace.workspaceId)
          .run();

        if ((result.meta?.changes ?? 0) === 0) {
          return NextResponse.json(
            { error: 'Channel not found in active workspace', code: 'CHANNEL_NOT_FOUND' },
            { status: 404 },
          );
        }

        return NextResponse.json({ success: true, channelId: param });
      } catch (err) {
        logger.error('[channels] DELETE failed', err instanceof Error ? err : undefined);
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
      }
    },
    { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 30 } },
  )(req);
}
