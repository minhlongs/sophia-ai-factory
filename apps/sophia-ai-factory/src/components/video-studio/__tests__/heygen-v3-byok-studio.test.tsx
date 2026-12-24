import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HeygenV3ByokStudio } from '../heygen-v3-byok-studio';

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-heygen-token' }),
}));

function makeJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe('HeygenV3ByokStudio', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('loads public HeyGen v3 avatars on mount and renders bilingual EN/VI copy', async () => {
    fetchMock.mockResolvedValueOnce(
      makeJsonResponse({
        avatars: [
          { avatar_id: 'look_anna_v3', name: 'Anna Studio v3', gender: 'female', preview_image_url: '' },
          { avatar_id: 'look_josh_v3', name: 'Josh Exec v3', gender: 'male', preview_image_url: '' },
        ],
      }),
    );

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);

    expect(screen.getByText('Quick AI Video Studio (HeyGen v3 BYOK)')).toBeTruthy();
    expect(screen.getByText('BASIC')).toBeTruthy();
    expect(screen.getByLabelText('Video topic').getAttribute('maxlength')).toBe('500');
    expect(screen.getByLabelText('Niche / Product (optional)').getAttribute('maxlength')).toBe('80');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Anna Studio v3' })).toBeTruthy();
      expect(screen.getByRole('option', { name: 'Josh Exec v3' })).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/heygen/avatars', { cache: 'no-store' });
  });

  it('shows Setup Wizard link gracefully when avatars fail to load (missing BYOK)', async () => {
    fetchMock.mockResolvedValueOnce(makeJsonResponse({ error: 'Failed' }, 500));

    render(<HeygenV3ByokStudio locale="vi" userTier="BASIC" />);

    await waitFor(() => {
      const link = screen.getByRole('link', { name: /Mở Setup Wizard/i });
      expect(link.getAttribute('href')).toBe('/vi/setup-wizard');
    });
  });

  it('submits POST /api/missions/auto-video with CSRF header, polls status until completed, and renders video + MP4 download', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    fetchMock
      .mockResolvedValueOnce(
        makeJsonResponse({
          avatars: [{ avatar_id: 'look_anna_v3', name: 'Anna Studio v3' }],
        }),
      )
      .mockResolvedValueOnce(
        makeJsonResponse({
          missionId: 'mission-1',
          status: 'render_queued',
          video: {
            videoId: 'vid-abc-123',
            heygenJobId: 'hg-job-999',
            status: 'processing',
          },
        }),
      )
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'processing',
          video_url: null,
          thumbnail_url: null,
          duration_sec: null,
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'completed',
          video_url: 'https://cdn.example.com/final.mp4',
          thumbnail_url: null,
          duration_sec: 30,
          error: null,
        }),
      );

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Anna Studio v3' })).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText('Video topic'), {
      target: { value: 'Top 3 SaaS affiliate tools in 2026' },
    });
    fireEvent.change(screen.getByLabelText('Niche / Product (optional)'), {
      target: { value: 'B2B SaaS' },
    });
    fireEvent.change(screen.getByLabelText('Target platform'), {
      target: { value: 'tiktok' },
    });
    fireEvent.change(screen.getByLabelText('Script language'), {
      target: { value: 'en' },
    });
    fireEvent.change(screen.getByLabelText('HeyGen v3 Avatar Look (optional)'), {
      target: { value: 'look_anna_v3' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });

    // Verify POST payload and CSRF header
    const postCall = fetchMock.mock.calls[1];
    expect(postCall?.[0]).toBe('/api/missions/auto-video');
    expect(postCall?.[1]?.method).toBe('POST');
    expect((postCall?.[1]?.headers as Record<string, string>)['x-csrf-token']).toBe(
      'test-csrf-heygen-token',
    );
    expect(JSON.parse(postCall?.[1]?.body as string)).toEqual({
      topic: 'Top 3 SaaS affiliate tools in 2026',
      primaryLanguage: 'en',
      keywords: ['tiktok'],
      nicheHint: 'B2B SaaS',
      avatarId: 'look_anna_v3',
    });

    expect(screen.getByText(/hg-job-999/)).toBeTruthy();

    // First 5s poll -> processing
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/heygen/status/hg-job-999', { cache: 'no-store' });

    // Second 5s poll -> completed
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    await waitFor(() => {
      expect(screen.getByText('Your MP4 video is ready')).toBeTruthy();
    });

    const videoEl = document.querySelector('video');
    expect(videoEl).toBeTruthy();
    expect(videoEl?.getAttribute('src')).toBe('/api/videos/vid-abc-123/url');

    const downloadLink = screen.getByRole('link', { name: 'Download MP4' });
    expect(downloadLink.getAttribute('href')).toBe('/api/videos/vid-abc-123/url');
    expect(downloadLink.getAttribute('download')).toBe('sophia-video-vid-abc-123.mp4');

    // Reset back to idle
    fireEvent.click(screen.getByRole('button', { name: 'Create another video' }));
    expect(screen.getByRole('button', { name: 'Generate MP4 Video' })).toBeTruthy();
  });

  it('shows inline role=alert error with Setup Wizard link when BYOK key is missing', async () => {
    fetchMock
      .mockResolvedValueOnce(makeJsonResponse({ avatars: [] }))
      .mockResolvedValueOnce(
        makeJsonResponse(
          { error: 'BYOK_REQUIRED', message: 'Add your HeyGen API key in Setup Wizard.' },
          412,
        ),
      );

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);

    fireEvent.change(screen.getByLabelText('Video topic'), {
      target: { value: 'Affiliate demo' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Add your HeyGen API key in Setup Wizard.');
    const links = screen.getAllByRole('link', { name: /Open Setup Wizard/i });
    expect(links.some((el) => el.getAttribute('href') === '/en/setup-wizard')).toBe(true);
  });

  it('shows inline role=alert error when submitting empty topic or when HeyGen render fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock
      .mockResolvedValueOnce(makeJsonResponse({ avatars: [{ avatar_id: 'a1', name: 'A1' }] }))
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'render_queued',
          video: { videoId: 'vid-fail', heygenJobId: 'hg-fail', status: 'processing' },
        }),
      )
      .mockResolvedValueOnce(
        makeJsonResponse({ status: 'failed', error: 'Avatar quota exceeded' }),
      );

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);

    // Empty topic validation
    fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    expect(screen.getByRole('alert').textContent).toContain('Please enter a video topic');

    // Submit valid topic then fail during polling
    fireEvent.change(screen.getByLabelText('Video topic'), {
      target: { value: 'Valid topic' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Avatar quota exceeded');
    });
  });

  it('handles immediate completed response without polling and cleans up interval on unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock
      .mockResolvedValueOnce(makeJsonResponse({ avatars: [{ avatar_id: 'a1', name: 'A1' }] }))
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'succeeded',
          video: { videoId: 'vid-instant', heygenJobId: 'hg-instant', status: 'completed' },
        }),
      );

    const { unmount } = render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);
    fireEvent.change(screen.getByLabelText('Video topic'), {
      target: { value: 'Instant video' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });

    await waitFor(() => {
      expect(document.querySelector('video')?.getAttribute('src')).toBe('/api/videos/vid-instant/url');
    });
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats HTTP 404/401/403 status poll responses as terminal errors immediately', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock
      .mockResolvedValueOnce(makeJsonResponse({ avatars: [{ avatar_id: 'a1', name: 'A1' }] }))
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'render_queued',
          video: { videoId: 'vid-404', heygenJobId: 'hg-404', status: 'processing' },
        }),
      )
      .mockResolvedValueOnce(makeJsonResponse({ error: 'Not found' }, 404));

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);
    fireEvent.change(screen.getByLabelText('Video topic'), { target: { value: 'Missing job' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('HTTP 404');
    });

    // Ensure no further polls are scheduled after terminal 404
    const callsAfterFailure = fetchMock.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(fetchMock.mock.calls.length).toBe(callsAfterFailure);
  });

  it('stops polling after 5 consecutive transient poll errors and avoids overlapping fetches', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let resolveSlowPoll: ((res: Response) => void) | null = null;

    fetchMock
      .mockResolvedValueOnce(makeJsonResponse({ avatars: [{ avatar_id: 'a1', name: 'A1' }] }))
      .mockResolvedValueOnce(
        makeJsonResponse({
          status: 'render_queued',
          video: { videoId: 'vid-slow', heygenJobId: 'hg-slow', status: 'processing' },
        }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveSlowPoll = resolve;
          }),
      )
      .mockResolvedValue(makeJsonResponse({ error: 'Upstream 502' }, 502));

    render(<HeygenV3ByokStudio locale="en" userTier="BASIC" />);
    fireEvent.change(screen.getByLabelText('Video topic'), { target: { value: 'Slow poll' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Generate MP4 Video' }));
    });

    // Trigger first poll (stays pending)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    const callsWhilePending = fetchMock.mock.calls.length;
    // Advance another 10s while first poll is still in flight -> no overlapping fetch
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(fetchMock.mock.calls.length).toBe(callsWhilePending);

    // Resolve slow poll with 502 (error #1), then 4 more 502s -> error #5 terminates polling
    await act(async () => {
      resolveSlowPoll?.(makeJsonResponse({ error: 'Upstream 502' }, 502));
      await Promise.resolve();
    });
    for (let i = 0; i < 4; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
    }

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
  });
});
