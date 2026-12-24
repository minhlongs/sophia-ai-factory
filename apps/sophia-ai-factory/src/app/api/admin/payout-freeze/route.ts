import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminWithRecentAuth } from '@/seed/auth/require-admin';
import { toError } from '@/seed/utils/to-error';
import {
  getAuthoritativePayoutFreezeState,
  setPayoutFreezeState,
} from '@/tree/payouts/payout-freeze-store';

export const dynamic = 'force-dynamic';

const setPayoutFreezeSchema = z.object({
  frozen: z.boolean(),
});

/**
 * GET /api/admin/payout-freeze
 * Returns the authoritative fail-closed payout freeze state.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  const state = await getAuthoritativePayoutFreezeState();
  return NextResponse.json({
    frozen: state.frozen,
    known: state.known,
    ...(state.reason ? { reason: state.reason } : {}),
  });
}

/**
 * POST /api/admin/payout-freeze
 * Enables or disables the platform-wide payout freeze kill-switch.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof Response) return auth;

  let body: z.infer<typeof setPayoutFreezeSchema>;
  try {
    body = setPayoutFreezeSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      { error: 'Invalid request body', details: toError(error).message },
      { status: 400 },
    );
  }

  const persisted = await setPayoutFreezeState(body.frozen, auth.user.id);
  if (!persisted) {
    return NextResponse.json(
      { error: 'Payout freeze store is unavailable' },
      { status: 503 },
    );
  }

  return NextResponse.json({ success: true, frozen: body.frozen });
}
