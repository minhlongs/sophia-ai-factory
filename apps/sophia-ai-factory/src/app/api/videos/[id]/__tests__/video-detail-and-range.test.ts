import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getVideoById } from '../route';
import { GET as getVideoUrl } from '../url/route';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createServerClient: vi.fn(),
  resolveOrgId: vi.fn(),
  authorizeVideoAccess: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: mocks.resolveOrgId,
}));

vi.mock('@/land/video/publishing/video-access-control', () => ({
  authorizeVideoAccess: mocks.authorizeVideoAccess,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('GET /api/videos/[id] (F15) & GET /api/videos/[id]/url (F29)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-1', email: 'u@test.com' });
    mocks.resolveOrgId.mockResolvedValue('org-1');
  });

  afterEach(() => {
    delete process.env.R2_PUBLIC_BASE_URL;
    delete process.env.R2_PUBLIC_HOSTNAME;
  });

  it('rewrites video_url to R2_PUBLIC_BASE_URL when r2_key is present (F15)', async () => {
    process.env.R2_PUBLIC_BASE_URL = 'https://media.sophia.example.com/';
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: 'vid-1',
          user_id: 'user-1',
          video_url: 'https://expiring.heygen.ai/temp.mp4',
          r2_key: 'videos/user-1/vid-1.mp4',
        },
        error: null,
      }),
    };
    mocks.createServerClient.mockReturnValue({ from: vi.fn(() => chain) });

    const res = await getVideoById(new Request('https://app.example.com/api/videos/vid-1'), {
      params: Promise.resolve({ id: 'vid-1' }),
    });
    const body = (await res.json()) as { video: { video_url: string } };
    expect(res.status).toBe(200);
    expect(body.video.video_url).toBe('https://media.sophia.example.com/videos/user-1/vid-1.mp4');
  });

  it('rewrites video_url to /api/videos/[id]/url when r2_key is present without public base URL (F15)', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: 'vid-2',
          user_id: 'user-1',
          video_url: 'https://expiring.heygen.ai/temp.mp4',
          r2_key: 'videos/user-1/vid-2.mp4',
        },
        error: null,
      }),
    };
    mocks.createServerClient.mockReturnValue({ from: vi.fn(() => chain) });

    const res = await getVideoById(new Request('https://app.example.com/api/videos/vid-2'), {
      params: Promise.resolve({ id: 'vid-2' }),
    });
    const body = (await res.json()) as { video: { video_url: string } };
    expect(res.status).toBe(200);
    expect(body.video.video_url).toBe('/api/videos/vid-2/url');
  });

  it('serves 206 Partial Content with Content-Range for valid Range header (F29)', async () => {
    const headMock = vi.fn().mockResolvedValue({ size: 4096, httpMetadata: { contentType: 'video/mp4' } });
    const getMock = vi.fn().mockResolvedValue({
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(1024));
          controller.close();
        },
      }),
      httpMetadata: { contentType: 'video/mp4' },
    });
    mocks.authorizeVideoAccess.mockResolvedValue({
      access: {
        r2Key: 'videos/user-1/vid-3.mp4',
        r2Bucket: { head: headMock, get: getMock },
        publicBaseUrl: null,
      },
    });

    const req = new NextRequest('https://app.example.com/api/videos/vid-3/url', {
      headers: { range: 'bytes=0-1023' },
    });
    const res = await getVideoUrl(req, { params: Promise.resolve({ id: 'vid-3' }) });

    expect(res.status).toBe(206);
    expect(res.headers.get('Content-Range')).toBe('bytes 0-1023/4096');
    expect(res.headers.get('Content-Length')).toBe('1024');
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect(getMock).toHaveBeenCalledWith('videos/user-1/vid-3.mp4', {
      range: { offset: 0, length: 1024 },
    });
  });

  it('returns 416 Range Not Satisfiable when Range exceeds object size (F29)', async () => {
    const headMock = vi.fn().mockResolvedValue({ size: 2048 });
    const getMock = vi.fn();
    mocks.authorizeVideoAccess.mockResolvedValue({
      access: {
        r2Key: 'videos/user-1/vid-4.mp4',
        r2Bucket: { head: headMock, get: getMock },
        publicBaseUrl: null,
      },
    });

    const req = new NextRequest('https://app.example.com/api/videos/vid-4/url', {
      headers: { range: 'bytes=5000-6000' },
    });
    const res = await getVideoUrl(req, { params: Promise.resolve({ id: 'vid-4' }) });

    expect(res.status).toBe(416);
    expect(res.headers.get('Content-Range')).toBe('bytes */2048');
    expect(getMock).not.toHaveBeenCalled();
  });

  it('serves 206 Partial Content for suffix range (bytes=-512) and open-ended range (bytes=1024-)', async () => {
    const headMock = vi.fn().mockResolvedValue({ size: 2048, httpMetadata: { contentType: 'video/mp4' } });
    const getMock = vi.fn().mockImplementation(async () => ({
      body: new ReadableStream({
        start(c) {
          c.enqueue(new Uint8Array(512));
          c.close();
        },
      }),
      httpMetadata: { contentType: 'video/mp4' },
    }));
    mocks.authorizeVideoAccess.mockResolvedValue({
      access: {
        r2Key: 'videos/user-1/vid-5.mp4',
        r2Bucket: { head: headMock, get: getMock },
        publicBaseUrl: null,
      },
    });

    const suffixRes = await getVideoUrl(
      new NextRequest('https://app.example.com/api/videos/vid-5/url', { headers: { range: 'bytes=-512' } }),
      { params: Promise.resolve({ id: 'vid-5' }) },
    );
    expect(suffixRes.status).toBe(206);
    expect(suffixRes.headers.get('Content-Range')).toBe('bytes 1536-2047/2048');
    expect(suffixRes.headers.get('Content-Length')).toBe('512');

    const openRes = await getVideoUrl(
      new NextRequest('https://app.example.com/api/videos/vid-5/url', { headers: { range: 'bytes=1024-' } }),
      { params: Promise.resolve({ id: 'vid-5' }) },
    );
    expect(openRes.status).toBe(206);
    expect(openRes.headers.get('Content-Range')).toBe('bytes 1024-2047/2048');
    expect(openRes.headers.get('Content-Length')).toBe('1024');
  });

  it('falls back to 200 OK for invalid/multi-range header and returns 425 when head or ranged object is missing', async () => {
    const fullStream = new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array(100));
        c.close();
      },
    });
    const headMock = vi.fn().mockResolvedValueOnce({ size: 100 }).mockResolvedValueOnce(null);
    const getMock = vi.fn().mockResolvedValueOnce({ body: fullStream, size: 100 });
    mocks.authorizeVideoAccess.mockResolvedValue({
      access: {
        r2Key: 'videos/user-1/vid-6.mp4',
        r2Bucket: { head: headMock, get: getMock },
        publicBaseUrl: null,
      },
    });

    const multiRes = await getVideoUrl(
      new NextRequest('https://app.example.com/api/videos/vid-6/url', { headers: { range: 'bytes=0-10, 20-30' } }),
      { params: Promise.resolve({ id: 'vid-6' }) },
    );
    expect(multiRes.status).toBe(200);

    const missingHeadRes = await getVideoUrl(
      new NextRequest('https://app.example.com/api/videos/vid-6/url', { headers: { range: 'bytes=0-10' } }),
      { params: Promise.resolve({ id: 'vid-6' }) },
    );
    expect(missingHeadRes.status).toBe(425);
  });
});
