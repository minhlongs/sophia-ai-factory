import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  enforceCommercialFeatureForUser: vi.fn(),
  getD1: vi.fn(),
  storeOauthState: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: mocks.enforceCommercialFeatureForUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/seed/auth/oauth-state-store', () => ({
  storeOauthState: mocks.storeOauthState,
}));

import { GET as facebookConnectGET } from '@/app/api/oauth/facebook/connect/route';
import { GET as redditConnectGET } from '@/app/api/oauth/reddit/connect/route';
import { GET as threadsConnectGET } from '@/app/api/oauth/threads/connect/route';
import { GET as twitterConnectGET } from '@/app/api/oauth/twitter/connect/route';
import { GET as tiktokConnectGET } from '@/app/api/oauth/tiktok/connect/route';
import { setTelegramWebhook } from '@/tree/telegram/client/telegram-client-service';

describe('OAuth & Telegram origin fallback + TikTok inbox_draft mode', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.APP_URL = 'https://aff.mekongmind.com';
    process.env.OAUTH_STATE_SECRET = 'test-oauth-state-secret-12345';
    process.env.FACEBOOK_APP_ID = 'fb_app_1';
    process.env.REDDIT_CLIENT_ID = 'rd_client_1';
    process.env.THREADS_APP_ID = 'th_app_1';
    process.env.TWITTER_CLIENT_ID = 'tw_client_1';
    process.env.TIKTOK_CLIENT_KEY = 'tt_key_1';
    process.env.TIKTOK_REDIRECT_URI = 'https://aff.mekongmind.com/api/oauth/tiktok/callback';
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';

    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1', email: 'u@example.com' });
    mocks.enforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mocks.getD1.mockResolvedValue({ prepare: vi.fn() });
    mocks.storeOauthState.mockResolvedValue('nonce-123');
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('facebook/connect falls back to getDefaultPublicOrigin() when NEXT_PUBLIC_APP_URL is unset', async () => {
    const res = await facebookConnectGET(new Request('https://aff.mekongmind.com/api/oauth/facebook/connect'));
    expect(res.status).toBe(307);
    const loc = res.headers.get('location') ?? '';
    expect(decodeURIComponent(loc)).toContain('redirect_uri=https://aff.mekongmind.com/api/oauth/facebook/callback');
  });

  it('reddit/connect falls back to getDefaultPublicOrigin() when NEXT_PUBLIC_APP_URL is unset', async () => {
    const res = await redditConnectGET(new Request('https://aff.mekongmind.com/api/oauth/reddit/connect'));
    expect(res.status).toBe(307);
    const loc = res.headers.get('location') ?? '';
    expect(decodeURIComponent(loc)).toContain('redirect_uri=https://aff.mekongmind.com/api/oauth/reddit/callback');
  });

  it('threads/connect falls back to getDefaultPublicOrigin() when NEXT_PUBLIC_APP_URL is unset', async () => {
    const res = await threadsConnectGET(new Request('https://aff.mekongmind.com/api/oauth/threads/connect'));
    expect(res.status).toBe(307);
    const loc = res.headers.get('location') ?? '';
    expect(decodeURIComponent(loc)).toContain('redirect_uri=https://aff.mekongmind.com/api/oauth/threads/callback');
  });

  it('twitter/connect falls back to getDefaultPublicOrigin() when NEXT_PUBLIC_APP_URL is unset', async () => {
    const res = await twitterConnectGET(new Request('https://aff.mekongmind.com/api/oauth/twitter/connect'));
    expect(res.status).toBe(307);
    const loc = res.headers.get('location') ?? '';
    expect(decodeURIComponent(loc)).toContain('redirect_uri=https://aff.mekongmind.com/api/oauth/twitter/callback');
  });

  it('setTelegramWebhook falls back to getDefaultPublicOrigin() when NEXT_PUBLIC_APP_URL is unset', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, result: true }), { status: 200 }));

    const result = await setTelegramWebhook();
    expect(result).toEqual({ ok: true, result: true });
    const body = JSON.parse(String((fetchSpy.mock.calls[0]?.[1] as RequestInit)?.body)) as { url: string };
    expect(body.url).toBe('https://aff.mekongmind.com/api/webhooks/telegram');
  });

  it('tiktok/connect requests TIKTOK_INBOX_UPLOAD_SCOPES when ?mode=inbox_draft and default scopes otherwise', async () => {
    const inboxRes = await tiktokConnectGET(
      new Request('https://aff.mekongmind.com/api/oauth/tiktok/connect?mode=inbox_draft'),
    );
    expect(inboxRes.status).toBe(307);
    const inboxLoc = new URL(inboxRes.headers.get('location') ?? '');
    expect(inboxLoc.searchParams.get('scope')).toBe('user.info.basic,video.upload');

    const defaultRes = await tiktokConnectGET(
      new Request('https://aff.mekongmind.com/api/oauth/tiktok/connect'),
    );
    expect(defaultRes.status).toBe(307);
    const defaultLoc = new URL(defaultRes.headers.get('location') ?? '');
    expect(defaultLoc.searchParams.get('scope')).toBe('user.info.basic,video.upload,video.publish');
  });
});
