/**
 * Cross-tenant isolation & auth security tests for /api/v1/usage & /api/v1/usage/batch
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  batchIngestUsage: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/tree/usage-metering/aggregator', () => ({
  batchIngestUsage: mocks.batchIngestUsage,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({ from: mocks.from }),
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { POST as POST_USAGE } from '../route';
import { validateApiKey } from '../batch/core/api-key-validator';

const TENANT_A_ID = '550e8400-e29b-41d4-a716-446655440001';
const TENANT_B_ID = '550e8400-e29b-41d4-a716-446655440002';

function makeRecord(tenantId: string) {
  return {
    tenant_id: tenantId,
    feature_key: 'heygen.createVideo',
    timestamp: Math.floor(Date.now() / 1000),
    consumed_units: 1,
    request_count: 1,
    license_nonce: 'lic-nonce-1',
    service: 'heygen',
    action: 'createVideo',
    status: 'success',
  };
}

describe('security: /api/v1/usage & /api/v1/usage/batch tenant isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fails closed with 401 when unauthenticated on POST /api/v1/usage', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const req = new NextRequest('https://sophia.test/api/v1/usage', {
      method: 'POST',
      body: JSON.stringify({ records: [makeRecord(TENANT_A_ID)] }),
    });
    const res = await POST_USAGE(req);
    expect(res.status).toBe(401);
  });

  it('blocks Tenant A from ingesting usage records targeting Tenant B (403)', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: TENANT_A_ID });
    const req = new NextRequest('https://sophia.test/api/v1/usage', {
      method: 'POST',
      body: JSON.stringify({ records: [makeRecord(TENANT_B_ID)] }),
    });

    const res = await POST_USAGE(req);
    const body = await res.json() as { error: string; rejected: number };
    expect(res.status).toBe(403);
    expect(body.error).toBe('Cross-tenant usage ingestion denied');
    expect(body.rejected).toBe(1);
    expect(mocks.batchIngestUsage).not.toHaveBeenCalled();
  });

  it('accepts Tenant A ingesting own usage records (200)', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: TENANT_A_ID });
    mocks.batchIngestUsage.mockResolvedValue({
      total: 1,
      accepted: 1,
      rejected: 0,
      results: [{ index: 0, success: true }],
      timestamp: new Date().toISOString(),
    });

    const req = new NextRequest('https://sophia.test/api/v1/usage', {
      method: 'POST',
      body: JSON.stringify({ records: [makeRecord(TENANT_A_ID)] }),
    });
    const res = await POST_USAGE(req);
    expect(res.status).toBe(200);
    expect(mocks.batchIngestUsage).toHaveBeenCalledTimes(1);
  });

  it('hashes API key with SHA-256 before querying raas_api_keys and rejects D1 is_active=0', async () => {
    const eqMock = vi.fn().mockReturnValue({
      single: vi.fn().mockResolvedValue({
        data: { user_id: TENANT_A_ID, license_nonce: 'n1', is_active: 0, tier: 'BASIC' },
        error: null,
      }),
    });
    mocks.from.mockReturnValue({
      select: () => ({ eq: eqMock }),
    });

    const rawKey = 'raas_secret_plaintext_key';
    const result = await validateApiKey(rawKey);

    expect(result.valid).toBe(false);
    expect(result.error).toBe('API key has been deactivated');
    expect(eqMock).toHaveBeenCalledWith('key_hash', expect.stringMatching(/^[a-f0-9]{64}$/));
    expect(eqMock).not.toHaveBeenCalledWith('key_hash', rawKey);
  });

  it('fails closed when raas_api_keys.is_active is null or undefined', async () => {
    mocks.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          single: vi.fn().mockResolvedValue({
            data: { user_id: TENANT_A_ID, license_nonce: 'n1', is_active: null, tier: 'BASIC' },
            error: null,
          }),
        }),
      }),
    });

    const result = await validateApiKey('raas_null_active_key');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('API key has been deactivated');
  });

  it('sanitizes unexpected aggregator errors on POST /api/v1/usage (500)', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: TENANT_A_ID });
    mocks.batchIngestUsage.mockRejectedValue(new Error('SQLITE_ERROR: disk full'));

    const req = new NextRequest('https://sophia.test/api/v1/usage', {
      method: 'POST',
      body: JSON.stringify({ records: [makeRecord(TENANT_A_ID)] }),
    });
    const res = await POST_USAGE(req);
    const body = await res.json() as { error: string };
    expect(res.status).toBe(500);
    expect(body.error).toBe('Failed to process batch ingestion');
    expect(JSON.stringify(body)).not.toContain('SQLITE_ERROR');
  });
});
