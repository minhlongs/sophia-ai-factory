import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePublishQueue } from '../use-publish-queue';
import type { PublishJob } from '../modules/types';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-token' }),
}));

const sampleJob: PublishJob = {
  id: 'job-1',
  videoId: 'vid-123456789',
  videoTitle: 'Launch Video',
  templateId: 1,
  templateName: 'Default Template',
  target: 'wa:84901234567',
  status: 'pending_approval',
  createdAt: 1700000000,
};

function makeJsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('usePublishQueue', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches publish queue on mount with videoId and campaignId filters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeJsonResponse({ jobs: [sampleJob], showApprovalBanner: true }),
    );
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      usePublishQueue('en', { videoId: ' vid-1 ', campaignId: ' camp-2 ' }),
    );

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/publish/queue?videoId=vid-1&campaignId=camp-2',
      { credentials: 'include' },
    );
    expect(result.current.jobs).toEqual([sampleJob]);
    expect(result.current.showApprovalBanner).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('fetches base queue URL when no filters are provided and handles empty response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeJsonResponse({}));
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('vi'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/publish/queue', { credentials: 'include' });
    expect(result.current.jobs).toEqual([]);
    expect(result.current.showApprovalBanner).toBe(false);
  });

  it('sets localized error message when fetchJobs fails with HTTP error or non-Error rejection', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({}, false, 500))
      .mockRejectedValueOnce('raw-network-failure');
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('vi'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.error).toBe('Không thể tải hàng đợi đăng bài');

    await act(async () => {
      await result.current.fetchJobs();
    });
    expect(result.current.error).toBe('Không thể tải hàng đợi đăng bài');
  });

  it('sets English fallback error when fetchJobs fails in en locale', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({}, false, 502))
      .mockRejectedValueOnce('unknown');
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('en'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.error).toBe('Failed to fetch publish queue');

    await act(async () => {
      await result.current.fetchJobs();
    });
    expect(result.current.error).toBe('Failed to load queue');
  });

  it('approves a job, sends CSRF header, refreshes queue, and resets approvingJobId', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ jobs: [sampleJob], showApprovalBanner: true }))
      .mockResolvedValueOnce(makeJsonResponse({ ok: true }))
      .mockResolvedValueOnce(
        makeJsonResponse({ jobs: [{ ...sampleJob, status: 'sent' }], showApprovalBanner: false }),
      );
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('en'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.handleApprove('job-1');
    });

    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/publish/approve', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': 'test-csrf-token' },
      body: JSON.stringify({ jobId: 'job-1' }),
    });
    expect(result.current.approvingJobId).toBeNull();
    expect(result.current.jobs[0].status).toBe('sent');
    expect(result.current.error).toBeNull();
  });

  it('handles approve failure with server error message and localized fallback', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ jobs: [sampleJob], showApprovalBanner: true }))
      .mockResolvedValueOnce(makeJsonResponse({ error: 'Approval denied' }, false, 403))
      .mockResolvedValueOnce(makeJsonResponse({}, false, 500))
      .mockRejectedValueOnce('boom');
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('vi'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.handleApprove('job-1');
    });
    expect(result.current.error).toBe('Approval denied');

    await act(async () => {
      await result.current.handleApprove('job-1');
    });
    expect(result.current.error).toBe('Phê duyệt thất bại');

    await act(async () => {
      await result.current.handleApprove('job-1');
    });
    expect(result.current.error).toBe('Phê duyệt thất bại');
    expect(result.current.approvingJobId).toBeNull();
  });

  it('retries a failed job and handles retry error branches', async () => {
    const failedJob: PublishJob = { ...sampleJob, status: 'failed' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ jobs: [failedJob], showApprovalBanner: false }))
      .mockResolvedValueOnce(makeJsonResponse({ ok: true }))
      .mockResolvedValueOnce(
        makeJsonResponse({ jobs: [{ ...failedJob, status: 'pending' }], showApprovalBanner: false }),
      )
      .mockResolvedValueOnce(makeJsonResponse({}, false, 500))
      .mockRejectedValueOnce('retry-err');
    global.fetch = fetchMock;

    const { result } = renderHook(() => usePublishQueue('en'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.handleRetry('job-1');
    });

    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/publish/retry', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': 'test-csrf-token' },
      body: JSON.stringify({ jobId: 'job-1' }),
    });
    expect(result.current.jobs[0].status).toBe('pending');
    expect(result.current.retryingJobId).toBeNull();

    await act(async () => {
      await result.current.handleRetry('job-1');
    });
    expect(result.current.error).toBe('Retry failed');

    await act(async () => {
      await result.current.handleRetry('job-1');
    });
    expect(result.current.error).toBe('Retry failed');
    expect(result.current.retryingJobId).toBeNull();
  });
});
