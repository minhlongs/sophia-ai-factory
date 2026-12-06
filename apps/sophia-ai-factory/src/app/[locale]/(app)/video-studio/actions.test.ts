import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: vi.fn(),
}));
vi.mock('@/tree/byok/resolve-user-api-key', () => ({
  resolveUserApiKey: vi.fn(),
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
}));
vi.mock('@/tree/clients/muapi-media-client', () => ({
  estimateMuApiCost: vi.fn(),
  submitMediaJob: vi.fn(),
  createMuApiSpendAuthorizer: vi.fn(),
}));

import { getVideoStudioUserContext, estimateVideoCost, submitVideoGeneration } from './actions';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import { createServerClient } from '@/seed/db/client';
import { estimateMuApiCost, submitMediaJob, createMuApiSpendAuthorizer, type MediaJob } from '@/tree/clients/muapi-media-client';

const mockGetCurrentUser = vi.mocked(getCurrentUser);
const mockResolveUserTier = vi.mocked(resolveUserTier);
const mockResolveUserApiKey = vi.mocked(resolveUserApiKey);
const mockCreateServerClient = vi.mocked(createServerClient);
const mockEstimateMuApiCost = vi.mocked(estimateMuApiCost);
const mockSubmitMediaJob = vi.mocked(submitMediaJob);
const mockCreateMuApiSpendAuthorizer = vi.mocked(createMuApiSpendAuthorizer);

const request = {
  type: 'video' as const,
  model: 'kling-3.0',
  prompt: 'A test video prompt',
  duration: 5,
  aspectRatio: '16:9' as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockResolveUserApiKey.mockResolvedValue('sk-byok-test-key');
});

describe('getVideoStudioUserContext', () => {
  it('returns default context when user is not authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const result = await getVideoStudioUserContext();

    expect(result).toEqual({
      userId: '',
      email: undefined,
      tier: 'BASIC',
      isPaidTier: false,
      hasMuApiKey: false,
    });
    expect(mockResolveUserTier).not.toHaveBeenCalled();
  });

  it('returns resolved context for authenticated paid user with key', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
    } as never);
    mockResolveUserTier.mockResolvedValue('PREMIUM');
    mockResolveUserApiKey.mockResolvedValue('sk-byok-present');

    const result = await getVideoStudioUserContext();

    expect(result).toEqual({
      userId: 'user-1',
      email: 'user@example.com',
      tier: 'PREMIUM',
      isPaidTier: true,
      hasMuApiKey: true,
    });
  });

  it('returns BASIC tier context when resolveUserTier returns BASIC', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1', email: 'user@example.com' } as never);
    mockResolveUserTier.mockResolvedValue('BASIC');
    mockResolveUserApiKey.mockResolvedValue(null);

    const result = await getVideoStudioUserContext();

    expect(result.tier).toBe('BASIC');
    expect(result.isPaidTier).toBe(false);
    expect(result.hasMuApiKey).toBe(false);
  });

  it('treats whitespace-only key as missing', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1', email: 'user@example.com' } as never);
    mockResolveUserTier.mockResolvedValue('PREMIUM');
    mockResolveUserApiKey.mockResolvedValue('   \t\n  ');

    const result = await getVideoStudioUserContext();

    expect(result.hasMuApiKey).toBe(false);
    expect(result.isPaidTier).toBe(true);
  });
});

describe('estimateVideoCost', () => {
  it('returns authorized estimate when pricing is available', async () => {
    mockEstimateMuApiCost.mockResolvedValue(2.5);

    const result = await estimateVideoCost(request);

    expect(mockEstimateMuApiCost).toHaveBeenCalledWith('video', 'kling-3.0', 5, request);
    expect(result).toEqual({
      estimatedCostUsd: 2.5,
      authorized: true,
      reason: null,
    });
  });

  it('fails closed when estimateMuApiCost returns undefined', async () => {
    mockEstimateMuApiCost.mockResolvedValue(undefined);

    const result = await estimateVideoCost(request);

    expect(result).toEqual({
      estimatedCostUsd: null,
      authorized: false,
      reason: 'Trusted MuAPI pricing and spending authorization required',
    });
  });
});

