import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const CANONICAL_ORIGIN = 'https://sophia-ai-factory.minhlong-rice.workers.dev';
const CUSTOM_ORIGIN = 'https://staging.example.test';

function makeSseStream(payload: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(payload));
      controller.close();
    },
  });
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

describe('SDK CLI examples canonical baseUrl cutover', () => {
  const originalFetch = globalThis.fetch;
  const originalArgv = process.argv;
  let mockFetch: ReturnType<typeof vi.fn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;
  let exitSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    mockFetch = vi.fn();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('PROCESS_EXIT');
    }) as never);
    process.argv = ['node', 'example.ts'];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.argv = originalArgv;
    errorSpy.mockRestore();
    exitSpy.mockRestore();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it.each([
    ['default canonical origin', undefined, CANONICAL_ORIGIN],
    ['SOPHIA_BASE_URL override', CUSTOM_ORIGIN, CUSTOM_ORIGIN],
  ])('create-video.ts uses %s', async (_label, envUrl, expectedOrigin) => {
    vi.stubEnv('SOPHIA_API_KEY', 'sk_test_key');
    if (envUrl !== undefined) {
      vi.stubEnv('SOPHIA_BASE_URL', envUrl);
    } else {
      delete process.env.SOPHIA_BASE_URL;
    }

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'm_1', status: 'queued', credits_required: 5 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        body: makeSseStream('event: done\ndata: {"status":"completed"}\n\n'),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'm_1', status: 'completed', result: { url: 'https://cdn.example.test/v.mp4' } }),
      });

    await import('../examples/create-video');
    await flushMicrotasks();

    expect(mockFetch.mock.calls[0]?.[0]).toBe(`${expectedOrigin}/api/v1/missions`);
  });

  it.each([
    ['default canonical origin', undefined, CANONICAL_ORIGIN],
    ['SOPHIA_BASE_URL override', CUSTOM_ORIGIN, CUSTOM_ORIGIN],
  ])('get-status.ts uses %s', async (_label, envUrl, expectedOrigin) => {
    vi.stubEnv('SOPHIA_API_KEY', 'sk_test_key');
    if (envUrl !== undefined) {
      vi.stubEnv('SOPHIA_BASE_URL', envUrl);
    } else {
      delete process.env.SOPHIA_BASE_URL;
    }

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ missions: [{ id: 'm_2', status: 'completed', command: 'video:create', credits_used: 5 }] }),
    });

    await import('../examples/get-status');
    await flushMicrotasks();

    expect(mockFetch.mock.calls[0]?.[0]).toBe(`${expectedOrigin}/api/v1/missions?limit=10`);
  });

  it.each([
    ['default canonical origin', undefined, CANONICAL_ORIGIN],
    ['SOPHIA_BASE_URL override', CUSTOM_ORIGIN, CUSTOM_ORIGIN],
  ])('run-campaign.ts uses %s and prints canonical credits top-up URL on low balance', async (_label, envUrl, expectedOrigin) => {
    vi.stubEnv('SOPHIA_API_KEY', 'sk_test_key');
    if (envUrl !== undefined) {
      vi.stubEnv('SOPHIA_BASE_URL', envUrl);
    } else {
      delete process.env.SOPHIA_BASE_URL;
    }

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ credits_remaining: 2, credits_total_purchased: 10, credits_total_used: 8 }),
    });

    await import('../examples/run-campaign');
    await flushMicrotasks();

    expect(mockFetch.mock.calls[0]?.[0]).toBe(`${expectedOrigin}/api/v1/credits`);
    expect(errorSpy).toHaveBeenCalledWith(
      `Insufficient credits. Visit ${CANONICAL_ORIGIN}/dashboard/credits to top up.`,
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
