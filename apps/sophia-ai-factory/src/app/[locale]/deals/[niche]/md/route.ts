/**
 * AI Agent Markdown Companion Route: /[locale]/deals/[niche]/md
 *
 * @module app/[locale]/deals/[niche]/md/route
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  buildDealsNicheMarkdown,
  DEFAULT_GEO_BASE_URL,
  resolveGeoDealsNichePage,
} from '@/tree/affiliate/geo-landing';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ locale: string; niche: string }> },
): Promise<NextResponse> {
  const { locale, niche } = await context.params;
  const searchParams = request.nextUrl?.searchParams ?? new URL(request.url).searchParams;
  const trackCode = searchParams.get('track');
  const highIntentDirect = searchParams.get('intent') === 'direct';

  const model = resolveGeoDealsNichePage(niche, {
    locale,
    trackCode,
    highIntentDirect,
    creatorAffiliateCodeBound: Boolean(trackCode),
  });

  const baseUrl = process.env.APP_URL || DEFAULT_GEO_BASE_URL;
  const markdown = buildDealsNicheMarkdown(model, baseUrl);

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': trackCode ? 'private, no-store' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
