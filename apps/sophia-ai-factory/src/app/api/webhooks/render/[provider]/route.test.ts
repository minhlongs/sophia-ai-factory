import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockInngestSend: vi.fn(),
  mockGetExecutionRun: vi.fn(),
  mockRecordVerifiedArtifact: vi.fn(),
  mockVerifyExternalMediaUrlZeroCogs: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: { send: mocks.mockInngestSend },
}));

vi.mock('@/tree/affiliate/execution', () => ({
  getExecutionRun: mocks.mockGetExecutionRun,
  recordVerifiedArtifact: mocks.mockRecordVerifiedArtifact,
}));

vi.mock('@/land/video/storage/byok-media-staging', () => ({
  verifyExternalMediaUrlZeroCogs: mocks.mockVerifyExternalMediaUrlZeroCogs,
}));

import { signRenderWebhookToken } from '@/seed/security/render-webhook-token';
import { POST } from './route';

describe('POST /api/webhooks/render/[provider]', () => {
  const originalSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'test-render-webhook-secret-32chars';
    mocks.mockGetD1.mockResolvedValue({} as D1Database);
    mocks.mockInngestSend.mockResolvedValue({ ids: ['evt_1'] });
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    } else {
      process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = originalSecret;
    }
  });

  it('rejects unsupported providers and invalid/missing HMAC tokens fail-closed', async () => {
    const badProviderReq = new NextRequest('https://aff.mekongmind.com/api/webhooks/render/unknown', {
      method: 'POST',
      body: JSON.stringify({ video_url: 'https://v3.fal.media/files/out.mp4' }),
    });
    const res1 = await POST(badProviderReq, { params: Promise.resolve({ provider: 'unknown' }) });
    expect(res1.status).toBe(400);

    const noTokenReq = new NextRequest('https://aff.mekongmind.com/api/webhooks/render/fal', {
      method: 'POST',
      body: JSON.stringify({ video_url: 'https://v3.fal.media/files/out.mp4' }),
    });
    const res2 = await POST(noTokenReq, { params: Promise.resolve({ provider: 'fal' }) });
    expect(res2.status).toBe(401);

    const wrongProviderToken = await signRenderWebhookToken({
      provider: 'heygen',
      tenantId: 'ws_1',
      runId: 'run_1',
      secret: 'test-render-webhook-secret-32chars',
    });
    const mismatchReq = new NextRequest(
      `https://aff.mekongmind.com/api/webhooks/render/fal?token=${encodeURIComponent(wrongProviderToken)}`,
      {
        method: 'POST',
        body: JSON.stringify({ video_url: 'https://v3.fal.media/files/out.mp4' }),
      },
    );
    const res3 = await POST(mismatchReq, { params: Promise.resolve({ provider: 'fal' }) });
    expect(res3.status).toBe(401);
  });

  it('records verified external MP4 metadata and emits execution.publish.requested on valid callback', async () => {
    const token = await signRenderWebhookToken({
      provider: 'fal',
      tenantId: 'ws_1',
      runId: 'run_42',
      secret: 'test-render-webhook-secret-32chars',
    });
    mocks.mockGetExecutionRun.mockResolvedValue({
      id: 'run_42',
      tenantId: 'ws_1',
      state: 'render_queued',
    });
    mocks.mockVerifyExternalMediaUrlZeroCogs.mockResolvedValue({
      storageKey: 'https://v3.fal.media/files/final_42.mp4',
      byteSize: 8_400_000,
      checksumSha256: 'a'.repeat(64),
      backend: 'external_url_metadata',
    });
    mocks.mockRecordVerifiedArtifact.mockResolvedValue({
      ok: true,
      value: {
        id: 'run_42',
        state: 'rendered',
        artifactId: 'art_run_42',
      },
    });

    const req = new NextRequest(
      `https://aff.mekongmind.com/api/webhooks/render/fal?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payload: { video: { url: 'https://v3.fal.media/files/final_42.mp4' } },
          duration: 45,
        }),
      },
    );

    const res = await POST(req, { params: Promise.resolve({ provider: 'fal' }) });
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body).toEqual({
      ok: true,
      runId: 'run_42',
      artifactId: 'art_run_42',
      state: 'rendered',
      storageKey: 'https://v3.fal.media/files/final_42.mp4',
    });
    expect(mocks.mockInngestSend).toHaveBeenCalledWith({
      name: 'execution.publish.requested',
      data: { tenantId: 'ws_1', runId: 'run_42' },
    });
  });

  it('returns idempotent 200 without duplicating publish events when run is already publish_queued, and re-emits when rendered', async () => {
    const token = await signRenderWebhookToken({
      provider: 'heygen',
      tenantId: 'ws_1',
      runId: 'run_done',
      secret: 'test-render-webhook-secret-32chars',
    });
    mocks.mockGetExecutionRun.mockResolvedValueOnce({
      id: 'run_done',
      tenantId: 'ws_1',
      state: 'publish_queued',
      approvalId: null,
    });

    const req = new NextRequest('https://aff.mekongmind.com/api/webhooks/render/heygen', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sophia-render-token': token,
      },
      body: JSON.stringify({ event_data: { url: 'https://files.heygen.ai/out.mp4' } }),
    });

    const res = await POST(req, { params: Promise.resolve({ provider: 'heygen' }) });
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body.idempotent).toBe(true);
    expect(mocks.mockRecordVerifiedArtifact).not.toHaveBeenCalled();
    expect(mocks.mockInngestSend).not.toHaveBeenCalled();

    // Retry while stuck in `rendered` re-emits publish event
    mocks.mockGetExecutionRun.mockResolvedValueOnce({
      id: 'run_done',
      tenantId: 'ws_1',
      state: 'rendered',
      approvalId: null,
    });
    const req2 = new NextRequest('https://aff.mekongmind.com/api/webhooks/render/heygen', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sophia-render-token': token,
      },
      body: JSON.stringify({ event_data: { url: 'https://files.heygen.ai/out.mp4' } }),
    });
    const res2 = await POST(req2, { params: Promise.resolve({ provider: 'heygen' }) });
    const body2 = (await res2.json()) as Record<string, unknown>;
    expect(res2.status).toBe(200);
    expect(body2.reQueuedPublish).toBe(true);
    expect(mocks.mockInngestSend).toHaveBeenCalledTimes(1);
  });
});
