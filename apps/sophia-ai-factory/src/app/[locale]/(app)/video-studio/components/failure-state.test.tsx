import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { FailureState } from './failure-state';

afterEach(cleanup);

function renderLocalized(children: React.ReactNode, locale: 'en' | 'vi') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'vi' ? vietnamese : en} timeZone="Asia/Ho_Chi_Minh">
      {children}
    </NextIntlClientProvider>,
  );
}

describe('FailureState', () => {
  it('renders error title, message, retry and back buttons (en)', () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    renderLocalized(
      <FailureState error='Something went wrong' onRetry={onRetry} onBack={onBack} />,
      'en',
    );
    expect(screen.getByText('Generation Failed')).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Back to Dashboard/ })).toBeTruthy();
  });

  it('renders error title, message, retry and back buttons (vi)', () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    renderLocalized(
      <FailureState error='Lỗi gì đó' onRetry={onRetry} onBack={onBack} />,
      'vi',
    );
    expect(screen.getByText('Tạo video thất bại')).toBeTruthy();
    expect(screen.getByText('Lỗi gì đó')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thử lại/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Quay lại Bảng Điều Khiển/ })).toBeTruthy();
  });

  it('uses default error contact support when no error provided (en)', () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    renderLocalized(
      <FailureState error='' onRetry={onRetry} onBack={onBack} />,
      'en',
    );
    expect(screen.getByText("If the problem persists, contact support.")).toBeTruthy();
  });

  it('calls onRetry when retry button clicked', () => {
    const onRetry = vi.fn();
    renderLocalized(
      <FailureState error='Failure' onRetry={onRetry} onBack={vi.fn()} />,
      'en',
    );
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('calls onBack when back button clicked', () => {
    const onBack = vi.fn();
    renderLocalized(
      <FailureState error='Failure' onRetry={vi.fn()} onBack={onBack} />,
      'en',
    );
    fireEvent.click(screen.getByRole('button', { name: /Back to Dashboard/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('has role alert for screen readers', () => {
    renderLocalized(
      <FailureState error='Failure' onRetry={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
