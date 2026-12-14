import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockKillSwitch, mockAdmission, mockCanonicalUrl } = vi.hoisted(() => ({
  mockKillSwitch: vi.fn(),
  mockAdmission: vi.fn(),
  mockCanonicalUrl: vi.fn(),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mockKillSwitch,
}));
vi.mock('@/tree/publishing/publishing-admission', () => ({
  evaluatePublishingAdmission: mockAdmission,
}));
vi.mock('@/land/video/storage/get-canonical-video-url', () => ({
  getCanonicalVideoUrl: mockCanonicalUrl,
}));

import { revalidateBeforeProviderDispatch } from '../publish-pre-dispatch-guard';

function makeMockDb(jobRow: Record<string, unknown>) {
  const updateEq = vi.fn().mockResolvedValue({ data: null, error: null });
  return {
    updateEq,
    db: {
      from: () => ({
        select: () => ({ eq: () => ({ single: vi.fn().mockResolvedValue({ data: jobRow, error: null }) }) }),
        update: () => ({ eq: updateEq }),
      }),
    },
  };
}

describe('revalidateBeforeProviderDispatch — direct publish compliance gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockKillSwitch.mockResolvedValue({ active: false, known: true });
    mockAdmission.mockResolvedValue({ allowed: true });
    mockCanonicalUrl.mockResolvedValue('https://cdn.sophia.test/v1.mp4');
  });

  it('blocks regulated crypto direct publish when jurisdiction is unknown', async () => {
    const { db, updateEq } = makeMockDb({
      id: 'job-crypto-1',
      video_id: 'vid-1',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Binance Futures Crypto Trading Guide',
      description: 'Sign up via https://sophia.test/api/r/abc123',
      claim_token: 'tok-1',
    });

    const outcome = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-crypto-1',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-1',
    });

    expect(outcome).toEqual({ kind: 'stop', error: 'COMPLIANCE_BLOCKED:jurisdiction_unknown' });
    expect(updateEq).toHaveBeenCalledWith('id', 'job-crypto-1');
  });

  it('allows regulated crypto direct publish when permitted jurisdiction is declared', async () => {
    const { db } = makeMockDb({
      id: 'job-crypto-2',
      video_id: 'vid-2',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Binance Crypto Guide',
      description: 'Check https://sophia.test/api/r/abc123',
      jurisdiction: 'US',
      claim_token: 'tok-2',
    });

    const outcome = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-crypto-2',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-2',
    });

    expect(outcome.kind).toBe('proceed');
  });

  it('allows non-regulated direct publish without jurisdiction', async () => {
    const { db } = makeMockDb({
      id: 'job-saas-1',
      video_id: 'vid-3',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Productivity SaaS Tips',
      description: 'Clean workflow tutorial',
      claim_token: 'tok-3',
    });

    const outcome = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-saas-1',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-3',
    });

    expect(outcome.kind).toBe('proceed');
  });
});
