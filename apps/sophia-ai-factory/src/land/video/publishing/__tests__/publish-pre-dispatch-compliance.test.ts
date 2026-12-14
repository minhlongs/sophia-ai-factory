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

import {
  assertUniqueMediaHashForChannel,
  revalidateBeforeProviderDispatch,
} from '../publish-pre-dispatch-guard';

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

  it('blocks cross-channel duplicate MP4 hash within cooldown window', async () => {
    const nowSec = 1_750_000_000;
    const { db, updateEq } = makeMockDb({
      id: 'job-dup-1',
      video_id: 'vid-dup',
      channel_id: 'ch_tiktok_b',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Productivity SaaS Tips',
      description: 'Clean workflow tutorial',
      claim_token: 'tok-dup',
    });

    const outcome = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-dup-1',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-dup',
      nowSec,
      mp4Sha256: 'ABCDEF123456',
      recentMediaDispatches: [
        {
          mp4Sha256: 'abcdef123456',
          channelId: 'ch_tiktok_a',
          tenantId: 't1',
          publishedAtSec: nowSec - 3600,
        },
      ],
    });

    expect(outcome).toEqual({
      kind: 'stop',
      error: 'DUPLICATE_MEDIA_HASH_CROSS_CHANNEL:ch_tiktok_a',
    });
    expect(updateEq).toHaveBeenCalledWith('id', 'job-dup-1');
  });

  it('isolates MP4 hash history by tenantId so another tenant cannot block or leak channel IDs', async () => {
    const nowSec = 1_750_000_000;
    const { db } = makeMockDb({
      id: 'job-tenant-iso',
      video_id: 'vid-iso',
      channel_id: 'ch_t1_main',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Productivity SaaS Tips',
      description: 'Clean workflow tutorial',
      claim_token: 'tok-iso',
    });

    const outcome = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-tenant-iso',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-iso',
      nowSec,
      mp4Sha256: 'abcdef123456',
      recentMediaDispatches: [
        {
          mp4Sha256: 'abcdef123456',
          channelId: 'ch_other_tenant_secret',
          tenantId: 't2',
          publishedAtSec: nowSec - 60,
        },
      ],
    });

    expect(outcome.kind).toBe('proceed');
  });

  it('validates non-finite nowSec and fails closed on non-finite publishedAtSec', () => {
    const nanPublished = assertUniqueMediaHashForChannel({
      mp4Sha256: 'abcdef123456',
      channelId: 'ch_tiktok_b',
      tenantId: 't1',
      nowSec: Number.NaN,
      cooldownSec: 3600,
      recentDispatches: [
        {
          mp4Sha256: 'abcdef123456',
          channelId: 'ch_tiktok_a',
          tenantId: 't1',
          publishedAtSec: Number.NaN,
        },
      ],
    });

    expect(nanPublished).toEqual({
      allowed: false,
      reason: 'DUPLICATE_MEDIA_HASH_CROSS_CHANNEL',
      conflictingChannelId: 'ch_tiktok_a',
      conflictingPublishedAtSec: Number.NaN,
      cooldownRemainingSec: 3600,
    });
  });

  it('allows duplicate MP4 hash when explicitly overridden or after cooldown expires', async () => {
    const nowSec = 1_750_000_000;
    const { db } = makeMockDb({
      id: 'job-dup-2',
      video_id: 'vid-dup-2',
      channel_id: 'ch_tiktok_b',
      status: 'uploading',
      privacy_status: 'private',
      title: 'Productivity SaaS Tips',
      description: 'Clean workflow tutorial',
      claim_token: 'tok-dup-2',
    });

    const overridden = await revalidateBeforeProviderDispatch({
      db: db as never,
      jobId: 'job-dup-2',
      tenantId: 't1',
      approvedVideoUrl: 'https://cdn.sophia.test/v1.mp4',
      executionToken: 'tok-dup-2',
      nowSec,
      mp4Sha256: 'abcdef123456',
      recentMediaDispatches: [
        {
          mp4Sha256: 'abcdef123456',
          channelId: 'ch_tiktok_a',
          tenantId: 't1',
          publishedAtSec: nowSec - 3600,
        },
      ],
      allowDuplicateHashOverride: true,
    });
    expect(overridden.kind).toBe('proceed');

    const expired = assertUniqueMediaHashForChannel({
      mp4Sha256: 'abcdef123456',
      channelId: 'ch_tiktok_b',
      nowSec,
      cooldownSec: 3600,
      recentDispatches: [
        { mp4Sha256: 'abcdef123456', channelId: 'ch_tiktok_a', publishedAtSec: nowSec - 3600 },
      ],
    });
    expect(expired).toEqual({ allowed: true });

    const sameChannel = assertUniqueMediaHashForChannel({
      mp4Sha256: 'abcdef123456',
      channelId: 'ch_tiktok_a',
      nowSec,
      recentDispatches: [
        { mp4Sha256: 'abcdef123456', channelId: 'ch_tiktok_a', publishedAtSec: nowSec - 60 },
      ],
    });
    expect(sameChannel).toEqual({ allowed: true });
  });
});
