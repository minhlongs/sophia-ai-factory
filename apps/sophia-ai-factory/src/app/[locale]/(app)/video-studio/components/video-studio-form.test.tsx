import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { VideoStudioForm } from './video-studio-form';

afterEach(cleanup);

vi.mock('../actions', () => ({
  estimateVideoCost: vi.fn(),
  submitVideoGeneration: vi.fn(),
}));

import { estimateVideoCost, submitVideoGeneration } from '../actions';
const mockEstimateVideoCost = vi.mocked(estimateVideoCost);
const mockSubmitVideoGeneration = vi.mocked(submitVideoGeneration);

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
    await vi.waitFor(() => {
      expect(mockSubmitVideoGeneration).toHaveBeenCalled();
    });
    await screen.findByText('Your video is being generated. This may take a few minutes.');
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
});
