/**
 * Public /context.md route handler serving Sophia AI Factory's structured
 * Creator & AI Video Agent Brand Context Pack (facts, ICP hooks, Never-Say
 * guardrails, and SaaS comparison freshness contract).
 */

import { NextResponse } from 'next/server';
import { buildBrandContextMarkdown } from '@/tree/aeo';

export async function GET(): Promise<NextResponse> {
  const body = buildBrandContextMarkdown();
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'all',
    },
  });
}
