import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  resolveUserTier: vi.fn(),
  submitMuApiImageJob: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: mocks.resolveUserTier,
}));

vi.mock('@/land/image/image-generation-helpers', () => ({
  submitMuApiImageJob: mocks.submitMuApiImageJob,
}));

vi.mock('../fal-handler', () => ({
  handleFalGeneration: vi.fn(),
}));

import { POST } from '../route';

function makeRequest(ip: string, body: string = JSON.stringify({ prompt: 'test', model: 'flux-schnell' })): NextRequest {
  return new NextRequest('https://sophia.example.com/api/v1/creative-studio/images/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': ip,
    },
    body,
  });
}

describe('POST /api/v1/creative-studio/images/generate rate limit (#448)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-rl', email: 'rl@example.com' });
    mocks.resolveUserTier.mockResolvedValue('BASIC');
    mocks.submitMuApiImageJob.mockResolvedValue({ success: true, jobId: 'job-1' });
  });

  it('attaches rate-limit headers and enforces 10 requests per 60s window', async () => {
    const uniqueIp = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;

    for (let i = 0; i < 10; i++) {
      const res = await POST(makeRequest(uniqueIp));
      expect(res.status).toBe(201);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('10');
    }

    const blocked = await POST(makeRequest(uniqueIp));
    expect(blocked.status).toBe(429);
  });

  it('returns 400 on malformed JSON and maps MUAPI_ERROR/unknown errors to 502/500', async () => {
    const ip = '198.51.100.250';
    const badJson = await POST(makeRequest(ip, '{invalid-json'));
    expect(badJson.status).toBe(400);

    mocks.submitMuApiImageJob.mockResolvedValueOnce({
      success: false,
      error: 'Upstream down',
      code: 'MUAPI_ERROR',
    });
    const upstreamErr = await POST(makeRequest(ip));
    expect(upstreamErr.status).toBe(502);

    mocks.submitMuApiImageJob.mockResolvedValueOnce({
      success: false,
      error: 'Unexpected failure',
      code: 'UNKNOWN',
    });
    const serverErr = await POST(makeRequest(ip));
    expect(serverErr.status).toBe(500);
  });
});
