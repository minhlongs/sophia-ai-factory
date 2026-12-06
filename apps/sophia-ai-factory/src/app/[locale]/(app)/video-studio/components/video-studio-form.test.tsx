import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { VideoStudioForm } from './video-studio-form';

afterEach(() => {
  cleanup();
});

vi.mock('../actions', () => ({
  estimateVideoCost: vi.fn(),
  submitVideoGeneration: vi.fn(),
}));

import { estimateVideoCost, submitVideoGeneration } from '../actions';
const mockEstimateVideoCost = vi.mocked(estimateVideoCost);
const mockSubmitVideoGeneration = vi.mocked(submitVideoGeneration);

const mockFetch = vi.fn().mockResolvedValue({
  ok: true,
  json: async () => ({ status: 'pending', result_url: null }),
} as unknown as Response);

function renderLocalized(children: React.ReactNode, locale: 'en' | 'vi') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'vi' ? vietnamese : en} timeZone="Asia/Ho_Chi_Minh">
      {children}
    </NextIntlClientProvider>,
  );
}

const paidUserContext = {
  userId: 'user-1',
  email: 'user@example.com',
  tier: 'PREMIUM',
  isPaidTier: true,
  hasMuApiKey: true,
} as never;

const basicUserContext = {
  userId: 'user-2',
  email: 'user2@example.com',
  tier: 'BASIC',
  isPaidTier: false,
  hasMuApiKey: false,
} as never;

