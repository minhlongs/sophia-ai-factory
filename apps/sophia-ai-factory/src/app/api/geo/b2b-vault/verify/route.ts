/**
 * GET /api/geo/b2b-vault/verify
 *
 * Double-Opt-In confirmation endpoint. Hashes the incoming `token` with SHA-256,
 * matches `verify_token_hash` in `b2b_stack_leads`, flips `consent_verified = 1`,
 * clears the single-use hash, and redirects cleanly to `/[locale]/s/[scenarioId]?verified=1`.
 *
 * @module app/api/geo/b2b-vault/verify/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { checkRateLimit, getClientIdentifier } from '@/seed/security/rate-limiting-middleware';
import { resolveCanonicalVaultOrigin, sha256Hex } from '@/tree/affiliate/b2b-vault';
import { verifyB2bLeadByTokenHash } from '@/forest/b2b-vault';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const rl = await checkRateLimit(getClientIdentifier(request), {
    identifier: 'geo_b2b_vault_verify',
    maxRequests: 30,
    windowSeconds: 60,
  });
  if (!rl.success) {
    return NextResponse.json({ ok: false, error: 'Too many requests.' }, { status: 429 });
  }

  const url = new URL(request.url);
  const rawToken = url.searchParams.get('token')?.trim() ?? '';
  const locale = url.searchParams.get('locale') === 'vi' ? 'vi' : 'en';

  if (rawToken.length < 16 || rawToken.length > 128) {
    return NextResponse.json(
      { ok: false, error: 'Missing or invalid verification token.' },
      { status: 400 },
    );
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'Database unavailable.' }, { status: 503 });
  }

  const tokenHash = await sha256Hex(rawToken);
  const verifiedLead = await verifyB2bLeadByTokenHash(db, tokenHash);
  if (!verifiedLead) {
    return NextResponse.json(
      { ok: false, error: 'Verification token is invalid or has already been used.' },
      { status: 400 },
    );
  }

  const canonicalOrigin = resolveCanonicalVaultOrigin(request.headers.get('host'));
  const targetPath = verifiedLead.latestScenarioId
    ? `/${locale}/s/${encodeURIComponent(verifiedLead.latestScenarioId)}?verified=1`
    : `/${locale}/best/ai-video-tools?verified=1`;

  return NextResponse.redirect(new URL(targetPath, canonicalOrigin), { status: 302 });
}
