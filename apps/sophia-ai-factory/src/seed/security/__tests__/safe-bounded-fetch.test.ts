/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import {
  BoundedFetchSizeError,
  fetchSafeBoundedBlob,
} from '../safe-bounded-fetch';

const ORIGINAL_FETCH = globalThis.fetch;

afterAll(() => {
  globalThis.fetch = ORIGINAL_FETCH;
});

function createChunkedStream(chunks: Uint8Array[]): {
  stream: ReadableStream<Uint8Array>;
  cancelled: () => boolean;
} {
  let isCancelled = false;
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(chunks[index++]);
      } else {
        controller.close();
      }
    },
    cancel() {
      isCancelled = true;
    },
  });
  return { stream, cancelled: () => isCancelled };
}

describe('fetchSafeBoundedBlob (F03/F21 SSRF + redirect + streaming byte cap)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn() as unknown as typeof globalThis.fetch;
  });

  it.each([
    'https://[::ffff:127.0.0.1]/sample.mp3',
    'https://169.254.169.254/latest/meta-data',
    'https://100.64.0.1/sample.mp3',
    'https://[fc00::1]/sample.mp3',
    'https://[fe80::1]/sample.mp3',
    'http://example.com/sample.mp3',
    'file:///etc/passwd',
  ])('blocks unsafe SSRF URL before issuing fetch: %s', async (url) => {
    await expect(fetchSafeBoundedBlob(url)).rejects.toThrow(/SSRF_BLOCKED/);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('passes redirect: error and AbortSignal to fetch', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    const { stream } = createChunkedStream([new Uint8Array([1, 2, 3, 4])]);
    fetchMock.mockResolvedValueOnce(
      new Response(stream, { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );

    const result = await fetchSafeBoundedBlob('https://cdn.example.com/a.mp3', {
      maxBytes: 1024,
      timeoutMs: 5000,
    });

    expect(result.byteLength).toBe(4);
    expect(result.blob.size).toBe(4);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://cdn.example.com/a.mp3',
      expect.objectContaining({
        redirect: 'manual',
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('rejects 302 redirect failures from redirect: error', async () => {
    vi.mocked(globalThis.fetch).mockRejectedValueOnce(new TypeError('Failed to fetch: redirect'));

    await expect(fetchSafeBoundedBlob('https://cdn.example.com/redirect.mp3')).rejects.toThrow(
      /redirect/i,
    );
  });

  it('rejects pre-buffer when Content-Length exceeds maxBytes without reading stream', async () => {
    const { stream, cancelled } = createChunkedStream([new Uint8Array(10)]);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { 'content-length': '2048' },
      }),
    );

    await expect(
      fetchSafeBoundedBlob('https://cdn.example.com/big.mp3', { maxBytes: 1024 }),
    ).rejects.toMatchObject({
      name: 'BoundedFetchSizeError',
      code: 'FILE_TOO_LARGE',
    });
    expect(cancelled()).toBe(true);
  });

  it('aborts streaming mid-flight when chunks exceed per-file cap (no Content-Length)', async () => {
    const { stream, cancelled } = createChunkedStream([
      new Uint8Array(600),
      new Uint8Array(600),
      new Uint8Array(600),
    ]);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(new Response(stream, { status: 200 }));

    let caught: unknown;
    try {
      await fetchSafeBoundedBlob('https://cdn.example.com/chunked.mp3', { maxBytes: 1000 });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BoundedFetchSizeError);
    expect((caught as BoundedFetchSizeError).code).toBe('FILE_TOO_LARGE');
    expect(cancelled()).toBe(true);
  });

  it('aborts streaming when chunks exceed remainingAggregateBytes budget', async () => {
    const { stream, cancelled } = createChunkedStream([
      new Uint8Array(400),
      new Uint8Array(400),
      new Uint8Array(400),
    ]);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(new Response(stream, { status: 200 }));

    let caught: unknown;
    try {
      await fetchSafeBoundedBlob('https://cdn.example.com/chunked.mp3', {
        maxBytes: 2000,
        remainingAggregateBytes: 500,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BoundedFetchSizeError);
    expect((caught as BoundedFetchSizeError).code).toBe('AGGREGATE_TOO_LARGE');
    expect(cancelled()).toBe(true);
  });
});
