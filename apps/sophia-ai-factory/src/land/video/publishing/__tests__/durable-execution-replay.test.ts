import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PublishingJob } from '@/seed/types';

const mockKillSwitch = vi.hoisted(() => vi.fn());
const mockQuiescence = vi.hoisted(() => vi.fn());
const mockGetCanonicalVideoUrl = vi.hoisted(() => vi.fn());
const mockGetPublishLedgerRecord = vi.hoisted(() => vi.fn());
const mockEvaluatePublishApprovalPolicy = vi.hoisted(() => vi.fn());

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: mockKillSwitch,
}));

vi.mock('@/tree/publishing/quiescence-store', () => ({
  getPublishingQuiescenceState: mockQuiescence,
}));

vi.mock('@/land/video/storage/get-canonical-video-url', () => ({
  getCanonicalVideoUrl: mockGetCanonicalVideoUrl,
}));

vi.mock('@/tree/publishing/approval', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/publishing/approval')>();
  return {
    ...actual,
    getPublishLedgerRecord: mockGetPublishLedgerRecord,
    evaluatePublishApprovalPolicy: mockEvaluatePublishApprovalPolicy,
  };
});

import { atomicClaimJob } from '../publish-claim';
import { revalidateBeforeProviderDispatch } from '../publish-pre-dispatch-guard';
import { finalizePublishResult } from '../publish-finalize';
import type { createServerClient } from '@/seed/db/client';
import type { Step } from '../publish-types';

function makeJob(overrides: Partial<PublishingJob> = {}): PublishingJob {
  return {
    id: 'job_1',
    tenant_id: 'tenant_1',
    video_id: 'vid_1',
    channel_id: 'ch_1',
    provider: 'youtube',
    status: 'uploading',
    caption: 'Test',
    hashtags_json: '[]',
    title: 'Test Title',
    product_link: null,
    privacy_status: 'public',
    scheduled_at: 1000,
    retry_count: 0,
    claim_token: 'run_abc',
    claimed_at: 1000,
    external_post_id: null,
    reconciliation_state: null,
    created_at: 1000,
    updated_at: 1000,
    ...overrides,
  };
}

function makeMockDb(jobRow: PublishingJob | null) {
  const updates: Array<Record<string, unknown>> = [];
  const upserts: Array<Record<string, unknown>> = [];
  const db = {
    from: vi.fn((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(async () => ({ data: table === 'publishing_jobs' ? jobRow : null })),
        })),
      })),
      update: vi.fn((payload: Record<string, unknown>) => {
        updates.push(payload);
        return { eq: vi.fn(async () => ({ error: null })) };
      }),
      upsert: vi.fn(async (payload: Record<string, unknown>) => {
        upserts.push(payload);
        return { error: null };
      }),
    })),
  };
  return { db: db as unknown as ReturnType<typeof createServerClient>, updates, upserts };
}

