import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { GenerationStatus } from './generation-status';

afterEach(cleanup);

function renderLocalized(children: React.ReactNode, locale: 'en' | 'vi') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'vi' ? vietnamese : en} timeZone="Asia/Ho_Chi_Minh">
      {children}
    </NextIntlClientProvider>,
  );
}

describe('GenerationStatus', () => {
  const onRetry = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders pending status, job id, progress, and generating button (en)', () => {
    renderLocalized(
      <GenerationStatus jobId="job-123" status="pending" progress={30} onRetry={onRetry} />,
      'en',
    );
    expect(screen.getByText('Your video is being generated. This may take a few minutes.')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('job-123')).toBeTruthy();
    expect(screen.getByText('30%')).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('renders processing status badge (en)', () => {
    const { getAllByText } = renderLocalized(
      <GenerationStatus jobId="job-456" status="processing" progress={60} onRetry={onRetry} />,
      'en',
    );
    expect(getAllByText('Processing').length).toBeGreaterThan(0);
    expect(screen.getByText('60%')).toBeTruthy();
  });

  it('renders processing status badge (vi)', () => {
    const { getAllByText } = renderLocalized(
      <GenerationStatus jobId="job-456" status="processing" progress={60} onRetry={onRetry} />,
      'vi',
    );
    expect(getAllByText('Đang xử lý').length).toBeGreaterThan(0);
    expect(screen.getByText('60%')).toBeTruthy();
  });

  it('renders completed state with pending badge and 100%', () => {
    renderLocalized(
      <GenerationStatus jobId="job-789" status="completed" progress={100} onRetry={onRetry} />,
      'en',
    );
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it('renders failed state with pending badge and 0%', () => {
    renderLocalized(
      <GenerationStatus jobId="job-789" status="failed" progress={0} onRetry={onRetry} />,
      'en',
    );
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('has disabled generating button with spinner', () => {
    renderLocalized(
      <GenerationStatus jobId="job-123" status="processing" progress={50} onRetry={onRetry} />,
      'en',
    );
    const btn = screen.getByRole('button', { name: /Generating/ });
    expect(btn.getAttribute('disabled')).not.toBeNull();
  });

  it('generating button is always disabled', () => {
    renderLocalized(
      <GenerationStatus jobId="job-123" status="failed" progress={0} onRetry={onRetry} />,
      'en',
    );
    const btn = screen.getByRole('button', { name: /Generating/ });
    expect(btn.getAttribute('disabled')).not.toBeNull();
  });
});
