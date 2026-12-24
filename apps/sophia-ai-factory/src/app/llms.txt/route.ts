/**
 * Dynamic /llms.txt route handler (llmstxt.org global standard) synchronized with
 * Wave-9/10/11 ground truth, TIER_CONFIGS, and NICHE_SLUGS.
 */

import { NextResponse } from 'next/server';
import { buildLlmsIndexText } from '@/tree/aeo';

export async function GET(): Promise<NextResponse> {
  const body = buildLlmsIndexText();
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'all',
    },
  });
}
