/**
 * Tests: Shared Harness Auth Helper & Fail-Closed Guard Across All 5 Harness Routes
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { verifyHarnessAuth } from '../harness-auth';
import { POST as triggerPOST } from '../trigger/route';
import { GET as r2GET } from '../check/r2/route';
import { GET as statusGET } from '../status/route';
import { GET as pollGET } from '../jobs/poll/route';
import { PATCH as jobPATCH } from '../jobs/[id]/route';

function makeReq(path: string, method: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`https://sophia.example.com${path}`, {
    method,
    headers,
  });
}

describe('verifyHarnessAuth', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv('HARNESS_SECRET', '');
    vi.stubEnv('CRON_SECRET', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fails closed when neither HARNESS_SECRET nor CRON_SECRET is configured (even with dev-harness-secret)', () => {
    const req = makeReq('/api/v1/harness/status', 'GET', {
      'x-harness-secret': 'dev-harness-secret',
    });
    expect(verifyHarnessAuth(req)).toBe(false);
  });

  it('fails closed in development mode when no secret header is sent', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('HARNESS_SECRET', 'super-secret-value');
    const req = makeReq('/api/v1/harness/status', 'GET');
    expect(verifyHarnessAuth(req)).toBe(false);
  });

  it('accepts matching x-harness-secret when HARNESS_SECRET is configured', () => {
    vi.stubEnv('HARNESS_SECRET', 'harness-live-secret-123');
    const req = makeReq('/api/v1/harness/status', 'GET', {
      'x-harness-secret': 'harness-live-secret-123',
    });
    expect(verifyHarnessAuth(req)).toBe(true);
  });

  it('accepts matching Authorization Bearer token when CRON_SECRET is configured', () => {
    vi.stubEnv('CRON_SECRET', 'cron-live-secret-456');
    const req = makeReq('/api/v1/harness/status', 'GET', {
      Authorization: 'Bearer cron-live-secret-456',
    });
    expect(verifyHarnessAuth(req)).toBe(true);
  });

  it('rejects non-Bearer Authorization header even if token matches', () => {
    vi.stubEnv('HARNESS_SECRET', 'harness-live-secret-123');
    const req = makeReq('/api/v1/harness/status', 'GET', {
      Authorization: 'Basic harness-live-secret-123',
    });
    expect(verifyHarnessAuth(req)).toBe(false);
  });

  it('rejects wrong secret of different or same length', () => {
    vi.stubEnv('HARNESS_SECRET', 'harness-live-secret-123');
    expect(
      verifyHarnessAuth(
        makeReq('/api/v1/harness/status', 'GET', { 'x-harness-secret': 'harness-live-secret-124' }),
      ),
    ).toBe(false);
    expect(
      verifyHarnessAuth(
        makeReq('/api/v1/harness/status', 'GET', { 'x-harness-secret': 'short' }),
      ),
    ).toBe(false);
  });
});

describe('All 5 harness routes fail closed with 401 when secrets are unset', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv('HARNESS_SECRET', '');
    vi.stubEnv('CRON_SECRET', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 401 on all 5 routes even when dev-harness-secret is supplied', async () => {
    const headers = { 'x-harness-secret': 'dev-harness-secret' };

    const [triggerRes, r2Res, statusRes, pollRes, patchRes] = await Promise.all([
      triggerPOST(makeReq('/api/v1/harness/trigger', 'POST', headers)),
      r2GET(makeReq('/api/v1/harness/check/r2', 'GET', headers)),
      statusGET(makeReq('/api/v1/harness/status', 'GET', headers)),
      pollGET(makeReq('/api/v1/harness/jobs/poll', 'GET', headers)),
      jobPATCH(makeReq('/api/v1/harness/jobs/job-1', 'PATCH', headers), {
        params: Promise.resolve({ id: 'job-1' }),
      }),
    ]);

    expect(triggerRes.status).toBe(401);
    expect(r2Res.status).toBe(401);
    expect(statusRes.status).toBe(401);
    expect(pollRes.status).toBe(401);
    expect(patchRes.status).toBe(401);
  });
});
