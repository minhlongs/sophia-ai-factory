/**
 * API Route: Outbound Webhooks Subscription Management
 *
 * GET  /api/v1/webhooks — list all endpoints for current organization
 * POST /api/v1/webhooks — create a new endpoint (secret shown ONCE)
 *
 * Layer: app/api/v1/webhooks
 *
 * @module app/api/v1/webhooks/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { assertTenantScope, CrossTenantViolationError } from '@/forest/tenant/isolation-guard';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { createWebhookEndpoint, listWebhookEndpointsByOrg } from '@/tree/webhooks/subscription-repo';
import {
  resolveRequestUser,
  parseCreatePayload,
  hasWebhookPermission,
} from './webhook-route-helpers';

export const runtime = 'edge';

async function resolveWebhookContext(req: NextRequest): Promise<
  | { ok: true; user: { id: string; role?: string }; db: D1Database; orgId: string }
  | { ok: false; response: NextResponse }
> {
  const user = await resolveRequestUser(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'UNAUTHORIZED', message: 'Not authenticated' }, { status: 401 }),
    };
  }

  const db = await getD1();
  if (!db) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'DB_UNAVAILABLE', message: 'Database connection unavailable' }, { status: 503 }),
    };
  }

  const orgId = await resolveOrgId(user.id, db);
  if (!orgId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'FORBIDDEN', message: 'No active organization found' }, { status: 403 }),
    };
  }

  return { ok: true, user, db, orgId };
}

function checkTenantScope(currentOrgId: string, targetOrgId: string): NextResponse | null {
  try {
    assertTenantScope(currentOrgId, targetOrgId);
    return null;
  } catch (err) {
    if (err instanceof CrossTenantViolationError) {
      return NextResponse.json(
        { error: 'CROSS_TENANT_VIOLATION', message: 'Cross-tenant access denied' },
        { status: 403 },
      );
    }
    logger.error('[API:Webhooks] Unexpected tenant guard error', err instanceof Error ? err : undefined);
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Tenant verification failed' }, { status: 500 });
  }
}

export const GET = withRateLimit(async function GET(req: NextRequest): Promise<NextResponse> {
  const ctx = await resolveWebhookContext(req);
  if (!ctx.ok) return ctx.response;

  const requestedOrgId = (req.nextUrl.searchParams.get('org_id') || req.nextUrl.searchParams.get('orgId') || ctx.orgId).trim();
  const scopeError = checkTenantScope(ctx.orgId, requestedOrgId);
  if (scopeError) return scopeError;

  try {
    const endpoints = await listWebhookEndpointsByOrg(ctx.db, requestedOrgId);
    const masked = endpoints.map((ep) => {
      const { secret: _secret, ...rest } = ep;
      return rest;
    });

    return NextResponse.json({ endpoints: masked });
  } catch (err) {
    logger.error('[API:Webhooks] Failed to list endpoints', { error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: 'Failed to retrieve endpoints' }, { status: 500 });
  }
}, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } });

function buildCreateWebhookErrorResponse(err: unknown, orgId: string): NextResponse {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const isUrlError = rawMessage.includes('INVALID_WEBHOOK_URL');
  logger.error('[API:Webhooks] Failed to create endpoint', err instanceof Error ? err : new Error(rawMessage), {
    orgId,
  });
  return NextResponse.json(
    {
      error: isUrlError ? 'INVALID_WEBHOOK_URL' : 'INTERNAL_ERROR',
      message: isUrlError
        ? 'Webhook URL must use HTTPS and target a public host'
        : 'Failed to create webhook endpoint',
    },
    { status: isUrlError ? 400 : 500 },
  );
}

export const POST = withRateLimit(async function POST(req: NextRequest): Promise<NextResponse> {
  const ctx = await resolveWebhookContext(req);
  if (!ctx.ok) return ctx.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON', message: 'Invalid JSON body' }, { status: 400 });
  }

  const validation = parseCreatePayload(body);
  if (!validation.ok) return validation.response as NextResponse;

  const scopeError = checkTenantScope(ctx.orgId, (validation.data.orgId || ctx.orgId).trim());
  if (scopeError) return scopeError;

  const allowed = await hasWebhookPermission(ctx.db, ctx.orgId, ctx.user);
  if (!allowed) {
    return NextResponse.json(
      { error: 'INSUFFICIENT_PERMISSIONS', message: 'User lacks permission canConfigureWebhooks' },
      { status: 403 },
    );
  }

  try {
    const endpoint = await createWebhookEndpoint(ctx.db, ctx.orgId, {
      url: validation.data.url,
      secret: validation.data.secret,
      description: validation.data.description,
      events: validation.data.events,
    });

    logger.info('[API:Webhooks] Created subscription endpoint', {
      endpointId: endpoint.id,
      orgId: ctx.orgId,
    });

    return NextResponse.json({ endpoint }, { status: 201 });
  } catch (err) {
    return buildCreateWebhookErrorResponse(err, ctx.orgId);
  }
}, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 20 } });
