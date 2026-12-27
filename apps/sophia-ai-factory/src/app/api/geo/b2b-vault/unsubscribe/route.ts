/**
 * GET & POST /api/geo/b2b-vault/unsubscribe
 *
 * RFC 8058 (`List-Unsubscribe-Post: List-Unsubscribe=One-Click`) compatible 1-click
 * unsubscribe endpoint. Verifies the HMAC-SHA256 signature for `(leadId, tenantScopeId)`
 * and sets `unsubscribed_at` fail-closed so zero further lifecycle emails are ever sent.
 *
 * @module app/api/geo/b2b-vault/unsubscribe/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { checkRateLimit, getClientIdentifier } from '@/seed/security/rate-limiting-middleware';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  verifyUnsubscribeToken,
} from '@/tree/affiliate/b2b-vault';
import { unsubscribeB2bLead } from '@/forest/b2b-vault';

async function handleUnsubscribe(request: NextRequest): Promise<NextResponse> {
  const rl = await checkRateLimit(getClientIdentifier(request), {
    identifier: 'geo_b2b_vault_unsubscribe',
    maxRequests: 30,
    windowSeconds: 60,
  });
  if (!rl.success) {
    return NextResponse.json({ ok: false, error: 'Too many requests.' }, { status: 429 });
  }

  const url = new URL(request.url);
  const leadId = url.searchParams.get('lid')?.trim() ?? '';
  const tenantScopeId =
    url.searchParams.get('tenant')?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const sig = url.searchParams.get('sig')?.trim() ?? '';

  if (!leadId || !sig) {
    return NextResponse.json(
      { ok: false, error: 'Missing unsubscribe parameters.' },
      { status: 400 },
    );
  }

  const valid = await verifyUnsubscribeToken(leadId, tenantScopeId, sig);
  if (!valid) {
    return NextResponse.json(
      { ok: false, error: 'Invalid unsubscribe signature.' },
      { status: 403 },
    );
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'Database unavailable.' }, { status: 503 });
  }

  await unsubscribeB2bLead(db, leadId, tenantScopeId);

  return NextResponse.json(
    {
      ok: true,
      unsubscribed: true,
      leadId,
      message: 'You have been unsubscribed immediately. No further lifecycle emails will be sent.',
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleUnsubscribe(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleUnsubscribe(request);
}