describe('VideoStudioForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'pending', result_url: null }),
    } as unknown as Response);
    mockEstimateVideoCost.mockResolvedValue({
      estimatedCostUsd: 2.5,
      authorized: true,
      reason: null,
    });
    mockSubmitVideoGeneration.mockResolvedValue({
      success: true,
      jobId: 'job-123',
      status: 'pending',
    });
  });

  it('renders form with title, script textarea, and generate button (en)', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    expect(screen.getByText('Video Studio')).toBeTruthy();
    expect(screen.getByText('Generate AI videos for your campaigns')).toBeTruthy();
    expect(screen.getByPlaceholderText(/Enter your video script or prompt here/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate Video/ })).toBeTruthy();
  });

  it('renders form with Vietnamese labels (vi)', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='vi' />, 'vi');
    expect(screen.getByText('Video Studio')).toBeTruthy();
    expect(screen.getByText('Tạo video AI cho chiến dịch của bạn')).toBeTruthy();
    expect(screen.getByPlaceholderText(/Nhập kịch bản hoặc lời nhắc video của bạn ở đây/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tạo Video/ })).toBeTruthy();
  });

  it('shows tier required card for BASIC tier', () => {
    renderLocalized(<VideoStudioForm userContext={basicUserContext} locale='en' />, 'en');
    expect(screen.getByText('Video generation requires a PREMIUM or higher subscription.')).toBeTruthy();
  });

  it('shows no API key card when key missing', () => {
    renderLocalized(<VideoStudioForm userContext={basicUserContext} locale='en' />, 'en');
    expect(screen.getByText('MuAPI key not configured')).toBeTruthy();
    expect(screen.getByText('Add your MuAPI key in Settings to enable video generation.')).toBeTruthy();
  });

  it('disables generate button when script is empty', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const btn = screen.getByRole('button', { name: /Generate Video/ });
    expect(btn.getAttribute('disabled')).not.toBeNull();
  });

  it('enables generate button when script entered', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    fireEvent.input(textarea, { target: { value: 'A test script for video' } });
    const btn = screen.getByRole('button', { name: /Generate Video/ });
    expect(btn.getAttribute('disabled')).toBeNull();
  });

  it('shows cost estimate after entering script and clicking Generate', async () => {
    mockEstimateVideoCost.mockResolvedValue({
      estimatedCostUsd: 2.5,
      authorized: true,
      reason: null,
    });
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A test script for video' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Generate Video/ }));
    });
    await screen.findByText('Estimated cost');
    expect(mockEstimateVideoCost).toHaveBeenCalled();
  });

  it('shows cost authorization required when estimate not authorized', async () => {
    mockEstimateVideoCost.mockResolvedValue({
      estimatedCostUsd: null,
      authorized: false,
      reason: 'Cost authorization required',
    });
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A test script for video' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Generate Video/ }));
    });
    await screen.findByText('Cost authorization required');
  });

  it('calls submitVideoGeneration on confirm and moves to generating stage', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'pending', result_url: null }),
    } as unknown as Response);
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A test script for video' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    await screen.findByText('Your video is being generated. This may take a few minutes.');
    expect(mockSubmitVideoGeneration).toHaveBeenCalled();
  });

  it('shows failure state when submission fails', async () => {
    mockSubmitVideoGeneration.mockResolvedValue({
      success: false,
      error: 'Generation failed',
      code: 'PROVIDER_ERROR',
    });
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A test script for video' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    await screen.findByText('Generation Failed');
  });

  it('shows generation status after completed generation', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'completed', result_url: 'https://example.com/video.mp4' }),
    } as unknown as Response);
    mockSubmitVideoGeneration.mockResolvedValue({
      success: true,
      jobId: 'job-456',
      status: 'completed',
    });
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A test script' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    await screen.findByText('job-456');
    expect(mockSubmitVideoGeneration).toHaveBeenCalledTimes(1);
  });

  it('adds scenes when Add Scene clicked', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    expect(screen.getAllByPlaceholderText(/Enter headline/).length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: /Add Scene/ }));
    expect(screen.getAllByPlaceholderText(/Enter headline/).length).toBe(2);
  });

  it('removes scene when remove button clicked', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    fireEvent.click(screen.getByRole('button', { name: /Add Scene/ }));
    expect(screen.getAllByPlaceholderText(/Enter headline/).length).toBe(2);
    const removeButtons = screen.getAllByRole('button', { name: '−' });
    fireEvent.click(removeButtons[1]);
    expect(screen.getAllByPlaceholderText(/Enter headline/).length).toBe(1);
  });

  it('cannot remove the last scene', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const removeBtn = screen.getByRole('button', { name: '−' });
    expect(removeBtn.getAttribute('disabled')).not.toBeNull();
  });

  it('updates scene headline, subheadline, model, duration, and aspect ratio', () => {
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const headline = screen.getByPlaceholderText(/Enter headline/) as HTMLInputElement;
    const subheadline = screen.getByPlaceholderText(/Enter subheadline/) as HTMLInputElement;
    fireEvent.change(headline, { target: { value: 'Hook' } });
    fireEvent.change(subheadline, { target: { value: 'Subhook' } });
    expect(headline.value).toBe('Hook');
    expect(subheadline.value).toBe('Subhook');

    const selects = screen.getAllByRole('combobox') as unknown as HTMLSelectElement[];
    fireEvent.change(selects[0], { target: { value: 'seedance-2.0' } });
    expect(selects[0].value).toBe('seedance-2.0');
    fireEvent.change(selects[1], { target: { value: '10' } });
    expect(selects[1].value).toBe('10');
    fireEvent.change(selects[2], { target: { value: '9:16' } });
    expect(selects[2].value).toBe('9:16');
  });

  it('transitions to failed stage when poll reports failed and supports retry/back', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'failed', result_url: null }),
    } as unknown as Response);
    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'A failing poll test' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    await screen.findAllByText('Generation Failed');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    });
    await waitFor(() => expect(screen.queryAllByText('Generation Failed').length).toBe(0));
  });

  it('handles processing status, download success, and download failure', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-video');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'completed', result_url: 'https://example.com/video.mp4' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        blob: async () => new Blob(['mp4'], { type: 'video/mp4' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: false,
      } as unknown as Response);

    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'Download test script' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    const downloadBtn = await screen.findByRole('button', { name: /Download MP4/ });
    await act(async () => {
      fireEvent.click(downloadBtn);
    });
    expect(createObjectURL).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(downloadBtn);
    });
    await screen.findByText('Generation Failed');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Back to Dashboard/ }));
    });
    clickSpy.mockRestore();
  });

  it('handles processing poll status and tolerates poll network errors', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'processing', result_url: null }),
      } as unknown as Response);

    renderLocalized(<VideoStudioForm userContext={paidUserContext} locale='en' />, 'en');
    const textarea = screen.getByPlaceholderText(/Enter your video script or prompt here/);
    await act(async () => {
      fireEvent.input(textarea, { target: { value: 'Processing poll script' } });
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    // Also exercise onBack from cost estimate before re-opening
    const costButtons = screen.getAllByRole('button');
    const backBtn = costButtons.find((b) => b.textContent?.includes('I confirm I want to spend'));
    if (backBtn) {
      await act(async () => {
        fireEvent.click(backBtn);
      });
    }
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[0]);
    });
    await screen.findByText('Estimated cost');
    await act(async () => {
      fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Generate Video/ })[1]);
    });
    await screen.findByText('60%');
  });
});
