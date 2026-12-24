import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetSopD1 = vi.fn();
const mockGetInstallation = vi.fn();
const mockVerifySignature = vi.fn();
const mockRunSop = vi.fn();
const mockWaitUntilSopWork = vi.fn();
const mockLoggerError = vi.fn();

vi.mock('@/seed/sop/d1', () => ({
  getSopD1: (...args: unknown[]) => mockGetSopD1(...args),
}));

vi.mock('@/seed/sop/sop-repo-installations', () => ({
  getInstallation: (...args: unknown[]) => mockGetInstallation(...args),
}));

vi.mock('@/seed/sop/webhook-hmac', () => ({
  verifySignature: (...args: unknown[]) => mockVerifySignature(...args),
}));

vi.mock('@/forest/missions/sop-runner', () => ({
  runSop: (...args: unknown[]) => mockRunSop(...args),
}));

vi.mock('@/seed/sop/wait-until', () => ({
  waitUntilSopWork: (...args: unknown[]) => mockWaitUntilSopWork(...args),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: (...args: unknown[]) => mockLoggerError(...args),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

import { POST } from '../route';

function makeRequest(options: {
  body?: string | ReadableStream<Uint8Array> | null;
  signature?: string;
} = {}): NextRequest {
  const headers = new Headers();
  if (options.signature) {
    headers.set('x-sophia-signature', options.signature);
  }
  if (options.body === null || options.body === undefined) {
    return new NextRequest('https://example.com/api/v1/sop/inst-1/trigger', {
      method: 'POST',
      headers,
    });
  }
  type NextRequestInit = NonNullable<ConstructorParameters<typeof NextRequest>[1]> & {
    duplex?: 'half';
  };
  const init: NextRequestInit = {
    method: 'POST',
    headers,
    body: options.body,
  };
  if (typeof options.body !== 'string') {
    init.duplex = 'half';
  }
  return new NextRequest('https://example.com/api/v1/sop/inst-1/trigger', init);
}

const FAKE_DB = {} as D1Database;

describe('POST /api/v1/sop/[installationId]/trigger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSopD1.mockReturnValue(FAKE_DB);
    mockGetInstallation.mockResolvedValue({
      id: 'inst-1',
      user_id: 'user-1',
      enabled: 1,
      customizations: JSON.stringify({ webhookSecret: 'sec-123' }),
    });
    mockVerifySignature.mockResolvedValue(true);
    mockRunSop.mockResolvedValue({ runId: 'run-1' });
  });

  it('returns 500 when SOP D1 binding is unavailable', async () => {
    mockGetSopD1.mockReturnValue(null);

    const res = await POST(makeRequest(), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });

    expect(res.status).toBe(500);
  });

  it('returns 404 when installation is not found', async () => {
    mockGetInstallation.mockResolvedValue(null);

    const res = await POST(makeRequest(), {
      params: Promise.resolve({ installationId: 'inst-missing' }),
    });

    expect(res.status).toBe(404);
  });

  it('returns 403 when installation is disabled', async () => {
    mockGetInstallation.mockResolvedValue({
      id: 'inst-1',
      user_id: 'user-1',
      enabled: 0,
      customizations: null,
    });

    const res = await POST(makeRequest(), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });

    expect(res.status).toBe(403);
  });

  it('returns 413 when payload exceeds 64KB limit', async () => {
    const oversized = 'x'.repeat(65 * 1024);
    const res = await POST(makeRequest({ body: oversized, signature: 'sig' }), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });

    expect(res.status).toBe(413);
  });

  it('returns 400 when reading request body stream fails', async () => {
    const failingStream = new ReadableStream<Uint8Array>({
      pull() {
        throw new Error('stream read error');
      },
    });
    const res = await POST(makeRequest({ body: failingStream, signature: 'sig' }), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });

    expect(res.status).toBe(400);
  });

  it('returns 401 when webhook secret is set and signature header is missing', async () => {
    const res = await POST(makeRequest({ body: '{"event":"ping"}' }), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });

    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain('Missing');
  });

  it('returns 401 when HMAC signature verification fails', async () => {
    mockVerifySignature.mockResolvedValue(false);

    const res = await POST(
      makeRequest({ body: '{"event":"ping"}', signature: 'bad-sig' }),
      { params: Promise.resolve({ installationId: 'inst-1' }) },
    );

    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe('Invalid signature');
  });

  it('queues SOP run with parsed multi-chunk JSON body when signature is valid', async () => {
    const encoder = new TextEncoder();
    const multiChunk = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"campaign":'));
        controller.enqueue(encoder.encode('"q4"}'));
        controller.close();
      },
    });

    const res = await POST(
      makeRequest({ body: multiChunk, signature: 'valid-sig' }),
      { params: Promise.resolve({ installationId: 'inst-1' }) },
    );

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: 'queued', installationId: 'inst-1' });
    expect(mockRunSop).toHaveBeenCalledWith(
      FAKE_DB,
      expect.objectContaining({
        installationId: 'inst-1',
        userId: 'user-1',
        trigger: 'webhook',
        triggerPayload: { campaign: 'q4' },
      }),
    );
    expect(mockWaitUntilSopWork).toHaveBeenCalledTimes(1);
  });

  it('accepts empty body and plain non-JSON body when no webhookSecret is configured', async () => {
    mockGetInstallation.mockResolvedValue({
      id: 'inst-2',
      user_id: 'user-2',
      enabled: 1,
      customizations: null,
    });

    const resEmpty = await POST(makeRequest({ body: null }), {
      params: Promise.resolve({ installationId: 'inst-2' }),
    });
    expect(resEmpty.status).toBe(202);

    const resPlain = await POST(makeRequest({ body: 'plain-text-trigger' }), {
      params: Promise.resolve({ installationId: 'inst-2' }),
    });
    expect(resPlain.status).toBe(202);
    expect(mockRunSop).toHaveBeenLastCalledWith(
      FAKE_DB,
      expect.objectContaining({ triggerPayload: {} }),
    );
  });

  it('logs async runSop errors (Error and non-Error) without failing HTTP 202', async () => {
    mockRunSop.mockRejectedValueOnce(new Error('async boom'));
    const res1 = await POST(makeRequest({ body: '{}', signature: 'ok' }), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });
    expect(res1.status).toBe(202);
    await vi.waitFor(() => {
      expect(mockLoggerError).toHaveBeenCalledWith(
        '[trigger] async run error',
        expect.any(Error),
        { installationId: 'inst-1' },
      );
    });

    mockRunSop.mockRejectedValueOnce('string-boom');
    const res2 = await POST(makeRequest({ body: '{}', signature: 'ok' }), {
      params: Promise.resolve({ installationId: 'inst-1' }),
    });
    expect(res2.status).toBe(202);
    await vi.waitFor(() => {
      expect(mockLoggerError).toHaveBeenCalledWith(
        '[trigger] async run error',
        expect.objectContaining({ message: 'string-boom' }),
        { installationId: 'inst-1' },
      );
    });
  });
});
