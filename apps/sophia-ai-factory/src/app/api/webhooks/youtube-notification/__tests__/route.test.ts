/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  updateEq: vi.fn(),
  update: vi.fn(),
  recordPerformanceEventIdempotent: vi.fn(),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
  loggerInfo: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: mocks.maybeSingle,
        }),
      }),
      update: mocks.update,
    })),
  })),
}));

vi.mock('@/tree/performance/events', () => ({
  recordPerformanceEventIdempotent: mocks.recordPerformanceEventIdempotent,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
    info: mocks.loggerInfo,
  },
}));

import { GET, POST } from '../route';

async function signBody(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return `sha256=${Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

describe('YouTube notification webhook route (F26)', () => {
  const savedVerifyToken = process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN;
  const savedSecret = process.env.YOUTUBE_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN;
    delete process.env.YOUTUBE_WEBHOOK_SECRET;
    mocks.updateEq.mockResolvedValue({ error: null });
    mocks.update.mockReturnValue({ eq: mocks.updateEq });
  });

  afterEach(() => {
    if (savedVerifyToken === undefined) delete process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN;
    else process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN = savedVerifyToken;
    if (savedSecret === undefined) delete process.env.YOUTUBE_WEBHOOK_SECRET;
    else process.env.YOUTUBE_WEBHOOK_SECRET = savedSecret;
  });

  it('GET fails closed with 503 when verify token and secret are unset', async () => {
    const req = new Request(
      'https://example.com/api/webhooks/youtube-notification?hub.mode=subscribe&hub.challenge=abc123&hub.verify_token=anything',
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });

  it('GET returns 403 when hub.verify_token does not match', async () => {
    process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN = 'expected-token';
    const req = new Request(
      'https://example.com/api/webhooks/youtube-notification?hub.mode=subscribe&hub.challenge=abc123&hub.verify_token=wrong-token',
    );
    const res = await GET(req);
    expect(res.status).toBe(403);
  });

  it('GET echoes hub.challenge when hub.verify_token matches', async () => {
    process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN = 'expected-token';
    const req = new Request(
      'https://example.com/api/webhooks/youtube-notification?hub.mode=subscribe&hub.challenge=challenge-xyz&hub.verify_token=expected-token',
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('challenge-xyz');
  });

  it('POST rejects stale webhook timestamp (> 5 min old) with 401', async () => {
    process.env.YOUTUBE_WEBHOOK_SECRET = 'yt-secret';
    const staleTs = Math.floor(Date.now() / 1000) - 600;
    const body = JSON.stringify({ videoId: 'vid-1', timestamp: staleTs });
    const sig = await signBody('yt-secret', body);

    const req = new Request('https://example.com/api/webhooks/youtube-notification', {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('POST rejects stale signed body timestamp even when attacker sends fresh unsigned X-Webhook-Timestamp header', async () => {
    process.env.YOUTUBE_WEBHOOK_SECRET = 'yt-secret';
    const nowSec = Math.floor(Date.now() / 1000);
    const staleTs = nowSec - 600;
    const body = JSON.stringify({ videoId: 'vid-1', timestamp: staleTs });
    const sig = await signBody('yt-secret', body);

    const req = new Request('https://example.com/api/webhooks/youtube-notification', {
      method: 'POST',
      headers: {
        'x-hub-signature-256': sig,
        'x-webhook-timestamp': String(nowSec),
        'x-youtube-timestamp': String(nowSec),
      },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('POST ignores out-of-order replay older than metrics_json.updated_at without regressing metrics', async () => {
    process.env.YOUTUBE_WEBHOOK_SECRET = 'yt-secret';
    const nowSec = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      videoId: 'vid-1',
      timestamp: nowSec - 60,
      statistics: { viewCount: '50' },
    });
    const sig = await signBody('yt-secret', body);

    mocks.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 1,
        tenant_id: 'org_1',
        metrics_json: JSON.stringify({ views: 500, updated_at: nowSec - 10 }),
      },
    });

    const req = new Request('https://example.com/api/webhooks/youtube-notification', {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, ignored: 'stale_event' });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('POST updates metrics for fresh, in-order event', async () => {
    process.env.YOUTUBE_WEBHOOK_SECRET = 'yt-secret';
    const nowSec = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      videoId: 'vid-1',
      timestamp: nowSec,
      statistics: { viewCount: '900' },
    });
    const sig = await signBody('yt-secret', body);

    mocks.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 1,
        tenant_id: 'org_1',
        metrics_json: JSON.stringify({ views: 500, updated_at: nowSec - 60 }),
      },
    });

    const req = new Request('https://example.com/api/webhooks/youtube-notification', {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
});
