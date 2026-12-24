import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminWithRecentAuth } from '@/seed/auth/require-admin';
import { toError } from '@/seed/utils/to-error';
import {
  getPublishingQuiescenceState,
  setPublishingQuiescenceState,
} from '@/tree/publishing/quiescence-store';

export const dynamic = 'force-dynamic';

const setQuiescenceSchema = z.object({
  active: z.boolean(),
});

/**
 * GET /api/admin/publishing-quiescence
 * Returns the current publishing quiescence state.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  const state = await getPublishingQuiescenceState();
  return NextResponse.json({ active: state.active, known: state.known });
}

/**
 * POST /api/admin/publishing-quiescence
 * Enables or disables non-destructive publishing quiescence.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  let body: z.infer<typeof setQuiescenceSchema>;
  try {
    body = setQuiescenceSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      { error: 'Invalid request body', details: toError(error).message },
      { status: 400 },
    );
  }

  const persisted = await setPublishingQuiescenceState(body.active, auth.user.id);
  if (!persisted) {
    return NextResponse.json(
      { error: 'Publishing quiescence store is unavailable' },
      { status: 503 },
    );
  }

  return NextResponse.json({ success: true, active: body.active });
}
