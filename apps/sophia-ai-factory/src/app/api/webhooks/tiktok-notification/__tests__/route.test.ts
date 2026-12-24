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

import { POST } from '../route';

async function signTikTok(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('TikTok notification webhook route (F26)', () => {
  const savedSecret = process.env.TIKTOK_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TIKTOK_WEBHOOK_SECRET = 'tt-secret';
    mocks.updateEq.mockResolvedValue({ error: null });
    mocks.update.mockReturnValue({ eq: mocks.updateEq });
  });

  afterEach(() => {
    if (savedSecret === undefined) delete process.env.TIKTOK_WEBHOOK_SECRET;
    else process.env.TIKTOK_WEBHOOK_SECRET = savedSecret;
  });

  it('rejects stale webhook timestamp (> 5 min old) with 401', async () => {
    const staleTs = Math.floor(Date.now() / 1000) - 600;
    const body = JSON.stringify({
      create_time: staleTs,
      data: { publish_id: 'pub-1', statistics: { play_count: 100 } },
    });
    const sig = await signTikTok('tt-secret', body);

    const req = new Request('https://example.com/api/webhooks/tiktok-notification', {
      method: 'POST',
      headers: { 'x-tiktok-signature': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('rejects stale signed body timestamp even when attacker sends fresh unsigned X-TikTok-Timestamp header', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const staleTs = nowSec - 600;
    const body = JSON.stringify({
      create_time: staleTs,
      data: { publish_id: 'pub-1', statistics: { play_count: 100 } },
    });
    const sig = await signTikTok('tt-secret', body);

    const req = new Request('https://example.com/api/webhooks/tiktok-notification', {
      method: 'POST',
      headers: {
        'x-tiktok-signature': sig,
        'x-tiktok-timestamp': String(nowSec),
        'x-webhook-timestamp': String(nowSec),
      },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('ignores out-of-order replay older than metrics_json.updated_at without regressing metrics', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      create_time: nowSec - 60,
      data: { publish_id: 'pub-1', statistics: { play_count: 20 } },
    });
    const sig = await signTikTok('tt-secret', body);

    mocks.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 2,
        tenant_id: 'org_1',
        metrics_json: JSON.stringify({ views: 300, updated_at: nowSec - 10 }),
      },
    });

    const req = new Request('https://example.com/api/webhooks/tiktok-notification', {
      method: 'POST',
      headers: { 'x-tiktok-signature': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, ignored: 'stale_event' });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('updates metrics on fresh, in-order event', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      create_time: nowSec,
      data: { publish_id: 'pub-1', statistics: { play_count: 450 } },
    });
    const sig = await signTikTok('tt-secret', body);

    mocks.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 2,
        tenant_id: 'org_1',
        metrics_json: JSON.stringify({ views: 300, updated_at: nowSec - 60 }),
      },
    });

    const req = new Request('https://example.com/api/webhooks/tiktok-notification', {
      method: 'POST',
      headers: { 'x-tiktok-signature': sig },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
});
