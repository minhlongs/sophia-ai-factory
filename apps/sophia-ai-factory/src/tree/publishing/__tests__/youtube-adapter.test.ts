import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockResolveProviderEgress = vi.hoisted(() => vi.fn());

vi.mock('../provider-fixture-egress', () => ({
  resolveProviderEgress: mockResolveProviderEgress,
}));

import { youtubeAdapter } from '../youtube-adapter';

describe('youtubeAdapter', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveProviderEgress.mockReturnValue({
      videosUrl: 'https://fixture.example.test/youtube/v3/videos',
      tokenUrl: 'https://fixture.example.test/oauth2/token',
      uploadUrl: 'https://fixture.example.test/upload/youtube/v3/videos',
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('checkStatus resolves egress, enforces redirect: manual, and returns published on succeeded', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [{ status: { uploadStatus: 'processed' }, processingDetails: { processingStatus: 'succeeded' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await youtubeAdapter.checkStatus('tok_123', 'vid_abc');

    expect(mockResolveProviderEgress).toHaveBeenCalledWith('youtube');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://fixture.example.test/youtube/v3/videos?id=vid_abc&part=status,processingDetails',
      {
        redirect: 'manual',
        headers: { Authorization: 'Bearer tok_123' },
      },
    );
    expect(result).toEqual({ status: 'published' });
  });

  it('checkStatus rejects HTTP 3xx redirects', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(null, { status: 302, headers: { Location: 'https://evil.example.test/' } }),
    ) as unknown as typeof fetch;

    await expect(youtubeAdapter.checkStatus('tok_123', 'vid_abc')).rejects.toThrow(
      'HTTP redirect rejected: 302',
    );
  });

  it('checkStatus returns failed on non-ok HTTP response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('Forbidden', { status: 403 })) as unknown as typeof fetch;

    const result = await youtubeAdapter.checkStatus('tok_123', 'vid_abc');
    expect(result).toEqual({ status: 'failed', error: 'YouTube API 403' });
  });

  it('checkStatus returns processing when upload is still in progress', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [{ status: { uploadStatus: 'uploaded' }, processingDetails: { processingStatus: 'processing' } }],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const result = await youtubeAdapter.checkStatus('tok_123', 'vid_abc');
    expect(result).toEqual({ status: 'processing' });
  });

  it('refreshToken resolves egress, posts with redirect: manual, and returns token payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ access_token: 'new_tok', expires_in: 3600 }), { status: 200 }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await youtubeAdapter.refreshToken('cid', 'csec', 'rtok');

    expect(mockResolveProviderEgress).toHaveBeenCalledWith('youtube');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://fixture.example.test/oauth2/token',
      expect.objectContaining({
        method: 'POST',
        redirect: 'manual',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }),
    );
    expect(result).toEqual({ accessToken: 'new_tok', expiresIn: 3600 });
  });

  it('refreshToken rejects HTTP 3xx redirects', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(null, { status: 307, headers: { Location: 'https://evil.example.test/token' } }),
    ) as unknown as typeof fetch;

    await expect(youtubeAdapter.refreshToken('cid', 'csec', 'rtok')).rejects.toThrow(
      'HTTP redirect rejected: 307',
    );
  });

  it('refreshToken throws on non-ok HTTP response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('invalid_grant', { status: 400 })) as unknown as typeof fetch;

    await expect(youtubeAdapter.refreshToken('cid', 'csec', 'rtok')).rejects.toThrow(
      'YouTube token refresh failed: 400 invalid_grant',
    );
  });
});
