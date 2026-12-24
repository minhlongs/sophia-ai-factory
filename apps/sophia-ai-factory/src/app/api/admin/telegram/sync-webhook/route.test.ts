import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const { requireAdminMock, requireAdminWithRecentAuthMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  requireAdminWithRecentAuthMock: vi.fn(),
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: requireAdminMock,
  requireAdminWithRecentAuth: requireAdminWithRecentAuthMock,
}));

vi.mock('@/tree/telegram/client/rate-limiter', () => ({
  canDispatchTelegram: vi.fn(() => true),
  recordTelegramSuccess: vi.fn(),
  recordTelegramFailure: vi.fn(),
}));

import { GET, POST } from './route';

describe('/api/admin/telegram/sync-webhook', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    requireAdminMock.mockResolvedValue({
      user: { id: 'admin-1', email: 'admin@example.com' },
    });
    requireAdminWithRecentAuthMock.mockResolvedValue({
      user: { id: 'admin-1', email: 'admin@example.com' },
      recentAuth: true,
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('rejects unauthenticated GET and POST requests without recent auth', async () => {
    requireAdminMock.mockResolvedValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    requireAdminWithRecentAuthMock.mockResolvedValueOnce(
      NextResponse.json({ error: 'Re-authentication required', reason: 'expired' }, { status: 403 }),
    );

    const getRes = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook'));
    expect(getRes.status).toBe(401);

    const postRes = await POST(
      new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook', { method: 'POST' }),
    );
    expect(postRes.status).toBe(403);
  });

  it('GET returns webhook status and detects sync against canonical origin', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123456:TEST_TOKEN');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://aff.mekongmind.com/');

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          result: {
            url: 'https://aff.mekongmind.com/api/webhooks/telegram',
            pending_update_count: 0,
          },
        }),
        { status: 200 },
      ),
    );

    const res = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; inSync: boolean; expectedUrl: string; currentUrl: string };
    expect(body.ok).toBe(true);
    expect(body.inSync).toBe(true);
    expect(body.expectedUrl).toBe('https://aff.mekongmind.com/api/webhooks/telegram');
    expect(JSON.stringify(body)).not.toContain('TEST_TOKEN');
  });

  it('GET returns 502 when TELEGRAM_BOT_TOKEN is missing or upstream fails', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '');
    const missingRes = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook'));
    expect(missingRes.status).toBe(502);

    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123456:TEST_TOKEN');
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('bad gateway', { status: 502 }));
    const upstreamRes = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook'));
    expect(upstreamRes.status).toBe(502);

    globalThis.fetch = vi.fn().mockRejectedValue(
      new Error('fetch failed for https://api.telegram.org/bot123456:TEST_TOKEN/getWebhookInfo'),
    );
    const netRes = await GET(new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook'));
    expect(netRes.status).toBe(502);
    const netBody = (await netRes.json()) as { description?: string };
    expect(netBody.description).toContain('bot[REDACTED]');
    expect(netBody.description).not.toContain('TEST_TOKEN');
  });

  it('POST calls Telegram setWebhook with canonical origin and secret_token without echoing secrets', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123456:TEST_TOKEN');
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', 'whsec_test_secret');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://aff.mekongmind.com');

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, result: true, description: 'Webhook was set' }), {
        status: 200,
      }),
    );
    globalThis.fetch = fetchMock;

    const res = await POST(
      new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook', { method: 'POST' }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; webhookUrl: string; description: string };
    expect(body.ok).toBe(true);
    expect(body.webhookUrl).toBe('https://aff.mekongmind.com/api/webhooks/telegram');
    expect(JSON.stringify(body)).not.toContain('TEST_TOKEN');
    expect(JSON.stringify(body)).not.toContain('whsec_test_secret');

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.telegram.org/bot123456:TEST_TOKEN/setWebhook');
    const sent = JSON.parse(String(init?.body)) as { url: string; secret_token: string };
    expect(sent.url).toBe('https://aff.mekongmind.com/api/webhooks/telegram');
    expect(sent.secret_token).toBe('whsec_test_secret');
  });

  it('POST returns 502 when Telegram API returns error', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123456:TEST_TOKEN');
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 }));

    const res = await POST(
      new NextRequest('https://aff.mekongmind.com/api/admin/telegram/sync-webhook', { method: 'POST' }),
    );
    expect(res.status).toBe(502);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(false);
  });
});
