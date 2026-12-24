/**
 * Dynamic /llms-full.txt route handler (llmstxt.org global standard) exposing the
 * complete Wave-9/10/11 Ground-Truth corpus (all 4 tiers, affiliate networks,
 * BYOK providers, 12 native video languages, and 51 industry niches).
 */

import { NextResponse } from 'next/server';
import { buildLlmsFullCorpusText } from '@/tree/aeo';

export async function GET(): Promise<NextResponse> {
  const body = buildLlmsFullCorpusText();
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'all',
    },
  });
}
