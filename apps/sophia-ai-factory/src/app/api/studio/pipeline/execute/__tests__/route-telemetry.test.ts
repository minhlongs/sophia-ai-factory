import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.hoisted(() => vi.fn());
const mockGetD1 = vi.hoisted(() => vi.fn());
const mockResolveOrgId = vi.hoisted(() => vi.fn());
const mockGetWorkspaceROI = vi.hoisted(() => vi.fn());

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveOrgId: mockResolveOrgId,
}));

vi.mock('@/tree/roi', () => ({
  getWorkspaceROI: mockGetWorkspaceROI,
}));

import { POST } from '../route';

function makeRequest(body: string): Request {
  return new Request('http://localhost/api/studio/pipeline/execute', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
}

describe('POST /api/studio/pipeline/execute telemetry resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue(null);
    mockGetD1.mockResolvedValue(null);
    mockResolveOrgId.mockResolvedValue(null);
    mockGetWorkspaceROI.mockResolvedValue(null);
  });

  it('returns 400 on malformed JSON or schema validation failure', async () => {
    const malformed = await POST(makeRequest('{invalid'));
    expect(malformed.status).toBe(400);

    const invalid = await POST(makeRequest(JSON.stringify({ platform: 'invalid_net' })));
    expect(invalid.status).toBe(400);
  });

  it('returns 400 LIVE_TELEMETRY_UNAVAILABLE in live mode when grossUsd omitted and ROI unavailable', async () => {
    const res = await POST(makeRequest(''));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('LIVE_TELEMETRY_UNAVAILABLE');
  });

  it('hydrates live_d1 grossUsd from workspace ROI when authenticated', async () => {
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'u1' });
    mockGetD1.mockResolvedValueOnce({} as unknown as D1Database);
    mockResolveOrgId.mockResolvedValueOnce('org-1');
    mockGetWorkspaceROI.mockResolvedValueOnce({ totalRevenueCents: 123456 });

    const res = await POST(makeRequest(JSON.stringify({ executionMode: 'live' })));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      telemetrySource: string;
      syntheticData: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.telemetrySource).toBe('live_d1');
    expect(body.syntheticData).toBe(false);
  });

  it('falls back gracefully when ROI lookup throws in demo mode', async () => {
    mockGetCurrentUser.mockRejectedValueOnce(new Error('auth down'));
    const res = await POST(makeRequest(JSON.stringify({ executionMode: 'demo' })));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { telemetrySource: string; syntheticData: boolean };
    expect(body.telemetrySource).toBe('default_sample');
    expect(body.syntheticData).toBe(true);
  });

  it('uses customer_input in live mode and default_sample in demo mode when grossUsd is explicit', async () => {
    const liveRes = await POST(
      makeRequest(JSON.stringify({ executionMode: 'live', grossUsd: 500 })),
    );
    expect(liveRes.status).toBe(200);
    const liveBody = (await liveRes.json()) as { telemetrySource: string };
    expect(liveBody.telemetrySource).toBe('customer_input');

    const demoRes = await POST(
      makeRequest(JSON.stringify({ executionMode: 'demo', grossUsd: 500 })),
    );
    expect(demoRes.status).toBe(200);
    const demoBody = (await demoRes.json()) as { telemetrySource: string };
    expect(demoBody.telemetrySource).toBe('default_sample');
  });
});
