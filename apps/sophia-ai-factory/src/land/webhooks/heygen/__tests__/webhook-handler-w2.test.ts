import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { handleHeyGenWebhook } from '../webhook-handler';
import { getHeyGenClient } from '@/land/heygen/client/byok-resolver';

const mocks = vi.hoisted(() => ({
  verifyWebhook: vi.fn(),
  resolveHeyGenWebhookSecret: vi.fn(),
  checkWebhookRateLimit: vi.fn(),
  processHeyGenPayload: vi.fn(),
  createServerClient: vi.fn(),
  lookupUserApiKey: vi.fn(),
}));

vi.mock('@/land/webhooks/signature', () => ({
  verifyWebhook: mocks.verifyWebhook,
}));

vi.mock('@/land/webhooks/heygen-webhook-secret-resolver', () => ({
  resolveHeyGenWebhookSecret: mocks.resolveHeyGenWebhookSecret,
}));

vi.mock('@/seed/security/webhook-rate-limiter', () => ({
  checkWebhookRateLimit: mocks.checkWebhookRateLimit,
}));

vi.mock('../event-processor', () => ({
  processHeyGenPayload: mocks.processHeyGenPayload,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.lookupUserApiKey,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

function makeDedupDb(result: { data: unknown; error?: unknown } | 'throw') {
  const inFn = vi.fn();
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.in = inFn.mockImplementation(() => chain);
  chain.gte = vi.fn(() => chain);
  chain.order = vi.fn(() => chain);
  chain.limit = vi.fn(() => chain);
  chain.maybeSingle = vi.fn(() =>
    result === 'throw' ? Promise.reject(new Error('D1 unavailable')) : Promise.resolve(result),
  );
  return {
    db: { from: vi.fn(() => chain) },
    inFn,
  };
}

describe('HeyGen webhook dedup & legacy retirement (F08, F27) + BYOK resolver (F14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkWebhookRateLimit.mockReturnValue(true);
    mocks.resolveHeyGenWebhookSecret.mockResolvedValue({
      secret: 'whsec_test',
      ownerUserId: 'user-1',
      isUserScoped: true,
    });
    mocks.verifyWebhook.mockResolvedValue(true);
    mocks.processHeyGenPayload.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
  });

  afterEach(() => {
    delete process.env.HEYGEN_API_KEY;
  });

  it('passes acceptLegacy: false and filters dedup strictly to terminal statuses', async () => {
    const { db, inFn } = makeDedupDb({ data: null, error: null });
    mocks.createServerClient.mockReturnValue(db);

    const req = new NextRequest('https://app.example.com/api/webhooks/heygen', {
      method: 'POST',
      headers: { 'x-heygen-signature': 't=123,v1=abc' },
      body: JSON.stringify({
        event_type: 'avatar_video.success',
        event_data: { video_id: 'hg-fast-1', video_url: 'https://cdn.heygen.ai/v.mp4' },
      }),
    });

    const res = await handleHeyGenWebhook(req);
    expect(res.status).toBe(200);
    expect(mocks.verifyWebhook).toHaveBeenCalledWith(
      expect.any(String),
      't=123,v1=abc',
      'whsec_test',
      { toleranceSec: 300, acceptLegacy: false },
    );
    expect(inFn).toHaveBeenCalledWith('status', ['completed', 'failed', 'failed_permanent']);
    expect(mocks.processHeyGenPayload).toHaveBeenCalledTimes(1);
  });

  it('dedups when a terminal row was already processed within 5 minutes', async () => {
    const { db } = makeDedupDb({
      data: { id: 'vid-1', status: 'completed', updated_at: new Date().toISOString() },
      error: null,
    });
    mocks.createServerClient.mockReturnValue(db);

    const req = new NextRequest('https://app.example.com/api/webhooks/heygen', {
      method: 'POST',
      headers: { 'x-heygen-signature': 't=123,v1=abc' },
      body: JSON.stringify({
        event_type: 'avatar_video.success',
        event_data: { video_id: 'hg-dup-1', video_url: 'https://cdn.heygen.ai/v.mp4' },
      }),
    });

    const res = await handleHeyGenWebhook(req);
    const body = (await res.json()) as { deduped?: boolean };
    expect(res.status).toBe(200);
    expect(body.deduped).toBe(true);
    expect(mocks.processHeyGenPayload).not.toHaveBeenCalled();
  });

  it('fails closed with 503 when DB dedup check errors or throws (F27)', async () => {
    const { db } = makeDedupDb('throw');
    mocks.createServerClient.mockReturnValue(db);

    const req = new NextRequest('https://app.example.com/api/webhooks/heygen', {
      method: 'POST',
      headers: { 'x-heygen-signature': 't=123,v1=abc' },
      body: JSON.stringify({
        event_type: 'avatar_video.success',
        event_data: { video_id: 'hg-err-1', video_url: 'https://cdn.heygen.ai/v.mp4' },
      }),
    });

    const res = await handleHeyGenWebhook(req);
    expect(res.status).toBe(503);
    expect(mocks.processHeyGenPayload).not.toHaveBeenCalled();
  });

  it('getHeyGenClient(userId) returns null instead of operator HEYGEN_API_KEY when NOT_CONFIGURED (F14)', async () => {
    process.env.HEYGEN_API_KEY = 'operator-heygen-key';
    mocks.lookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    const client = await getHeyGenClient('user-without-byok');
    expect(client).toBeNull();
  });
});