describe('submitVideoGeneration', () => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const mockDb = { from } as never;

  beforeEach(() => {
    mockCreateServerClient.mockReturnValue(mockDb);
    mockGetCurrentUser.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
    } as never);
    mockResolveUserTier.mockResolvedValue('PREMIUM');
    mockEstimateMuApiCost.mockResolvedValue(2.5);
    mockCreateMuApiSpendAuthorizer.mockReturnValue(
      vi.fn().mockResolvedValue({
        estimatedUpperBoundUsd: 2.5,
        reservedCapUsd: 5,
        expiresAt: Date.now() + 60000,
      }),
    );
    mockSubmitMediaJob.mockResolvedValue({
      success: true,
      job: {
        id: 'job-123',
        status: 'pending' as const,
        type: 'video' as const,
        model: 'kling-3.0',
        createdAt: new Date().toISOString(),
      } as MediaJob,
    });
  });

  it('returns UNAUTHORIZED when user is not authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Unauthorized',
      code: 'UNAUTHORIZED',
    });
    expect(mockResolveUserTier).not.toHaveBeenCalled();
  });

  it('returns TIER_GATE for non-paid tier', async () => {
    mockResolveUserTier.mockResolvedValue('BASIC');

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Media generation requires PREMIUM or higher tier',
      code: 'TIER_GATE',
    });
  });

  it('returns NO_API_KEY when user has no MuAPI key', async () => {
    mockResolveUserApiKey.mockResolvedValue(null);

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'MuAPI API key not configured. Add your MuAPI key in Settings.',
      code: 'NO_API_KEY',
    });
  });

  it('returns COST_AUTHORIZATION_REQUIRED when cost estimate is undefined', async () => {
    mockEstimateMuApiCost.mockResolvedValue(undefined);

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Trusted MuAPI pricing and spending authorization required',
      code: 'COST_AUTHORIZATION_REQUIRED',
    });
    expect(mockSubmitMediaJob).not.toHaveBeenCalled();
  });

  it('returns ORG_MEMBERSHIP_REQUIRED when user has no organization', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Forbidden: user is not a member of any organization',
      code: 'ORG_MEMBERSHIP_REQUIRED',
    });
  });

  it('returns success with jobId and status on successful submission', async () => {
    maybeSingle.mockResolvedValue({
      data: { org_id: 'org-1', role: 'owner' },
      error: null,
    });

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: true,
      jobId: 'job-123',
      status: 'pending',
    });
    expect(mockSubmitMediaJob).toHaveBeenCalled();
    expect(mockCreateMuApiSpendAuthorizer).toHaveBeenCalledWith(
      'user-1',
      'org-1',
      expect.any(String),
      'muapi',
      expect.objectContaining({
        idempotencyKey: expect.stringContaining('media:generate:'),
        resolvePrice: expect.any(Function),
      }),
    );

    const configArg = mockCreateMuApiSpendAuthorizer.mock.calls[0]?.[4] as {
      resolvePrice?: (req: typeof request) => Promise<number | undefined>;
    };
    const resolvedPrice = await configArg.resolvePrice?.(request);
    expect(resolvedPrice).toBe(2.5);
  });

  it('returns COST_LIMIT_EXCEEDED when submitMediaJob returns that code', async () => {
    maybeSingle.mockResolvedValue({
      data: { org_id: 'org-1', role: 'owner' },
      error: null,
    });
    mockSubmitMediaJob.mockResolvedValue({
      success: false,
      error: 'Cost limit exceeded',
      code: 'COST_LIMIT_EXCEEDED',
    });

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Cost limit exceeded',
      code: 'COST_LIMIT_EXCEEDED',
    });
  });

  it('returns provider error for non-cost submission failures', async () => {
    maybeSingle.mockResolvedValue({
      data: { org_id: 'org-1', role: 'owner' },
      error: null,
    });
    mockSubmitMediaJob.mockResolvedValue({
      success: false,
      error: 'Provider unreachable',
      code: 'PROVIDER_ERROR',
    });

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Provider unreachable',
      code: 'PROVIDER_ERROR',
    });
  });

  it('returns INTERNAL_ERROR when submitMediaJob throws', async () => {
    maybeSingle.mockResolvedValue({
      data: { org_id: 'org-1', role: 'owner' },
      error: null,
    });
    mockSubmitMediaJob.mockRejectedValue(new Error('boom'));

    const result = await submitVideoGeneration(request);

    expect(result).toEqual({
      success: false,
      error: 'Internal server error',
      code: 'INTERNAL_ERROR',
    });
  });
});
