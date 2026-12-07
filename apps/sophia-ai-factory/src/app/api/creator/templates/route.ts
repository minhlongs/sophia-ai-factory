/**
 * API Route: /api/creator/templates
 *
 * GET: List templates for authenticated creator
 * POST: Submit new video template for review
 *
 * @module app/api/creator/templates/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import {
  isValidTenantId,
  hasForbiddenTenantOverrideKey,
  hasForbiddenTenantQueryParam,
} from '@/seed/auth/tenant-validation';
import { createServerClient, getD1 } from '@/seed/db/client';
import {
  listCreatorTemplates,
  createCreatorTemplate,
} from '@/land/creator/creator-studio-service';
import {
  CREATOR_MARKETPLACE_V2_ENABLED,
  MARKETPLACE_TEMPORARILY_UNAVAILABLE,
  marketplaceTemporarilyUnavailableError,
} from '@/land/sop-marketplace/availability';
import type { TemplateStatus } from '@/seed/types/creator-marketplace';
import { logger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const url = new URL(request.url, 'http://localhost');
  if (hasForbiddenTenantQueryParam(url)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  if (!CREATOR_MARKETPLACE_V2_ENABLED) {
    const unavailable = marketplaceTemporarilyUnavailableError();
    return NextResponse.json(
      { error: unavailable.message, code: MARKETPLACE_TEMPORARILY_UNAVAILABLE },
      { status: 503 },
    );
  }

  const orgId = await resolveOrgId(user.id, createServerClient());
  if (!isValidTenantId(orgId)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const verifiedTenantId = orgId.trim();

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'DATABASE_UNAVAILABLE' }, { status: 503 });
  }

  const { searchParams } = url;
  const statusParam = searchParams.get('status') as TemplateStatus | null;
  const limitParam = parseInt(searchParams.get('limit') ?? '20', 10);
  const offsetParam = parseInt(searchParams.get('offset') ?? '0', 10);

  try {
    const res = await listCreatorTemplates(db, user.id, {
      tenantId: verifiedTenantId,
      status: statusParam ?? undefined,
      limit: limitParam,
      offset: offsetParam,
    });

    return NextResponse.json({ templates: res.items, total: res.total });
  } catch (err) {
    logger.error('Failed to list creator templates via API', { userId: user.id, error: String(err) });
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const url = new URL(request.url, 'http://localhost');
  if (hasForbiddenTenantQueryParam(url)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  if (!CREATOR_MARKETPLACE_V2_ENABLED) {
    const unavailable = marketplaceTemporarilyUnavailableError();
    return NextResponse.json(
      { error: unavailable.message, code: MARKETPLACE_TEMPORARILY_UNAVAILABLE },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'INVALID_REQUEST_BODY' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  if (hasForbiddenTenantOverrideKey(body)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const orgId = await resolveOrgId(user.id, createServerClient());
  if (!isValidTenantId(orgId)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const verifiedTenantId = orgId.trim();

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'DATABASE_UNAVAILABLE' }, { status: 503 });
  }

  try {
    const res = await createCreatorTemplate(db, user.id, verifiedTenantId, body as never);

    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    return NextResponse.json({ template: res.template }, { status: 201 });
  } catch (err) {
    logger.error('Failed to create creator template via API', { userId: user.id, error: String(err) });
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
