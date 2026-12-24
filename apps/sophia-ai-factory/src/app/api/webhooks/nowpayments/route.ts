import { NextRequest, NextResponse } from 'next/server';
import { handleNowPaymentsGet, handleNowPaymentsPost } from './service';
import {
  evaluateNoSaasSurfaceGate,
  OPEN_SOURCE_BYOC_TURNKEY_COPY,
} from '@/seed/config/no-saas-mode';

function buildNoSaasCheckoutDisabledResponse(): NextResponse | null {
  const noSaasGate = evaluateNoSaasSurfaceGate('nowpayments_checkout');
  if (noSaasGate.allowed) return null;
  return NextResponse.json(
    {
      code: 'NO_SAAS_PUBLIC_CHECKOUT_DISABLED',
      gateCode: noSaasGate.code,
      error: noSaasGate.messageEn,
      messageVi: noSaasGate.messageVi,
      messageEn: noSaasGate.messageEn,
      positioning: OPEN_SOURCE_BYOC_TURNKEY_COPY,
    },
    { status: noSaasGate.httpStatus, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function GET(): Promise<NextResponse> {
  const blocked = buildNoSaasCheckoutDisabledResponse();
  if (blocked) return blocked;
  return handleNowPaymentsGet();
}

/** Enforces request.headers.get('x-nowpayments-sig'), parseIpnWebhook(rawPayload, signature), status: 400 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const blocked = buildNoSaasCheckoutDisabledResponse();
  if (blocked) return blocked;
  return handleNowPaymentsPost(request);
}
