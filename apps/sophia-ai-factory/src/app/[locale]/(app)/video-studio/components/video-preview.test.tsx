import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { VideoPreview } from './video-preview';

afterEach(cleanup);

function renderLocalized(children: React.ReactNode, locale: 'en' | 'vi') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'vi' ? vietnamese : en} timeZone="Asia/Ho_Chi_Minh">
      {children}
    </NextIntlClientProvider>,
  );
}

describe('VideoPreview', () => {
  const props = {
    resultUrl: 'https://cdn.example.com/output.mp4',
    jobId: 'job-123',
    onDownload: vi.fn(),
    onRetry: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders preview card with video, download and retry buttons (en)', () => {
    renderLocalized(<VideoPreview {...props} />, 'en');
    expect(screen.getByText('Video Preview')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('job-123')).toBeTruthy();
    expect(screen.getByRole('button', { name: /⬇ Download MP4/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry/ })).toBeTruthy();
  });

  it('renders preview card with video, download and retry buttons (vi)', () => {
    renderLocalized(<VideoPreview {...props} />, 'vi');
    expect(screen.getByText('Xem trước Video')).toBeTruthy();
    expect(screen.getByText('Hoàn thành')).toBeTruthy();
    expect(screen.getByText('job-123')).toBeTruthy();
    expect(screen.getByRole('button', { name: /⬇ Tải MP4/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thử lại/ })).toBeTruthy();
  });

  it('calls onDownload when download button clicked', () => {
    renderLocalized(<VideoPreview {...props} />, 'en');
    fireEvent.click(screen.getByRole('button', { name: /⬇ Download MP4/ }));
    expect(props.onDownload).toHaveBeenCalledTimes(1);
  });

  it('calls onRetry when retry button clicked', () => {
    renderLocalized(<VideoPreview {...props} />, 'en');
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders video element with resultUrl as src', () => {
    renderLocalized(<VideoPreview {...props} />, 'en');
    const videoEl = document.querySelector('video');
    expect(videoEl).toBeTruthy();
    expect((videoEl as HTMLVideoElement).src).toContain('output.mp4');
  });
});
