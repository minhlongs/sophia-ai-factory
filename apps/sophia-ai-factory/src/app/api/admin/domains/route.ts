/**
 * Founder-only Brand Domain Registry API
 * GET  /api/admin/domains — List technical identity, static hosts, brand domains, and audit events
 * POST /api/admin/domains — Register a new brand domain in PENDING state (no auto-activation)
 *
 * @module app/api/admin/domains/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAdminWithRecentAuth } from '@/seed/auth/admin';
import { getD1 } from '@/seed/db/client';
import {
  getStaticAllowedHosts,
  getTechnicalRuntimeIdentity,
} from '@/seed/domain';
import {
  listBrandDomainAuditEvents,
  listBrandDomains,
  registerBrandDomain,
} from '@/tree/brand-domains';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';

export const dynamic = 'force-dynamic';

interface RegisterRequestBody {
  hostname?: unknown;
  workerName?: unknown;
  cloudflareZoneId?: unknown;
  tenantId?: unknown;
  authPolicy?: unknown;
  isCanonical?: unknown;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdmin(request);
  if (auth instanceof NextResponse) return auth;

  const technicalIdentity = getTechnicalRuntimeIdentity();
  const staticAllowedHosts = Array.from(getStaticAllowedHosts());

  try {
    const db = await getD1();
    if (!db) {
      return NextResponse.json(
        { error: 'D1 database binding not available' },
        { status: 503 },
      );
    }

    const [domains, auditEvents] = await Promise.all([
      listBrandDomains(db),
      listBrandDomainAuditEvents(db, 50),
    ]);

    return NextResponse.json(
      {
        technicalIdentity,
        staticAllowedHosts,
        domains,
        auditEvents,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    logger.error('[admin/domains] GET failed', toError(error));
    return NextResponse.json(
      {
        error: 'Failed to load brand domain registry',
        technicalIdentity,
        staticAllowedHosts,
      },
      { status: 500 },
    );
  }
}

const ALLOWED_AUTH_POLICIES = new Set(['standard', 'strict', 'invite-only']);
const VALIDATION_ERROR_MARKERS = [
  'Invalid',
  'already registered',
  'cannot be registered',
  'technical runtime',
];

function trimNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

interface ValidatedRegisterInput {
  hostname: string;
  workerName: string;
  cloudflareZoneId: string | null;
  tenantId: string | null;
  authPolicy: string;
  isCanonical: boolean;
}

function validateRegisterBody(body: RegisterRequestBody): ValidatedRegisterInput | NextResponse {
  if (typeof body.hostname !== 'string' || !body.hostname.trim()) {
    return NextResponse.json({ error: 'hostname is required' }, { status: 400 });
  }

  const technicalIdentity = getTechnicalRuntimeIdentity();
  const workerName = trimNonEmptyString(body.workerName) ?? technicalIdentity.workerName;
  if (!/^[a-z0-9-]{1,63}$/.test(workerName)) {
    return NextResponse.json({ error: 'Invalid workerName format' }, { status: 400 });
  }

  const cloudflareZoneId = trimNonEmptyString(body.cloudflareZoneId);
  if (cloudflareZoneId && !/^[a-f0-9]{32}$/i.test(cloudflareZoneId)) {
    return NextResponse.json(
      { error: 'Invalid cloudflareZoneId (expected 32-char hex ID)' },
      { status: 400 },
    );
  }

  const tenantId = trimNonEmptyString(body.tenantId);
  if (tenantId && tenantId.length > 128) {
    return NextResponse.json({ error: 'Invalid tenantId (max 128 chars)' }, { status: 400 });
  }

  const authPolicy = trimNonEmptyString(body.authPolicy) ?? 'standard';
  if (!ALLOWED_AUTH_POLICIES.has(authPolicy)) {
    return NextResponse.json(
      { error: 'Invalid authPolicy (allowed: standard, strict, invite-only)' },
      { status: 400 },
    );
  }

  return {
    hostname: body.hostname,
    workerName,
    cloudflareZoneId,
    tenantId,
    authPolicy,
    isCanonical: body.isCanonical === true,
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof NextResponse) return auth;

  let body: RegisterRequestBody;
  try {
    body = (await request.json()) as RegisterRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const validated = validateRegisterBody(body);
  if (validated instanceof NextResponse) return validated;

  try {
    const db = await getD1();
    if (!db) {
      return NextResponse.json(
        { error: 'D1 database binding not available' },
        { status: 503 },
      );
    }

    const created = await registerBrandDomain(db, validated, {
      actorId: auth.user.id,
      actorEmail: auth.user.email ?? null,
    });

    return NextResponse.json(
      { domain: created },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const err = toError(error);
    if (VALIDATION_ERROR_MARKERS.some((marker) => err.message.includes(marker))) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logger.error('[admin/domains] POST failed', err);
    return NextResponse.json(
      { error: 'Failed to register brand domain' },
      { status: 500 },
    );
  }
}
