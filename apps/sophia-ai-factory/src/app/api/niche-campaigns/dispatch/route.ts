/**
 * POST /api/niche-campaigns/dispatch
 *
 * Authenticated REST endpoint for the Sun Tzu Niche Video Campaign pipeline.
 * Shares the exact same Miếu Toán, tracking_links minting, CEO approval staging,
 * and Inngest dispatch core as `dispatchNicheVideoCampaignAction` so operators
 * and live-proof scripts can exercise the real Sun Tzu flow without bypassing
 * governance gates or mutating BYOK keys.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  dispatchNicheVideoCampaignCore,
} from '@/forest/actions/niche-video-dispatch-core';
import type { CreateNicheVideoCampaignActionInput } from '@/forest/actions/niche-video-action-helpers';

export const dynamic = 'force-dynamic';

function mapErrorStatus(code?: string): number {
  switch (code) {
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
      return 403;
    case 'VALIDATION_ERROR':
    case 'MISSING_CREATOR_AFFILIATE_CODE':
    case 'JURISDICTION_BLOCKED':
    case 'JURISDICTION_UNASSESSED_OR_BLOCKED':
    case 'BLUEPRINT_NOT_FOUND':
      return 400;
    case 'BUDGET_CAP_EXCEEDED':
      return 422;
    default:
      return 500;
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, code: 'VALIDATION_ERROR', error: 'Invalid JSON request body' },
      { status: 400 },
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, code: 'VALIDATION_ERROR', error: 'Request body must be a JSON object' },
      { status: 400 },
    );
  }

  const requestOrigin = request.nextUrl?.origin || undefined;
  const result = await dispatchNicheVideoCampaignCore(
    body as CreateNicheVideoCampaignActionInput,
    { requestOrigin },
  );

  if (!result.success) {
    return NextResponse.json(result, { status: mapErrorStatus(result.code) });
  }

  return NextResponse.json(result, { status: 200 });
}