describe('durable execution ownership & replay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockKillSwitch.mockResolvedValue({ active: false, known: true });
    mockQuiescence.mockResolvedValue({ active: false, known: true });
    mockGetCanonicalVideoUrl.mockResolvedValue('https://cdn.example.com/v.mp4');
    mockGetPublishLedgerRecord.mockResolvedValue({ decision: 'approved', expiresAt: 9999999999 });
    mockEvaluatePublishApprovalPolicy.mockReturnValue({ outcome: 'allowed' });
  });

  it('atomicClaimJob uses re-entrant CAS when executionToken is provided', async () => {
    const run = vi.fn().mockResolvedValue({ meta: { changes: 1 } });
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    const db = { unwrap: () => ({ prepare }) } as unknown as ReturnType<typeof createServerClient>;

    const res = await atomicClaimJob(db, 'job_1', 'run_abc');
    expect(res).toEqual({ claimed: true, status: 'uploading' });
    expect(prepare).toHaveBeenCalledWith(expect.stringContaining('claim_token = ?2'));
    expect(bind).toHaveBeenCalledWith(expect.any(Number), 'run_abc', 'job_1');
  });

  it('revalidateBeforeProviderDispatch short-circuits with already_dispatched when external_post_id exists', async () => {
    const { db } = makeMockDb(makeJob({ external_post_id: 'yt_999' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'already_dispatched', externalPostId: 'yt_999' });
    expect(mockGetCanonicalVideoUrl).not.toHaveBeenCalled();
  });

  it('revalidateBeforeProviderDispatch stops when kill switch is active', async () => {
    mockKillSwitch.mockResolvedValue({ active: true, known: true });
    const { db, updates } = makeMockDb(makeJob());
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'KILL_SWITCH_ACTIVE' });
    expect(updates[0]).toMatchObject({ status: 'failed', claim_token: null });
  });

  it('revalidateBeforeProviderDispatch returns job to scheduled (not failed) when quiescence is active', async () => {
    mockQuiescence.mockResolvedValue({ active: true, known: true });
    const { db, updates } = makeMockDb(makeJob());
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'deferred', reason: 'PUBLISHING_QUIESCENCE_ACTIVE' });
    expect(updates).toEqual([{ status: 'scheduled', claim_token: null, claimed_at: null, dispatch_generation: 1 }]);
  });

  it('revalidateBeforeProviderDispatch fails closed to scheduled when quiescence state is unknown', async () => {
    mockQuiescence.mockResolvedValue({ active: false, known: false });
    const { db, updates } = makeMockDb(makeJob());
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'deferred', reason: 'PUBLISHING_QUIESCENCE_UNKNOWN' });
    expect(updates).toEqual([{ status: 'scheduled', claim_token: null, claimed_at: null, dispatch_generation: 1 }]);
  });

  it('revalidateBeforeProviderDispatch does not overwrite already_dispatched job when quiescence is active', async () => {
    mockQuiescence.mockResolvedValue({ active: true, known: true });
    const { db, updates } = makeMockDb(makeJob({ external_post_id: 'yt_already' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'already_dispatched', externalPostId: 'yt_already' });
    expect(updates).toEqual([]);
  });

  it('revalidateBeforeProviderDispatch does not overwrite job with lost claim ownership when quiescence is active', async () => {
    mockQuiescence.mockResolvedValue({ active: true, known: true });
    const { db, updates } = makeMockDb(makeJob({ claim_token: 'other_run' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
    expect(updates).toEqual([]);
  });

  it('revalidateBeforeProviderDispatch stops with CLAIM_OWNERSHIP_LOST when claim_token differs', async () => {
    const { db } = makeMockDb(makeJob({ claim_token: 'other_run' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
  });

  it('revalidateBeforeProviderDispatch stops with CLAIM_OWNERSHIP_LOST when claim_token is null and executionToken is present', async () => {
    const { db } = makeMockDb(makeJob({ claim_token: null }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
  });

  it('revalidateBeforeProviderDispatch stops with CLAIM_OWNERSHIP_LOST when executionToken is missing but row.claim_token is set', async () => {
    const { db } = makeMockDb(makeJob({ claim_token: 'run_abc' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
  });

  it('revalidateBeforeProviderDispatch stops when status is scheduled', async () => {
    const { db } = makeMockDb(makeJob({ status: 'scheduled' }));
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop' });
  });

  it('revalidateBeforeProviderDispatch stops with MEDIA_URL_CHANGED when canonical URL drifts', async () => {
    mockGetCanonicalVideoUrl.mockResolvedValue('https://cdn.example.com/other.mp4');
    const { db, updates } = makeMockDb(makeJob());
    const outcome = await revalidateBeforeProviderDispatch({
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      approvedVideoUrl: 'https://cdn.example.com/v.mp4',
      executionToken: 'run_abc',
      nowSec: 2000,
    });
    expect(outcome).toEqual({ kind: 'stop', error: 'MEDIA_URL_CHANGED' });
    expect(updates[0]).toMatchObject({ status: 'failed', error: 'MEDIA_URL_CHANGED' });
  });

  it('finalizePublishResult wraps writes in publish-finalize step and quarantines on timeout', async () => {
    const { db, updates, upserts } = makeMockDb(makeJob());
    const stepNames: string[] = [];
    const step: Step = {
      sleep: vi.fn(async () => {}),
      run: vi.fn(async (name, fn) => {
        stepNames.push(name);
        return fn();
      }),
    };

    await finalizePublishResult({
      step,
      db,
      jobId: 'job_1',
      tenantId: 'tenant_1',
      provider: 'youtube',
      externalPostId: 'yt_123',
      finalStatus: 'timeout',
      eventId: 'evt_1',
    });

    expect(stepNames).toEqual(['publish-finalize']);
    expect(updates[0]).toMatchObject({
      status: 'failed',
      reconciliation_state: 'reconciliation_required',
      claim_token: null,
    });
    expect(upserts).toHaveLength(0);
  });

  it('finalizePublishResult persists draft_pending_manual and live_private with downgradeWarning', async () => {
    const step: Step = {
      sleep: vi.fn(async () => {}),
      run: vi.fn(async (_name, fn) => fn()),
    };

    const draftDb = makeMockDb(makeJob({ provider: 'tiktok' }));
    await finalizePublishResult({
      step,
      db: draftDb.db,
      jobId: 'job_draft',
      tenantId: 'tenant_1',
      provider: 'tiktok',
      externalPostId: 'tt_inbox_99',
      finalStatus: 'draft_pending_manual',
      downgradeWarning: 'Delivered to Creator Inbox.',
    });
    expect(draftDb.updates[0]).toMatchObject({
      status: 'draft_pending_manual',
      error: 'Delivered to Creator Inbox.',
      claim_token: null,
    });

    const privDb = makeMockDb(makeJob({ provider: 'tiktok' }));
    await finalizePublishResult({
      step,
      db: privDb.db,
      jobId: 'job_priv',
      tenantId: 'tenant_1',
      provider: 'tiktok',
      externalPostId: 'tt_priv_99',
      finalStatus: 'live_private',
      downgradeWarning: 'Published with SELF_ONLY privacy.',
    });
    expect(privDb.updates[0]).toMatchObject({
      status: 'live_private',
      error: 'Published with SELF_ONLY privacy.',
      claim_token: null,
    });
  });
});
