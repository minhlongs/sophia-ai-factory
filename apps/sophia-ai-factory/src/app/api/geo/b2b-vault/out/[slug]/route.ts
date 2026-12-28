/**
 * GET /api/geo/b2b-vault/out/[slug]
 *
 * Paid-vs-Owned ToS Outbound Gateway (pure policy + HMAC verification + HTTP 302).
 * Zero D1 writes (strictly compliant with scripts/ci-check-get-side-effects.sh).
 *
 * @module app/api/geo/b2b-vault/out/[slug]/route
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  resolveB2bVaultOutboundRoute,
  resolveCanonicalVaultOrigin,
} from '@/tree/affiliate/b2b-vault';
import {
  resolveCreatorOutboundCta,
  sanitizeTrackCode,
} from '@/tree/affiliate/geo-landing';
import { getCuratedSaasProgramBySlug } from '@/tree/affiliate/offers/curated-saas-directory';

export const dynamic = 'force-dynamic';

function resolveCandidateAffiliateUrl(
  slug: string,
  request: NextRequest,
): string | undefined {
  const program = getCuratedSaasProgramBySlug(slug);
  const track = sanitizeTrackCode(request.nextUrl.searchParams.get('track'));
  if (!track || !program) {
    return program?.officialUrl;
  }

  const highIntentDirect = request.nextUrl.searchParams.get('intent') === 'direct';
  const cta = resolveCreatorOutboundCta({
    brandName: program.name,
    officialUrl: program.officialUrl,
    locale: 'en',
    directHighIntentAllowed: program.directHighIntentAllowed,
    trackCode: track,
    highIntentDirect,
    creatorAffiliateCodeBound: true,
  });

  if (cta.href.startsWith('/')) {
    const origin = resolveCanonicalVaultOrigin(request.headers.get('host'));
    return `${origin}${cta.href}`;
  }

  return cta.href;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await context.params;
  const cleanSlug = slug.trim().toLowerCase();
  const affiliateTargetUrl = resolveCandidateAffiliateUrl(cleanSlug, request);

  const decisionResult = await resolveB2bVaultOutboundRoute({
    slug: cleanSlug,
    affiliateTargetUrl,
    querySnapshot: request.nextUrl.searchParams,
  });

  const response = NextResponse.redirect(decisionResult.targetUrl, { status: 302 });
  response.headers.set('cache-control', 'private, no-store');
  response.headers.set('x-b2b-outbound-decision', decisionResult.decision);
  return response;
}
