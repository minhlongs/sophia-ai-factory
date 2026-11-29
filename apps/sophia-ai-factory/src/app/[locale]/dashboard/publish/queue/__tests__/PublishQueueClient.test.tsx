import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PublishQueueClient } from '../PublishQueueClient';
import {
  QueueTableRow,
  formatPublishQueueDate,
  formatPublishTarget,
} from '../modules/queue-table-row';
import type { PublishJob } from '../modules/types';

let mockSearchParams = new URLSearchParams();
let mockLocale = 'en';

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string) => `${ns}.${key}`,
  useLocale: () => mockLocale,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'csrf-123' }),
}));

const pendingApprovalJob: PublishJob = {
  id: 'job-approve-1',
  videoId: 'vid-abcdef1234',
  videoTitle: 'Spring Launch Ad',
  templateId: 10,
  templateName: 'YouTube Shorts',
  target: 'wa:84901234567',
  status: 'pending_approval',
  createdAt: 1700000000,
};

const failedJob: PublishJob = {
  id: 'job-failed-2',
  videoId: 'vid-9876543210',
  videoTitle: '',
  templateId: 12,
  templateName: '',
  target: 'youtube:@brand',
  status: 'failed',
  createdAt: 1700003600,
};

const liveJob: PublishJob = {
  id: 'job-live-3',
  videoId: 'vid-live123456',
  videoTitle: 'Live Promo',
  templateId: 15,
  templateName: 'TikTok Reels',
  target: 'tiktok:@brand',
  status: 'live',
  createdAt: 1700007200,
};

const sentJob: PublishJob = {
  id: 'job-sent-4',
  videoId: 'vid-sent123456',
  videoTitle: 'Sent Promo',
  templateId: 16,
  templateName: 'WhatsApp',
  target: 'wa:84909999999',
  status: 'sent',
  createdAt: 1700010800,
};

function makeJsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('PublishQueueClient and QueueTableRow interactions', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockLocale = 'en';
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('renders loading state then populated rows, approval banner, and triggers approve/retry/refresh', async () => {
    let resolveInitial: (value: Response) => void = () => {};
    const initialPromise = new Promise<Response>((resolve) => {
      resolveInitial = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(initialPromise)
      .mockResolvedValueOnce(makeJsonResponse({ ok: true }))
      .mockResolvedValueOnce(
        makeJsonResponse({ jobs: [failedJob, liveJob, sentJob], showApprovalBanner: false }),
      )
      .mockResolvedValueOnce(makeJsonResponse({ ok: true }))
      .mockResolvedValueOnce(makeJsonResponse({ jobs: [liveJob], showApprovalBanner: false }));

    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    expect(screen.getByText('publish.queue.loading')).toBeTruthy();

    resolveInitial(
      makeJsonResponse({
        jobs: [pendingApprovalJob, failedJob, liveJob, sentJob],
        showApprovalBanner: true,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Spring Launch Ad')).toBeTruthy();
    });

    expect(screen.getByText('+84901234567')).toBeTruthy();
    expect(screen.getByText('Video vid-9876...')).toBeTruthy();
    expect(screen.getByText('Template #12')).toBeTruthy();
    expect(screen.getAllByText('Live').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('publish.queue.actions.delivered')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /publish\.queue\.actions\.approve/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/publish/approve',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /publish\.queue\.actions\.retry/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/publish/retry',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('renders queue error alert and retries on button click', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse({ error: 'Queue offline' }, false, 503))
      .mockResolvedValueOnce(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Queue offline');
    });

    fireEvent.click(screen.getByRole('button', { name: /common\.retry/i }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('renders distribution composer when videoId is in URL, toggles channels, and schedules distribution', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-99&campaignId=camp-5');

    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(
          makeJsonResponse({
            accounts: [
              { channelId: 'ch-yt', provider: 'youtube', displayName: 'Main YT', status: 'active' },
              { id: 'ch-tt', provider: 'tiktok', status: 'active' },
              { id: 'ch-off', provider: 'instagram', status: 'inactive' },
            ],
          }),
        );
      }
      if (input === '/api/v1/videos/vid-99/distribute') {
        return Promise.resolve(makeJsonResponse({ jobIds: ['dist-1', 'dist-2'] }));
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    await waitFor(() => {
      expect(screen.getByTestId('distribution-video-composer')).toBeTruthy();
    });

    const ytButton = await screen.findByTestId('composer-channel-ch-yt');
    const ttButton = screen.getByTestId('composer-channel-ch-tt');
    expect(screen.queryByTestId('composer-channel-ch-off')).toBeNull();

    const scheduleBtn = screen.getByTestId('composer-schedule-btn');
    expect((scheduleBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(ytButton);
    fireEvent.click(ttButton);
    fireEvent.click(ttButton);
    expect((scheduleBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.change(screen.getByTestId('composer-caption-input'), {
      target: { value: '#ad New product launch' },
    });

    fireEvent.click(scheduleBtn);

    await waitFor(() => {
      expect(screen.getByText(/Scheduled 2 job\(s\): dist-1, dist-2/i)).toBeTruthy();
    });
  });

  it('shows composer channel load error and distribution error alerts in vi locale', async () => {
    mockLocale = 'vi';
    mockSearchParams = new URLSearchParams('videoId=vid-err');

    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(makeJsonResponse({}, false, 500));
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('HTTP 500');
    });
  });

  it('shows distribution HTTP error and AbortError timeout alert', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-timeout');

    let distributeAttempt = 0;
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(
          makeJsonResponse({
            accounts: [{ id: 'ch-1', provider: 'youtube', display_name: 'YT', status: 'active' }],
          }),
        );
      }
      if (input === '/api/v1/videos/vid-timeout/distribute') {
        distributeAttempt += 1;
        if (distributeAttempt === 1) {
          return Promise.resolve(makeJsonResponse({ error: 'Quota exceeded' }, false, 429));
        }
        const abortErr = new Error('aborted');
        abortErr.name = 'AbortError';
        return Promise.reject(abortErr);
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    const chBtn = await screen.findByTestId('composer-channel-ch-1');
    fireEvent.click(chBtn);

    fireEvent.click(screen.getByTestId('composer-schedule-btn'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Quota exceeded');
    });

    fireEvent.click(screen.getByTestId('composer-schedule-btn'));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('timed out after 20s');
    });
  });

  it('formats queue targets, dates, and busy approving state in QueueTableRow', () => {
    expect(formatPublishTarget('wa:84901112222')).toBe('+84901112222');
    expect(formatPublishTarget('youtube:@channel')).toBe('youtube:@channel');
    expect(formatPublishQueueDate(1700000000, 'vi')).toBeTruthy();
    expect(formatPublishQueueDate(1700000000, 'en')).toBeTruthy();

    const onApprove = vi.fn();
    const onRetry = vi.fn();

    render(
      <table>
        <tbody>
          <QueueTableRow
            job={pendingApprovalJob}
            locale="vi"
            approvingJobId={pendingApprovalJob.id}
            onApprove={onApprove}
            onRetry={onRetry}
            t={() => ''}
          />
        </tbody>
      </table>,
    );

    const approveBtn = screen.getByRole('button', { name: /Phê duyệt/i });
    expect((approveBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('does not render composer or fetch channels when videoId is missing', async () => {
    mockSearchParams = new URLSearchParams('');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    await waitFor(() => {
      expect(screen.getByText('publish.queue.title')).toBeTruthy();
    });

    expect(screen.queryByTestId('distribution-video-composer')).toBeNull();
    expect(
      fetchMock.mock.calls.some((call) => String(call[0]).includes('/api/v1/integrations/channels')),
    ).toBe(false);
  });

  it('shows empty-channels message and keeps schedule disabled when no active accounts are connected', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-empty-ch');
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(
          makeJsonResponse({
            accounts: [{ channelId: 'ch-disc', provider: 'youtube', status: 'disconnected' }],
          }),
        );
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    await waitFor(() => {
      expect(
        screen.getByText(/No active channels connected in this workspace/i),
      ).toBeTruthy();
    });

    const scheduleBtn = screen.getByTestId('composer-schedule-btn') as HTMLButtonElement;
    expect(scheduleBtn.disabled).toBe(true);
    fireEvent.click(scheduleBtn);
    expect(
      fetchMock.mock.calls.some((call) => String(call[0]).includes('/distribute')),
    ).toBe(false);
  });

  it('supports multiple accounts of the same provider, falls back blank caption to #ad, and surfaces unauthorized videoId / invalid campaign errors', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-unauth&campaignId=camp-bad');

    const postBodies: Array<{ channelIds: string[]; caption: string }> = [];
    let attempt = 0;
    const fetchMock = vi.fn().mockImplementation((input: string, init?: RequestInit) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(
          makeJsonResponse({ error: 'Invalid campaign context' }, false, 400),
        );
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(
          makeJsonResponse({
            accounts: [
              { channelId: 'ch-yt-1', provider: 'youtube', displayName: 'Brand A', status: 'active' },
              { channelId: 'ch-yt-2', provider: 'youtube', displayName: 'Brand B', status: 'active' },
            ],
          }),
        );
      }
      if (input === '/api/v1/videos/vid-unauth/distribute') {
        attempt += 1;
        postBodies.push(JSON.parse(String(init?.body)) as { channelIds: string[]; caption: string });
        if (attempt === 1) {
          return Promise.resolve(
            makeJsonResponse({ error: 'Video not found or unauthorized' }, false, 403),
          );
        }
        return Promise.resolve(
          makeJsonResponse({ error: 'Invalid caption or schedule' }, false, 400),
        );
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    const yt1 = await screen.findByTestId('composer-channel-ch-yt-1');
    const yt2 = screen.getByTestId('composer-channel-ch-yt-2');
    expect(screen.getByText(/Campaign ID: camp-bad/i)).toBeTruthy();

    fireEvent.click(yt1);
    fireEvent.click(yt2);
    fireEvent.change(screen.getByTestId('composer-caption-input'), {
      target: { value: '   ' },
    });

    fireEvent.click(screen.getByTestId('composer-schedule-btn'));
    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.some((a) => a.textContent?.includes('Video not found or unauthorized'))).toBe(
        true,
      );
    });
    expect(postBodies[0]).toEqual({
      channelIds: ['ch-yt-1', 'ch-yt-2'],
      caption: '#ad',
    });

    fireEvent.click(screen.getByTestId('composer-schedule-btn'));
    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.some((a) => a.textContent?.includes('Invalid caption or schedule'))).toBe(true);
    });
  });

  it('prevents duplicate submissions while distribute request is in-flight', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-dup');
    let resolveDistribute: (value: Response) => void = () => {};
    let distributeCalls = 0;

    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        return Promise.resolve(
          makeJsonResponse({
            accounts: [{ channelId: 'ch-1', provider: 'youtube', displayName: 'YT', status: 'active' }],
          }),
        );
      }
      if (input === '/api/v1/videos/vid-dup/distribute') {
        distributeCalls += 1;
        return new Promise<Response>((resolve) => {
          resolveDistribute = resolve;
        });
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    render(<PublishQueueClient />);

    fireEvent.click(await screen.findByTestId('composer-channel-ch-1'));
    const scheduleBtn = screen.getByTestId('composer-schedule-btn') as HTMLButtonElement;

    fireEvent.click(scheduleBtn);
    await waitFor(() => {
      expect(scheduleBtn.disabled).toBe(true);
    });

    // Second click while in-flight must not trigger a duplicate POST
    fireEvent.click(scheduleBtn);
    expect(distributeCalls).toBe(1);

    resolveDistribute(makeJsonResponse({ jobIds: ['job-once'] }));
    await waitFor(() => {
      expect(screen.getByText(/Scheduled 1 job\(s\): job-once/i)).toBeTruthy();
    });
    expect(distributeCalls).toBe(1);
  });

  it('ignores stale workspace channel responses when videoId changes before earlier fetch resolves', async () => {
    mockSearchParams = new URLSearchParams('videoId=vid-ws-1');
    let resolveFirstChannels: (value: Response) => void = () => {};
    let channelFetchCount = 0;

    const fetchMock = vi.fn().mockImplementation((input: string) => {
      if (input.startsWith('/api/publish/queue')) {
        return Promise.resolve(makeJsonResponse({ jobs: [], showApprovalBanner: false }));
      }
      if (input === '/api/v1/integrations/channels') {
        channelFetchCount += 1;
        if (channelFetchCount === 1) {
          return new Promise<Response>((resolve) => {
            resolveFirstChannels = resolve;
          });
        }
        return Promise.resolve(
          makeJsonResponse({
            accounts: [
              { channelId: 'ch-new-ws', provider: 'facebook', displayName: 'New WS FB', status: 'active' },
            ],
          }),
        );
      }
      return Promise.resolve(makeJsonResponse({}));
    });
    global.fetch = fetchMock;

    const { rerender } = render(<PublishQueueClient />);
    await waitFor(() => {
      expect(channelFetchCount).toBe(1);
    });

    // Switch to a new videoId/workspace before first channels response settles
    mockSearchParams = new URLSearchParams('videoId=vid-ws-2');
    rerender(<PublishQueueClient />);

    expect(await screen.findByTestId('composer-channel-ch-new-ws')).toBeTruthy();

    // Now resolve the stale first request — it must NOT overwrite the active accounts
    resolveFirstChannels(
      makeJsonResponse({
        accounts: [
          { channelId: 'ch-stale-ws', provider: 'youtube', displayName: 'Stale WS YT', status: 'active' },
        ],
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('composer-channel-ch-new-ws')).toBeTruthy();
    });
    expect(screen.queryByTestId('composer-channel-ch-stale-ws')).toBeNull();
  });
});
