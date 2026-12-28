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
import { computeThreeStageFunnelShapleyWeights } from '@/tree/affiliate/optimization/lanczos-binomial-shaving-guard';
import {
  resolveCreatorOutboundCta,
  sanitizeTrackCode,
} from '@/tree/affiliate/geo-landing';
import { getCuratedSaasProgramBySlug } from '@/tree/affiliate/offers/curated-saas-directory';

export const dynamic = 'force-dynamic';

function appendCompositeSubIdIfAllowed(
  targetUrl: string,
  affiliateAttributionAllowed: boolean,
  searchParams: URLSearchParams,
): string {
  if (!affiliateAttributionAllowed) return targetUrl;
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:' || parsed.searchParams.has('sub_id')) {
      return targetUrl;
    }
    const rawStage = searchParams.get('stage')?.trim() ?? '0';
    const safeStage = /^[0-3]$/.test(rawStage) ? rawStage : '0';
    const rawSc = searchParams.get('sc')?.trim() ?? '';
    const rawTrack = sanitizeTrackCode(searchParams.get('track')) ?? '';
    const rawToken = rawSc || rawTrack || 'direct';
    const safeRefOrScenario = rawToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'direct';
    parsed.searchParams.set('sub_id', `vlt_s${safeStage}_${safeRefOrScenario}`);
    return parsed.toString();
  } catch {
    return targetUrl;
  }
}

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

  const finalTargetUrl = appendCompositeSubIdIfAllowed(
    decisionResult.targetUrl,
    decisionResult.affiliateAttributionAllowed,
    request.nextUrl.searchParams,
  );
  const track = sanitizeTrackCode(request.nextUrl.searchParams.get('track'));
  const sc = request.nextUrl.searchParams.get('sc')?.trim() ?? '';
  const src = request.nextUrl.searchParams.get('src')?.trim().toLowerCase() ?? '';
  const shapley = computeThreeStageFunnelShapleyWeights({
    videoDiscovery: Boolean(track),
    tcoPermalink: Boolean(sc),
    ownedEmail: src === 'owned_email',
  });

  const response = NextResponse.redirect(finalTargetUrl, { status: 302 });
  response.headers.set('cache-control', 'private, no-store');
  response.headers.set('x-b2b-outbound-decision', decisionResult.decision);
  response.headers.set('x-b2b-shapley-weights', JSON.stringify(shapley));
  return response;
}
