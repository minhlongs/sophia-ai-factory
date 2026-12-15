import { NextRequest, NextResponse } from 'next/server';
import { requireAdminWithRecentAuth } from '@/seed/auth/require-admin';
import {
  getExpectedTelegramWebhookUrl,
  getTelegramWebhookInfo,
  setTelegramWebhook,
} from '@/tree/telegram/client/telegram-client-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof NextResponse) return auth;

  const info = await getTelegramWebhookInfo();
  return NextResponse.json(info, { status: info.ok ? 200 : 502 });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminWithRecentAuth(request);
  if (auth instanceof NextResponse) return auth;

  const [webhookUrl, result] = await Promise.all([
    getExpectedTelegramWebhookUrl(),
    setTelegramWebhook() as Promise<{ ok?: boolean; description?: string }>,
  ]);
  const ok = Boolean(result.ok);
  return NextResponse.json(
    {
      ok,
      webhookUrl,
      description: result.description ?? (ok ? 'Webhook synchronized' : 'Failed to synchronize webhook'),
    },
    { status: ok ? 200 : 502 },
  );
}
