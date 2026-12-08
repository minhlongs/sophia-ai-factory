/**
 * POST /api/v1/webhooks/[id]/test — fire a test event to the endpoint
 * @module app/api/v1/webhooks/[id]/test/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import {
  WebhookIdSchema,
  hasWebhookPermission,
  isSafeWebhookHttpsUrl,
} from '../../webhook-route-helpers';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{ id: string }>;
}

function getD1(): D1Database | null {
  try {
    const env = (globalThis as unknown as Record<string, Record<string, unknown>>).__env;
    if (env?.DB) return env.DB as D1Database;
    const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[Symbol.for('__cloudflare-context__')];
    if (ctx?.env?.DB) return ctx.env.DB as D1Database;
    return null;
  } catch { return null; }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  return withRateLimit(async (r: NextRequest) => {
    const user = await getCurrentUserFromHeaders(r.headers);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsedId = WebhookIdSchema.safeParse(id);
    if (!parsedId.success) return NextResponse.json({ error: 'Invalid webhook id' }, { status: 400 });
    const endpointId = parsedId.data;

    const db = await getD1();
    if (!db) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

    try {
      const orgId = (await resolveOrgId(user.id, db)) ?? user.id;
      const allowed = await hasWebhookPermission(db, orgId, user);
      if (!allowed) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }

      const { getById, recordAttempt, getActiveEndpointsForEvent } = await import('@/land/webhooks/registry');
      const { sendWebhook } = await import('@/land/webhooks/sender');

      const endpoint = await getById(db, endpointId, user.id);
      if (!endpoint) return NextResponse.json({ error: 'Not found' }, { status: 404 });

      if (!isSafeWebhookHttpsUrl(endpoint.url)) {
        return NextResponse.json(
          { error: 'INVALID_WEBHOOK_URL', message: 'Webhook URL must use HTTPS and target a public host' },
          { status: 400 },
        );
      }

      const endpointsWithSecret = await getActiveEndpointsForEvent(db, user.id, 'webhook.test');
      const epWithSecret = endpointsWithSecret.find((e) => e.id === endpointId);

      let secret = epWithSecret?.secret;
      if (!secret) {
        const row = await db
          .prepare(`SELECT secret FROM webhook_endpoints WHERE id = ?1 AND tenant_id = ?2`)
          .bind(endpointId, user.id)
          .first<{ secret: string }>();
        if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        secret = row.secret;
      }

      const payload = {
        id: crypto.randomUUID(),
        event: 'webhook.test' as const,
        tenantId: user.id,
        timestamp: new Date().toISOString(),
        data: { message: 'Hello from Sophia', timestamp: new Date().toISOString() },
      };

      const result = await sendWebhook({ url: endpoint.url, secret }, 'webhook.test', payload);
      await recordAttempt(db, {
        id: crypto.randomUUID(),
        endpointId,
        tenantId: user.id,
        event: 'webhook.test',
        payload: JSON.stringify(payload),
        attemptNum: 1,
        status: result.success ? 'success' : 'failed',
        httpStatus: result.httpStatus,
        responseBody: result.responseBody,
        errorMessage: result.error,
        completedAt: new Date().toISOString(),
      });

      return NextResponse.json({
        result: {
          success: result.success,
          httpStatus: result.httpStatus,
          error: result.error ? result.error.slice(0, 200) : undefined,
        },
      });
    } catch (err) {
      logger.error('[Webhooks] Test failed', err instanceof Error ? err : undefined);
      return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
  }, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 5 } })(req);
}
