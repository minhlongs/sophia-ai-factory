import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../route';

const mockFirst = vi.fn();
const mockBind = vi.fn(() => ({ first: mockFirst }));
const mockPrepare = vi.fn(() => ({ bind: mockBind }));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['evt-123'] }),
  },
}));

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';

describe('POST /api/v1/video/autonomous', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getD1).mockResolvedValue({
      prepare: mockPrepare,
    } as never);
    mockFirst.mockResolvedValue({ id: 'camp-owned' });
  });

  it('returns 401 if unauthenticated', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/v1/video/autonomous', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 422 if payload is invalid or uses non-HTTPS URLs', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'usr-1', email: 'test@example.com' } as never);

    const req = new NextRequest('http://localhost/api/v1/video/autonomous', {
      method: 'POST',
      body: JSON.stringify({
        campaignId: 'camp-1',
        niche: 'invalid_niche',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(422);
  });

  it('returns 404 when campaignId is not owned by the authenticated tenant (cross-tenant IDOR)', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'usr-attacker', email: 'a@example.com' } as never);
    mockFirst.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/v1/video/autonomous', {
      method: 'POST',
      body: JSON.stringify({
        campaignId: 'camp-victim-01',
        niche: 'saas_global',
        productName: 'DevFlow AI',
        productUrl: 'https://devflow.ai',
        productDescription: 'Automated CI/CD pipeline optimization with AI code reviews.',
        targetDurationSeconds: 15.0,
        affiliateBaseUrl: 'https://devflow.ai/ref',
        affiliateCode: 'CREATOR_VICTIM_01',
        asyncExecution: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(404);
    expect(mockBind).toHaveBeenCalledWith('camp-victim-01', 'usr-attacker');
    expect(inngest.send).not.toHaveBeenCalled();
  });

  it('executes synchronous synthesis successfully for owned campaign', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'usr-1', email: 'test@example.com' } as never);
    mockFirst.mockResolvedValue({ id: 'camp-saas-api-01' });

    const req = new NextRequest('http://localhost/api/v1/video/autonomous', {
      method: 'POST',
      body: JSON.stringify({
        campaignId: 'camp-saas-api-01',
        niche: 'saas_global',
        productName: 'DevFlow AI',
        productUrl: 'https://devflow.ai',
        productDescription: 'Automated CI/CD pipeline optimization with AI code reviews.',
        targetDurationSeconds: 15.0,
        affiliateBaseUrl: 'https://devflow.ai/ref',
        affiliateCode: 'CREATOR_SAAS_01',
        asyncExecution: false,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; mode: string; summary: { campaignId: string; manifest: unknown } };
    expect(json.success).toBe(true);
    expect(json.mode).toBe('SYNC_SYNTHESIZED');
    expect(json.summary.campaignId).toBe('camp-saas-api-01');
    expect(json.summary.manifest).toBeDefined();
  });

  it('queues asynchronous inngest execution with bound userId and tenantId', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'usr-1', email: 'test@example.com' } as never);
    mockFirst.mockResolvedValue({ id: 'camp-crypto-async-02' });

    const req = new NextRequest('http://localhost/api/v1/video/autonomous', {
      method: 'POST',
      body: JSON.stringify({
        campaignId: 'camp-crypto-async-02',
        niche: 'crypto_global',
        productName: 'ApexDex Sniper',
        productUrl: 'https://apexdex.xyz',
        productDescription: 'Solana memecoin sniper bot with lightning speed execution.',
        targetDurationSeconds: 20.0,
        affiliateBaseUrl: 'https://apexdex.xyz/ref',
        affiliateCode: 'CREATOR_CRYPTO_02',
        asyncExecution: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(202);
    const json = (await res.json()) as { success: boolean; mode: string };
    expect(json.success).toBe(true);
    expect(json.mode).toBe('ASYNC_QUEUED');
    expect(inngest.send).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'autonomous.video.pipeline.requested',
        data: expect.objectContaining({
          campaignId: 'camp-crypto-async-02',
          userId: 'usr-1',
          tenantId: 'usr-1',
        }),
      }),
    );
  });
});
