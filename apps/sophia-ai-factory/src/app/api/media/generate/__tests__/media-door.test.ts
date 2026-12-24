/**
 * Door-closed, canonical tier allowlist, and customer-BYOK tests for /api/media/generate.
 *
 * Pins three security and billing invariants on POST /api/media/generate:
 * 1. Canonical paid-tier allowlist (`PREMIUM` / `ENTERPRISE` / `MASTER` as own
 *    properties on `TIER_RANK`), refusing `BASIC` and any non-canonical /
 *    prototype-key tier value with 403 `TIER_GATE`.
 * 2. Image generation stays refused with 403.
 * 3. Video and audio dispatch ONLY with the caller's stored `'muapi'` BYOK key
 *    (`{ fund: 'byok', apiKey }`), never spending `process.env.MUAPI_API_KEY`,
 *    and return an explicit accepted-but-persistence-pending response if D1 cannot
 *    persist after MuAPI has accepted the provider job.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { estimateMuApiCost } from '@/tree/clients/muapi-media-client';

// ─── Mocks (hoisted) ──────────────────────────────────────────────────────────

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: vi.fn(),
}));

const {
  mockSubmitMediaJob,
  mockResolveUserApiKey,
  mockGetD1,
  mockRun,
  mockReserveVideoSlot,
  mockReleaseVideoSlot,
  mockRequireOrgMembership,
  mockCreateMuApiSpendAuthorizer,
} = vi.hoisted(() => ({
  mockSubmitMediaJob: vi.fn(),
  mockResolveUserApiKey: vi.fn(),
  mockGetD1: vi.fn(),
  mockRun: vi.fn(),
  mockReserveVideoSlot: vi.fn(),
  mockReleaseVideoSlot: vi.fn(),
  mockRequireOrgMembership: vi.fn(),
  mockCreateMuApiSpendAuthorizer: vi.fn(),
}));

vi.mock('@/tree/byok/resolve-user-api-key', () => ({
  resolveUserApiKey: mockResolveUserApiKey,
}));

vi.mock('@/seed/db/org-membership', () => ({
  requireOrgMembership: mockRequireOrgMembership,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/tree/quota/video-quota', () => ({
  reserveVideoSlot: mockReserveVideoSlot,
  releaseVideoSlot: mockReleaseVideoSlot,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/tree/clients/muapi-media-client', () => ({
  submitMediaJob: mockSubmitMediaJob,
  estimateMuApiCost: vi.fn(async () => 0.24),
  createMuApiSpendAuthorizer: mockCreateMuApiSpendAuthorizer,
  SUPPORTED_MODELS: {
    image: ['flux-schnell', 'flux-dev', 'midjourney'],
    video: ['kling-3.0', 'seedance-2.0', 'veo3'],
    audio: ['suno-v4', 'mmaudio'],
  },
  isModelSupported: (type: string, model: string) => {
    const catalog: Record<string, string[]> = {
      image: ['flux-schnell', 'flux-dev', 'midjourney'],
      video: ['kling-3.0', 'seedance-2.0', 'veo3'],
      audio: ['suno-v4', 'mmaudio'],
    };
    return catalog[type]?.includes(model) ?? false;
  },
}));

import type { User } from '@/seed/db/client';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { POST, GET } from '../route';

const TEST_USER: User = {
  id: 'user-1',
  email: 'test@example.com',
} as User;

const IMAGE_MODELS = ['flux-schnell', 'flux-dev', 'midjourney'];

const ADVERSARIAL_NON_PAID_TIERS: Array<[string, unknown]> = [
  ['BASIC', 'BASIC'],
  ['undefined', undefined],
  ['null', null],
  ['empty string', ''],
  ['whitespace', '   '],
  ['lowercase premium', 'premium'],
  ['lowercase basic', 'basic'],
  ['unlisted FREE', 'FREE'],
  ['unlisted PRO', 'PRO'],
  ['unlisted STARTER', 'STARTER'],
  ['unlisted ADMIN', 'ADMIN'],
  ['trailing newline PREMIUM\\n', 'PREMIUM\n'],
  ['__proto__', '__proto__'],
  ['constructor', 'constructor'],
  ['toString', 'toString'],
  ['valueOf', 'valueOf'],
  ['hasOwnProperty', 'hasOwnProperty'],
  ['number 2', 2],
  ['boolean true', true],
  ['array ["PREMIUM"]', ['PREMIUM']],
  ['object with throwing toString', { toString: () => { throw new Error('boom'); } }],
];

function createRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/media/generate', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubHealthyD1() {
  mockRun.mockResolvedValue({ success: true, meta: { changes: 1 } });
  mockGetD1.mockResolvedValue({
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        run: mockRun,
      })),
    })),
  });
}

describe('POST /api/media/generate refuses image generation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(estimateMuApiCost).mockReset().mockResolvedValue(0.24);
    vi.stubEnv('MUAPI_API_KEY', 'operator_platform_secret_key');
    vi.mocked(getCurrentUser).mockResolvedValue(TEST_USER);
    vi.mocked(resolveUserTier).mockResolvedValue('PREMIUM');
    mockResolveUserApiKey.mockResolvedValue('customer_byok_muapi_key');
    mockRequireOrgMembership.mockResolvedValue({ authorized: true, orgId: 'test-org' });
    stubHealthyD1();
    mockSubmitMediaJob.mockResolvedValue({
      success: true,
      job: { id: 'job-1', status: 'pending', type: 'image', model: 'flux-schnell' },
    });
    mockCreateMuApiSpendAuthorizer.mockReturnValue(
      vi.fn(async () => ({ estimatedUpperBoundUsd: 0.24, reservedCapUsd: 0.24, expiresAt: Date.now() + 60000 })),
    );
  });

  describe.each(IMAGE_MODELS)('image model %s', (model) => {
    it('is refused for a PREMIUM session without resolving BYOK or dispatching to provider', async () => {
      const res = await POST(createRequest({ type: 'image', model, prompt: 'A sunset' }));
      const body = (await res.json()) as { error: string };

      expect(res.status).toBe(403);
      expect(body.error).toContain(model);
      expect(mockResolveUserApiKey).not.toHaveBeenCalled();
      expect(mockSubmitMediaJob).not.toHaveBeenCalled();
    });

    it('is refused for the highest tier too, so the refusal is not a tier gate', async () => {
      vi.mocked(resolveUserTier).mockResolvedValue('MASTER');

      const res = await POST(createRequest({ type: 'image', model, prompt: 'A sunset' }));

      expect(res.status).toBe(403);
      expect(mockSubmitMediaJob).not.toHaveBeenCalled();
    });
  });

  it('still refuses an image request that is not even in the catalog', async () => {
    const res = await POST(
      createRequest({ type: 'image', model: 'not-a-real-model', prompt: 'A sunset' }),
    );

    expect(res.status).toBe(403);
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('requires authentication before the image refusal, so an anonymous caller cannot probe the catalog', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const res = await POST(createRequest({ type: 'image', model: 'flux-schnell', prompt: 'A sunset' }));

    expect(res.status).toBe(401);
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it.each(ADVERSARIAL_NON_PAID_TIERS)(
    'refuses non-paid or non-canonical tier (%s) with 403 TIER_GATE before reading BYOK or provider',
    async (_label, tierValue) => {
      vi.mocked(resolveUserTier).mockResolvedValue(tierValue as never);

      const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }));
      const body = (await res.json()) as { error: string; code: string };

      expect(res.status).toBe(403);
      expect(body.code).toBe('TIER_GATE');
      expect(mockResolveUserApiKey).not.toHaveBeenCalled();
      expect(mockSubmitMediaJob).not.toHaveBeenCalled();
    },
  );
});

describe('POST /api/media/generate enforces customer BYOK and D1 persistence for video and audio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(estimateMuApiCost).mockReset().mockResolvedValue(0.24);
    vi.stubEnv('MUAPI_API_KEY', 'operator_platform_secret_key');
    vi.mocked(getCurrentUser).mockResolvedValue(TEST_USER);
    vi.mocked(resolveUserTier).mockResolvedValue('PREMIUM');
    mockResolveUserApiKey.mockResolvedValue('customer_byok_muapi_key');
    mockRequireOrgMembership.mockResolvedValue({ authorized: true, orgId: 'test-org' });
    stubHealthyD1();
    mockSubmitMediaJob.mockResolvedValue({
      success: true,
      job: { id: 'job-1', status: 'pending', type: 'video', model: 'kling-3.0' },
    });
    mockReserveVideoSlot.mockResolvedValue({ reserved: true, used: 1, limit: 30, resetAt: '2026-12-01T00:00:00.000Z' });
  });

  it('refuses with 422 NO_API_KEY when customer has no stored muapi BYOK key, even when MUAPI_API_KEY is set', async () => {
    mockResolveUserApiKey.mockResolvedValue(null);

    const res = await POST(
      createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave', duration: 5 }),
    );
    const body = (await res.json()) as { error: string; code: string };

    expect(res.status).toBe(422);
    expect(body.code).toBe('NO_API_KEY');
    expect(mockResolveUserApiKey).toHaveBeenCalledWith('user-1', 'muapi');
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('refuses with 422 NO_API_KEY when customer muapi BYOK key is whitespace-only', async () => {
    mockResolveUserApiKey.mockResolvedValue('   ');

    const res = await POST(
      createRequest({ type: 'audio', model: 'suno-v4', prompt: 'A calm song' }),
    );
    const body = (await res.json()) as { code: string };

    expect(res.status).toBe(422);
    expect(body.code).toBe('NO_API_KEY');
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('blocks absent authoritative price/grant before quota, DB or fetch', async () => {
    vi.mocked(estimateMuApiCost).mockResolvedValueOnce(undefined)
    const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'test' }))
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'COST_AUTHORIZATION_REQUIRED' })
    expect(mockGetD1).not.toHaveBeenCalled()
    expect(mockReserveVideoSlot).not.toHaveBeenCalled()
    expect(mockSubmitMediaJob).not.toHaveBeenCalled()
  })

  it('does not treat client-supplied price/approval as spending authorization', async () => {
    vi.mocked(estimateMuApiCost).mockResolvedValueOnce(undefined)
    const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'test', approved: true, price: 0 }))
    expect(res.status).toBe(403)
    expect(mockSubmitMediaJob).not.toHaveBeenCalled()
    expect(mockReserveVideoSlot).not.toHaveBeenCalled()
  })

  it('releases reserved video slot and returns 403 when submitMediaJob enforces fail-closed spend authorization', async () => {
    vi.mocked(estimateMuApiCost).mockResolvedValueOnce(0.6)
    mockSubmitMediaJob.mockResolvedValueOnce({
      success: false,
      code: 'COST_AUTHORIZATION_REQUIRED',
      error: 'MuAPI submission blocked: trusted pricing and spending authorization required',
    })

    const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave', duration: 5 }))
    const body = (await res.json()) as { code: string }

    expect(res.status).toBe(403)
    expect(body.code).toBe('COST_AUTHORIZATION_REQUIRED')
    expect(mockReleaseVideoSlot).toHaveBeenCalledWith('user-1')
  })

  it('fails closed with 500 DB_ERROR before spending customer BYOK when D1 is unavailable', async () => {
    mockGetD1.mockResolvedValue(null);

    const res = await POST(
      createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }),
    );
    const body = (await res.json()) as { code: string };

    expect(res.status).toBe(500);
    expect(body.code).toBe('DB_ERROR');
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('returns the accepted job ID when media_jobs insert reports failure', async () => {
    mockRun.mockResolvedValueOnce({ success: false });

    const res = await POST(
      createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }),
    );
    const body = (await res.json()) as { code: string; jobId: string; status: string };

    expect(res.status).toBe(202);
    expect(body).toMatchObject({
      code: 'JOB_ACCEPTED_PERSISTENCE_PENDING',
      jobId: 'job-1',
      status: 'pending',
    });
    expect(mockReleaseVideoSlot).not.toHaveBeenCalled();
  });

  it('returns the accepted job ID when media_jobs insert throws', async () => {
    mockRun.mockRejectedValueOnce(new Error('D1 write error'));

    const res = await POST(
      createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }),
    );
    const body = (await res.json()) as { code: string; jobId: string; status: string };

    expect(res.status).toBe(202);
    expect(body).toMatchObject({
      code: 'JOB_ACCEPTED_PERSISTENCE_PENDING',
      jobId: 'job-1',
      status: 'pending',
    });
    expect(mockReleaseVideoSlot).not.toHaveBeenCalled();
  });

  it('returns 429 without dispatching when the shared video quota is exhausted', async () => {
    mockReserveVideoSlot.mockResolvedValueOnce({
      reserved: false,
      used: 30,
      limit: 30,
      resetAt: '2026-12-01T00:00:00.000Z',
    });

    const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }));
    const body = (await res.json()) as { code: string; used: number; limit: number };

    expect(res.status).toBe(429);
    expect(body).toMatchObject({ code: 'QUOTA_EXCEEDED', used: 30, limit: 30 });
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('releases a reserved video slot when MuAPI rejects the job', async () => {
    mockSubmitMediaJob.mockResolvedValueOnce({ success: false, error: 'upstream rejected' });

    const res = await POST(createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }));

    expect(res.status).toBe(502);
    expect(mockReserveVideoSlot).toHaveBeenCalledWith('user-1', 'PREMIUM');
    expect(mockReleaseVideoSlot).toHaveBeenCalledWith('user-1');
  });

  it('dispatches a supported video model with { fund: "byok", apiKey } across all canonical paid tiers', async () => {
    for (const paidTier of ['PREMIUM', 'ENTERPRISE', 'MASTER'] as const) {
      vi.mocked(resolveUserTier).mockResolvedValueOnce(paidTier);

      const res = await POST(
        createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave', duration: 5 }),
      );
      const body = (await res.json()) as { jobId: string };

      expect(res.status).toBe(200);
      expect(body.jobId).toBe('job-1');
    }

    expect(mockSubmitMediaJob).toHaveBeenCalledTimes(3);
    expect(mockSubmitMediaJob).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'video', model: 'kling-3.0', prompt: 'A wave', duration: 5 }),
      { fund: 'byok', apiKey: 'customer_byok_muapi_key' },
      expect.any(Function),
    );
  });

  it('dispatches a supported audio model with { fund: "byok", apiKey }', async () => {
    mockSubmitMediaJob.mockResolvedValue({
      success: true,
      job: { id: 'job-2', status: 'pending', type: 'audio', model: 'suno-v4' },
    });

    const res = await POST(createRequest({ type: 'audio', model: 'suno-v4', prompt: 'A calm song' }));

    expect(res.status).toBe(200);
    expect(mockSubmitMediaJob).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'audio', model: 'suno-v4', prompt: 'A calm song' }),
      { fund: 'byok', apiKey: 'customer_byok_muapi_key' },
      expect.any(Function),
    );
  });

  it('still rejects a model the provider does not carry', async () => {
    const res = await POST(
      createRequest({ type: 'video', model: 'kling-99-ultra', prompt: 'A wave' }),
    );

    expect(res.status).toBe(400);
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('returns 400 Invalid JSON body on malformed JSON instead of leaking a 500 SyntaxError', async () => {
    const badReq = new NextRequest('http://localhost/api/media/generate', {
      method: 'POST',
      body: '{not-json',
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await POST(badReq);
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(body.error).toBe('Invalid JSON body');
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('retries transient SQLITE_BUSY on media_jobs insert and succeeds without losing customer BYOK job', async () => {
    mockRun
      .mockRejectedValueOnce(new Error('SQLITE_BUSY: database is locked'))
      .mockResolvedValueOnce({ success: true });

    const res = await POST(
      createRequest({ type: 'video', model: 'kling-3.0', prompt: 'A wave' }),
    );
    const body = (await res.json()) as { jobId: string };

    expect(res.status).toBe(200);
    expect(body.jobId).toBe('job-1');
    expect(mockRun).toHaveBeenCalledTimes(2);
  });

  it('rejects non-HTTPS imageUrl in request validation with 400', async () => {
    const res = await POST(
      createRequest({
        type: 'video',
        model: 'kling-3.0',
        prompt: 'A wave',
        imageUrl: 'http://insecure.example.com/ref.png',
      }),
    );

    expect(res.status).toBe(400);
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });
});

describe('GET /api/media/generate no longer advertises image models', () => {
  it('lists video and audio models only', async () => {
    const res = await GET();
    const body = (await res.json()) as { models: Record<string, unknown>; image: string };

    expect(body.models.image).toBeUndefined();
    expect(body.models.video).toContain('kling-3.0');
    expect(body.models.audio).toContain('suno-v4');
    expect(body.image).toContain('/api/v1/creative-studio/images/generate');
  });
});
