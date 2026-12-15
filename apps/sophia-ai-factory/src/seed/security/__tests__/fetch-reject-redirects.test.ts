import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchRejectRedirects } from '../fetch-reject-redirects';

describe('fetchRejectRedirects', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('enforces redirect: manual and returns 2xx responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await fetchRejectRedirects('https://api.example.com/resource', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok' },
      body: '{"a":1}',
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/resource', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok' },
      body: '{"a":1}',
      redirect: 'manual',
    });
  });

  it('overrides any caller-provided redirect mode with manual', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok', { status: 201 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await fetchRejectRedirects('https://api.example.com/override', {
      redirect: 'follow',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/override', {
      redirect: 'manual',
    });
  });

  it.each([300, 301, 302, 303, 307, 308])(
    'rejects HTTP %i redirect responses and cancels the response body',
    async (status) => {
      const cancelSpy = vi.fn().mockResolvedValue(undefined);
      const fakeResponse = {
        status,
        headers: new Headers({ Location: 'https://evil.example.com/internal' }),
        body: { cancel: cancelSpy },
      } as unknown as Response;

      globalThis.fetch = vi.fn().mockResolvedValue(fakeResponse) as unknown as typeof fetch;

      await expect(
        fetchRejectRedirects('https://api.example.com/redirect'),
      ).rejects.toThrow(`HTTP redirect rejected: ${status}`);

      expect(cancelSpy).toHaveBeenCalledOnce();
    },
  );

  it('handles body cancel failure gracefully while still rejecting redirect', async () => {
    const cancelSpy = vi.fn().mockRejectedValue(new Error('already locked'));
    const fakeResponse = {
      status: 302,
      headers: new Headers({ Location: 'https://evil.example.com/' }),
      body: { cancel: cancelSpy },
    } as unknown as Response;

    globalThis.fetch = vi.fn().mockResolvedValue(fakeResponse) as unknown as typeof fetch;

    await expect(
      fetchRejectRedirects('https://api.example.com/redirect'),
    ).rejects.toThrow('HTTP redirect rejected: 302');

    expect(cancelSpy).toHaveBeenCalledOnce();
  });

  it('returns 4xx and 5xx non-redirect responses to caller for normal error handling', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
      .mockResolvedValueOnce(new Response('Server Error', { status: 503 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const r404 = await fetchRejectRedirects('https://api.example.com/missing');
    expect(r404.status).toBe(404);

    const r503 = await fetchRejectRedirects('https://api.example.com/down');
    expect(r503.status).toBe(503);
  });

  it('allows explicitly permitted 308 Resume Incomplete without Location header', async () => {
    const res308 = new Response(null, {
      status: 308,
      headers: { Range: 'bytes=0-8388607' },
    });
    globalThis.fetch = vi.fn().mockResolvedValue(res308) as unknown as typeof fetch;

    const res = await fetchRejectRedirects(
      'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=123',
      { method: 'PUT' },
      { allowedStatuses: [308] },
    );

    expect(res.status).toBe(308);
  });

  it('still rejects 308 when Location header is present even if 308 is in allowedStatuses', async () => {
    const res308Redirect = new Response(null, {
      status: 308,
      headers: { Location: 'https://169.254.169.254/latest/meta-data' },
    });
    globalThis.fetch = vi.fn().mockResolvedValue(res308Redirect) as unknown as typeof fetch;

    await expect(
      fetchRejectRedirects(
        'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=123',
        { method: 'PUT' },
        { allowedStatuses: [308] },
      ),
    ).rejects.toThrow('HTTP redirect rejected: 308');
  });

  it('rejects 308 when an empty Location header is present even if 308 is in allowedStatuses', async () => {
    const res308EmptyLocation = new Response(null, {
      status: 308,
      headers: { Location: '' },
    });
    globalThis.fetch = vi.fn().mockResolvedValue(res308EmptyLocation) as unknown as typeof fetch;

    await expect(
      fetchRejectRedirects(
        'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=123',
        { method: 'PUT' },
        { allowedStatuses: [308] },
      ),
    ).rejects.toThrow('HTTP redirect rejected: 308');
  });
});
