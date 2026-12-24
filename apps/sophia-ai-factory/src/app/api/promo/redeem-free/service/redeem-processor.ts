/**
 * Promo Redeem Free Core Business Processor
 *
 * Layer: app/api/promo/redeem-free/service
 */

import { NextResponse } from 'next/server';
import { applyPromoCode } from '@/land/promo/promo-applier';
import { validatePromoCode } from '@/land/promo/promo-validator';
import { getD1 } from '@/seed/db/client';
import { createCustomerUser } from '@/tree/handover/handover-account-setup';
import { logger } from '@/seed/utils/logger-utility';
import {
  isEmailAllowedForPilot,
  isPilotInviteOnlyEnabled,
} from '@/seed/pilot/pilot-access-policy';
import { redeemFreeSchema } from './types';
import { findOrResolveUser } from './user-resolver';
import { dispatchHandoverNotifications } from './handover-dispatcher';

async function resolveOrCreateRedeemUser(
  request: Request,
  email: string,
  fullName?: string,
): Promise<{ userId: string } | NextResponse> {
  const resolved = await findOrResolveUser(request, email);
  if (resolved.userId && !resolved.sessionEmailVerified) {
    return NextResponse.json(
      { error: 'email_not_verified', hint: 'Please verify your email before redeeming the FREE100 code.' },
      { status: 403 }
    );
  }
  if (resolved.userId) {
    return { userId: resolved.userId };
  }
  try {
    const db = await getD1();
    if (!db) {
      throw new Error('D1 unavailable');
    }
    const resolvedName = fullName?.trim() || email.split('@')[0];
    const userId = await createCustomerUser(db, email, resolvedName);
    logger.info('[RedeemFree] Auto-created customer user', { userId, email });
    return { userId };
  } catch (err) {
    logger.error('[RedeemFree] Auto-create user failed', err instanceof Error ? err : undefined);
    return NextResponse.json(
      { error: 'user_create_failed', hint: 'Email may already exist. Try logging in first.' },
      { status: 500 }
    );
  }
}

async function parseRedeemBody(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const parsed = redeemFreeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  return parsed.data;
}

export async function processRedeemFreeRequest(request: Request): Promise<NextResponse> {
  try {
    const input = await parseRedeemBody(request);
    if (input instanceof NextResponse) return input;

    const { code, email, fullName, agencyType, tier, locale } = input;

    if (isPilotInviteOnlyEnabled() && !isEmailAllowedForPilot(email)) {
      return NextResponse.json(
        {
          code: 'PILOT_INVITE_REQUIRED',
          error:
            'This private pilot is invite-only. Your email is not on the authorized pilot list. / Chương trình thử nghiệm này chỉ dành cho khách mời. Email của bạn chưa được cấp quyền.',
        },
        { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const preCheck = await validatePromoCode(code, { tier });
    if (!preCheck.valid) {
      return NextResponse.json({ error: 'invalid_code', reason: preCheck.reason }, { status: 400 });
    }

    if (preCheck.discountType !== 'free_trial' && preCheck.discountType !== 'free_full') {
      return NextResponse.json(
        { error: 'Code requires payment. Use checkout flow.' },
        { status: 400 }
      );
    }

    const userResult = await resolveOrCreateRedeemUser(request, email, fullName);
    if (userResult instanceof NextResponse) return userResult;
    const { userId } = userResult;

    const result = await applyPromoCode({
      code,
      userId,
      email,
      fullName,
      agencyType,
      tier: tier ?? preCheck.appliesToTier ?? 'BASIC',
      locale: locale ?? 'vi',
    });

    logger.info('[RedeemFree] Promo redeemed', { code, userId, redemptionId: result.redemptionId });

    if (result.magicLink) {
      dispatchHandoverNotifications({
        userId,
        email,
        fullName,
        magicLink: result.magicLink,
        locale,
        tier,
        fallbackTier: preCheck.appliesToTier ?? undefined,
      });
    }

    return NextResponse.json({
      success: true,
      redemptionId: result.redemptionId,
      magicLink: result.magicLink,
      handoverId: result.handoverId,
      trialDaysGranted: result.trialDaysGranted,
      handoverError: result.handoverId && !result.magicLink ? 'activation_link_failed' : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Redemption failed';
    logger.error('[RedeemFree] Error', err instanceof Error ? err : undefined);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
