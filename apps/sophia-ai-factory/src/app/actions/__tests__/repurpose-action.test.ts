import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockCreateRepurposeJob = vi.fn();
const mockGetRepurposeJob = vi.fn();
const mockListRepurposeJobs = vi.fn();
const mockGetRepurposeClips = vi.fn();
const mockInngestSend = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/db/repositories/repurpose-jobs-repo', () => ({
  createRepurposeJob: (input: unknown) => mockCreateRepurposeJob(input),
  getRepurposeJob: (id: string) => mockGetRepurposeJob(id),
  listRepurposeJobs: (userId: string) => mockListRepurposeJobs(userId),
  getRepurposeClips: (jobId: string) => mockGetRepurposeClips(jobId),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: (payload: unknown) => mockInngestSend(payload),
  },
}));

import {
  approveClipsAction,
  createRepurposeAction,
  getRepurposeJobAction,
  listRepurposeJobsAction,
} from '../repurpose-action';
import { GET as getRepurposeJobsRoute } from '@/app/api/repurpose/jobs/route';

describe('repurpose-action & /api/repurpose/jobs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user_1', email: 'alex@example.com' });
    mockGetD1.mockResolvedValue(null);
    mockCreateRepurposeJob.mockResolvedValue({
      id: 'job_abc123',
      user_id: 'user_1',
      source_video_id: 'vid_001',
      status: 'pending',
      clip_manifest: null,
      total_clips: 0,
      completed_clips: 0,
      created_at: '2026-12-23T00:00:00.000Z',
    });
    mockInngestSend.mockResolvedValue({ ids: ['evt_1'] });
  });

  it('rejects unauthenticated callers across all actions and API route', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    expect(await createRepurposeAction('vid_001')).toEqual({
      success: false,
      error: 'Not authenticated',
    });
    expect(await getRepurposeJobAction('job_1')).toEqual({
      success: false,
      error: 'Not authenticated',
    });
    expect(await listRepurposeJobsAction()).toEqual({
      success: false,
      error: 'Not authenticated',
    });
    expect(await approveClipsAction('job_1', ['clip_1'])).toEqual({
      success: false,
      error: 'Not authenticated',
    });

    const res = await getRepurposeJobsRoute(new Request('https://app.example.com/api/repurpose/jobs'));
    expect(res.status).toBe(401);
  });

  it('preserves backward-compatible plain string workspace video ID and resolves video_url from D1', async () => {
    mockGetD1.mockResolvedValue({
      prepare: () => ({
        bind: () => ({
          first: async () => ({
            video_url: 'https://cdn.example.com/videos/demo-16x9.mp4',
            r2_key: 'videos/demo-16x9.mp4',
          }),
        }),
      }),
    });

    const result = await createRepurposeAction('vid_001');
    expect(result).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    expect(mockCreateRepurposeJob).toHaveBeenCalledWith({
      userId: 'user_1',
      sourceVideoId: 'vid_001',
    });
    expect(mockInngestSend).toHaveBeenCalledWith({
      name: 'repurpose/analyze.requested',
      data: {
        jobId: 'job_abc123',
        userId: 'user_1',
        videoUrl: 'https://cdn.example.com/videos/demo-16x9.mp4',
        transcript: [],
      },
    });
  });

  it('falls back cleanly when D1 videos table is unavailable during workspace video ID lookup', async () => {
    mockGetD1.mockResolvedValue({
      prepare: () => {
        throw new Error('no such table: videos');
      },
    });

    const result = await createRepurposeAction('vid_legacy');
    expect(result).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    expect(mockInngestSend).toHaveBeenCalledWith({
      name: 'repurpose/analyze.requested',
      data: {
        jobId: 'job_abc123',
        userId: 'user_1',
        videoUrl: '',
        transcript: [],
      },
    });
  });

  it('blocks SSRF / loopback / cloud metadata / non-HTTPS URLs before creating any job', async () => {
    const loopback = await createRepurposeAction('http://127.0.0.1/internal.mp4');
    expect(loopback.success).toBe(false);
    if (!loopback.success) expect(loopback.error).toContain('SSRF_BLOCKED');

    const metadata = await createRepurposeAction({
      sourceVideoId: 'vid_meta',
      videoUrl: 'http://169.254.169.254/latest/meta-data/',
    });
    expect(metadata.success).toBe(false);
    if (!metadata.success) expect(metadata.error).toContain('SSRF_BLOCKED');

    const privateHttps = await createRepurposeAction('https://10.0.0.5/secret.mp4');
    expect(privateHttps.success).toBe(false);
    if (!privateHttps.success) expect(privateHttps.error).toContain('SSRF_BLOCKED');

    expect(mockCreateRepurposeJob).not.toHaveBeenCalled();
    expect(mockInngestSend).not.toHaveBeenCalled();
  });

  it('fails closed when explicit videoUrl is paired with an unowned workspace sourceVideoId', async () => {
    mockGetD1.mockResolvedValue({
      prepare: () => ({
        bind: () => ({
          first: async () => null,
        }),
      }),
    });

    const result = await createRepurposeAction({
      sourceVideoId: 'vid_foreign_victim',
      videoUrl: 'https://cdn.example.com/public.mp4',
    });
    expect(result).toEqual({ success: false, error: 'Source video not found' });
    expect(mockCreateRepurposeJob).not.toHaveBeenCalled();
    expect(mockInngestSend).not.toHaveBeenCalled();
  });

  it('accepts public HTTPS URL and parses timestamped and plain transcript lines', async () => {
    const timestamped = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo.mp4',
      transcriptText: '[00:00] Hook intro line\n[00:05] Proof screen demo walkthrough',
    });
    expect(timestamped).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    expect(mockInngestSend).toHaveBeenCalledWith({
      name: 'repurpose/analyze.requested',
      data: {
        jobId: 'job_abc123',
        userId: 'user_1',
        videoUrl: 'https://cdn.example.com/demo.mp4',
        transcript: [
          { text: 'Hook intro line', start_ms: 0, end_ms: 5000 },
          { text: 'Proof screen demo walkthrough', start_ms: 5000, end_ms: 6600 },
        ],
      },
    });

    mockInngestSend.mockClear();
    const plain = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-2.mp4',
      transcriptText: 'First five words right here\nSecond line with proof',
    });
    expect(plain.success).toBe(true);
    const sent = mockInngestSend.mock.calls[0][0] as {
      data: { transcript: Array<{ text: string; start_ms: number; end_ms: number }> };
    };
    expect(sent.data.transcript).toEqual([
      { text: 'First five words right here', start_ms: 0, end_ms: 2000 },
      { text: 'Second line with proof', start_ms: 2000, end_ms: 3600 },
    ]);
  });

  it('enforces ownership on getRepurposeJobAction and approveClipsAction and forwards resolved videoUrl', async () => {
    mockGetRepurposeJob.mockResolvedValue({
      id: 'job_other',
      user_id: 'user_other',
      source_video_id: 'https://cdn.example.com/other.mp4',
      status: 'clips_ready',
      clip_manifest: null,
      total_clips: 1,
      completed_clips: 0,
      created_at: '2026-12-23T00:00:00.000Z',
    });

    expect(await getRepurposeJobAction('job_other')).toEqual({
      success: false,
      error: 'Job not found',
    });
    expect(await approveClipsAction('job_other', ['clip_1'])).toEqual({
      success: false,
      error: 'Job not found',
    });

    mockGetRepurposeJob.mockResolvedValue({
      id: 'job_owned',
      user_id: 'user_1',
      source_video_id: 'https://cdn.example.com/owned.mp4',
      status: 'clips_ready',
      clip_manifest: null,
      total_clips: 2,
      completed_clips: 0,
      created_at: '2026-12-23T00:00:00.000Z',
    });
    mockGetRepurposeClips.mockResolvedValue([
      {
        id: 'clip_1',
        job_id: 'job_owned',
        clip_index: 0,
        start_ms: 1000,
        end_ms: 16000,
        score: 92,
        title: 'Hook 1',
        status: 'pending',
        output_video_id: null,
        created_at: '2026-12-23T00:00:00.000Z',
      },
      {
        id: 'clip_2',
        job_id: 'job_owned',
        clip_index: 1,
        start_ms: 20000,
        end_ms: 38000,
        score: 85,
        title: 'Hook 2',
        status: 'pending',
        output_video_id: null,
        created_at: '2026-12-23T00:00:00.000Z',
      },
    ]);

    const approved = await approveClipsAction('job_owned', ['clip_1']);
    expect(approved).toEqual({ success: true, data: { approved: 1 } });
    expect(mockInngestSend).toHaveBeenCalledWith({
      name: 'repurpose/clip.generate',
      data: {
        clipId: 'clip_1',
        jobId: 'job_owned',
        videoUrl: 'https://cdn.example.com/owned.mp4',
        startMs: 1000,
        endMs: 16000,
        userId: 'user_1',
      },
    });
  });

  it('GET /api/repurpose/jobs returns { jobs } normally and { job, clips } when ?jobId= is owned (404 otherwise)', async () => {
    const ownedJob = {
      id: 'job_owned',
      user_id: 'user_1',
      source_video_id: 'https://cdn.example.com/owned.mp4',
      status: 'clips_ready',
      clip_manifest: null,
      total_clips: 1,
      completed_clips: 0,
      created_at: '2026-12-23T00:00:00.000Z',
    };
    const ownedClips = [
      {
        id: 'clip_1',
        job_id: 'job_owned',
        clip_index: 0,
        start_ms: 0,
        end_ms: 15000,
        score: 94,
        title: 'Best Moment',
        status: 'pending',
        output_video_id: null,
        created_at: '2026-12-23T00:00:00.000Z',
      },
    ];
    mockListRepurposeJobs.mockResolvedValue([ownedJob]);
    mockGetRepurposeJob.mockResolvedValue(ownedJob);
    mockGetRepurposeClips.mockResolvedValue(ownedClips);

    const listRes = await getRepurposeJobsRoute(
      new Request('https://app.example.com/api/repurpose/jobs'),
    );
    expect(listRes.status).toBe(200);
    expect(await listRes.json()).toEqual({ jobs: [ownedJob] });

    const detailRes = await getRepurposeJobsRoute(
      new Request('https://app.example.com/api/repurpose/jobs?jobId=job_owned'),
    );
    expect(detailRes.status).toBe(200);
    expect(await detailRes.json()).toEqual({ job: ownedJob, clips: ownedClips });

    mockGetRepurposeJob.mockResolvedValue({ ...ownedJob, user_id: 'someone_else' });
    const forbiddenRes = await getRepurposeJobsRoute(
      new Request('https://app.example.com/api/repurpose/jobs?jobId=job_owned'),
    );
    expect(forbiddenRes.status).toBe(404);
  });

  it('sanitizes and forwards ClipAnything clipPrompt, targetDurationRangeSec, and stripDeadAir', async () => {
    const noisyPrompt = `  Cắt\tđúng\nđoạn\u0007 demo bảng giá VOICE22 ${'x'.repeat(260)}  `;
    const result = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-pricing.mp4',
      clipPrompt: noisyPrompt,
      targetDurationRangeSec: { min: 4, max: 140 },
      stripDeadAir: true,
    });

    expect(result).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    expect(mockInngestSend).toHaveBeenCalledTimes(1);
    const sent = mockInngestSend.mock.calls[0][0] as {
      name: string;
      data: {
        clipPrompt?: string;
        targetDurationRangeSec?: { min: number; max: number };
        stripDeadAir?: boolean;
      };
    };
    expect(sent.name).toBe('repurpose/analyze.requested');
    expect(sent.data.clipPrompt).toBeDefined();
    expect(sent.data.clipPrompt!.length).toBeLessThanOrEqual(240);
    expect(sent.data.clipPrompt).toContain('Cắt đúng đoạn demo bảng giá VOICE22');
    expect(sent.data.targetDurationRangeSec).toEqual({ min: 10, max: 90 });
    expect(sent.data.stripDeadAir).toBe(true);
  });

  it('clamps targetDurationRangeSec max floor above min + 4 and omits empty/control-only clipPrompt', async () => {
    const result = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-range.mp4',
      clipPrompt: ' \n\t\u0000 ',
      targetDurationRangeSec: { min: 40, max: 41 },
      stripDeadAir: false,
    });

    expect(result).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    const sent = mockInngestSend.mock.calls[0][0] as {
      data: Record<string, unknown>;
    };
    expect(sent.data.clipPrompt).toBeUndefined();
    expect(sent.data.targetDurationRangeSec).toEqual({ min: 40, max: 44 });
    expect(sent.data.stripDeadAir).toBe(false);
  });

  it('handles non-finite targetDurationRangeSec values gracefully without breaking legacy callers', async () => {
    const bothNaN = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-nan.mp4',
      targetDurationRangeSec: { min: Number.NaN, max: Number.POSITIVE_INFINITY },
    });
    expect(bothNaN).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    const sent1 = mockInngestSend.mock.calls[0][0] as { data: Record<string, unknown> };
    expect(sent1.data.targetDurationRangeSec).toBeUndefined();

    mockInngestSend.mockClear();
    const partialNaN = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-partial.mp4',
      targetDurationRangeSec: { min: Number.NaN, max: 25 },
    });
    expect(partialNaN).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    const sent2 = mockInngestSend.mock.calls[0][0] as {
      data: { targetDurationRangeSec?: { min: number; max: number } };
    };
    expect(sent2.data.targetDurationRangeSec).toEqual({ min: 15, max: 25 });

    mockInngestSend.mockClear();
    const minOnly = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-min-only.mp4',
      targetDurationRangeSec: { min: 20, max: Number.NaN },
      clipPrompt: `Promo\u007F🔥${'a'.repeat(238)}🚀tail`,
    });
    expect(minOnly).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    const sent3 = mockInngestSend.mock.calls[0][0] as {
      data: { clipPrompt?: string; targetDurationRangeSec?: { min: number; max: number } };
    };
    expect(sent3.data.targetDurationRangeSec).toEqual({ min: 20, max: 30 });
    expect(Array.from(sent3.data.clipPrompt ?? '').length).toBeLessThanOrEqual(240);
    expect(sent3.data.clipPrompt).not.toContain('\u007F');

    mockInngestSend.mockClear();
    const coercedNulls = await createRepurposeAction({
      sourceVideoId: 'https://cdn.example.com/demo-null-range.mp4',
      targetDurationRangeSec: {
        min: null as unknown as number,
        max: '' as unknown as number,
      },
    });
    expect(coercedNulls).toEqual({ success: true, data: { jobId: 'job_abc123' } });
    const sent4 = mockInngestSend.mock.calls[0][0] as { data: Record<string, unknown> };
    expect(sent4.data.targetDurationRangeSec).toBeUndefined();
  });
});
