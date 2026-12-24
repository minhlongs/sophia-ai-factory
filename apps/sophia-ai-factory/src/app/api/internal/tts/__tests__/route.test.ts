import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockVerifyInternalToken = vi.hoisted(() => vi.fn());
const mockResolveVoiceAndLanguage = vi.hoisted(() => vi.fn());
const mockCheckCachedOrMockTts = vi.hoisted(() => vi.fn());
const mockGetVideoBucket = vi.hoisted(() => vi.fn());
const mockTenantScopedKey = vi.hoisted(() => vi.fn());
const mockUploadToR2 = vi.hoisted(() => vi.fn());
const mockShouldAllowRequest = vi.hoisted(() => vi.fn());
const mockRecordSuccess = vi.hoisted(() => vi.fn());
const mockRecordFailure = vi.hoisted(() => vi.fn());

vi.mock('@/land/video/storage/r2-binding', () => ({
  getVideoBucket: mockGetVideoBucket,
  tenantScopedKey: mockTenantScopedKey,
}));

vi.mock('@/land/video/storage/r2-multipart-upload', () => ({
  uploadToR2: mockUploadToR2,
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mockShouldAllowRequest,
  recordSuccess: mockRecordSuccess,
  recordFailure: mockRecordFailure,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('../tts-route-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../tts-route-helpers')>();
  return {
    ...actual,
    verifyInternalToken: mockVerifyInternalToken,
  };
});

vi.mock('../tts-precheck', () => ({
  resolveVoiceAndLanguage: mockResolveVoiceAndLanguage,
  checkCachedOrMockTts: mockCheckCachedOrMockTts,
}));

import { POST } from '../route';

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/internal/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/internal/tts', () => {
  const originalCoquiUrl = process.env.COQUI_FLY_URL;
  const originalNodeEnv = process.env.NODE_ENV;
  const validPayload = {
    text: 'Hello world',
    voicePresetId: 'alex-en-m',
    language: 'en',
    tenantId: 'ten-1',
    jobId: 'job-1',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.COQUI_FLY_URL = 'https://coqui.internal';
    mockVerifyInternalToken.mockReturnValue(true);
    mockResolveVoiceAndLanguage.mockReturnValue({
      ok: true,
      resolvedVoiceRef: 'https://voices/alex.wav',
      resolvedLanguage: 'en',
    });
    mockTenantScopedKey.mockReturnValue('ten-1/job-1/audio.wav');
    mockCheckCachedOrMockTts.mockResolvedValue(null);
    mockShouldAllowRequest.mockReturnValue(true);
    mockGetVideoBucket.mockResolvedValue({ bucket: { put: vi.fn() } });
    mockUploadToR2.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalCoquiUrl === undefined) delete process.env.COQUI_FLY_URL;
    else process.env.COQUI_FLY_URL = originalCoquiUrl;
    vi.stubEnv('NODE_ENV', originalNodeEnv ?? 'test');
    vi.unstubAllGlobals();
  });

  it('returns 401 when internal token is invalid', async () => {
    mockVerifyInternalToken.mockReturnValueOnce(false);
    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(401);
  });

  it('returns 500 in production when COQUI_FLY_URL is missing', async () => {
    delete process.env.COQUI_FLY_URL;
    vi.stubEnv('NODE_ENV', 'production');
    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(500);
  });

  it('returns 400 on invalid JSON or schema failure', async () => {
    expect((await POST(makeRequest('{bad json'))).status).toBe(400);
    expect((await POST(makeRequest({ text: '' }))).status).toBe(400);
  });

  it('returns early response from voice resolution or cache/mock precheck', async () => {
    mockResolveVoiceAndLanguage.mockReturnValueOnce({
      ok: false,
      response: NextResponse.json({ error: 'Unknown preset' }, { status: 400 }),
    });
    expect((await POST(makeRequest(validPayload))).status).toBe(400);

    mockCheckCachedOrMockTts.mockResolvedValueOnce(
      NextResponse.json({ r2Key: 'cached.wav', cached: true }),
    );
    const cachedRes = await POST(makeRequest(validPayload));
    expect(cachedRes.status).toBe(200);
    expect(await cachedRes.json()).toEqual({ r2Key: 'cached.wav', cached: true });
  });

  it('synthesizes audio via Coqui and uploads to R2 on happy path', async () => {
    const wavBytes = new Uint8Array([1, 2, 3, 4]).buffer;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(wavBytes, { status: 200, headers: { 'x-duration-sec': '4.5' } }),
      ),
    );

    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      r2Key: 'ten-1/job-1/audio.wav',
      durationSec: 4.5,
      costUsd: 0,
    });
    expect(mockRecordSuccess).toHaveBeenCalled();
    expect(mockUploadToR2).toHaveBeenCalledTimes(1);
  });

  it('returns 502 and records failure when Coqui returns non-OK', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('upstream error', { status: 503 })),
    );

    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(502);
    expect(mockRecordFailure).toHaveBeenCalled();
  });

  it('returns 503 when R2 bucket is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(new ArrayBuffer(8), { status: 200 })),
    );
    mockGetVideoBucket.mockResolvedValueOnce(null);

    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(503);
  });

  it('rethrows circuit-breaker open error and returns 500 on unexpected fetch error', async () => {
    mockShouldAllowRequest.mockReturnValueOnce(false);
    await expect(POST(makeRequest(validPayload))).rejects.toThrow('[circuit-breaker]');

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network reset')));
    const res = await POST(makeRequest(validPayload));
    expect(res.status).toBe(500);
    expect(mockRecordFailure).toHaveBeenCalled();
  });
});
