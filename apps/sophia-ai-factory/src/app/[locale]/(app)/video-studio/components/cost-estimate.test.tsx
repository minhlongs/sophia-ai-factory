import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import en from '../../../../../../messages/en.json';
import vietnamese from '../../../../../../messages/vi.json';
import { CostEstimateDisplay } from './cost-estimate';

afterEach(cleanup);

function renderLocalized(children: React.ReactNode, locale: 'en' | 'vi') {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === 'vi' ? vietnamese : en} timeZone="Asia/Ho_Chi_Minh">
      {children}
    </NextIntlClientProvider>,
  );
}

describe('CostEstimateDisplay', () => {
  const authorizedCost = {
    estimatedCostUsd: 2.5,
    authorized: true,
    reason: null,
  };
  const unauthorizedCost = {
    estimatedCostUsd: null,
    authorized: false,
    reason: 'Trusted MuAPI pricing and spending authorization required',
  };

  it('renders estimated cost when authorized (en)', () => {
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    expect(screen.getByText('Estimated cost')).toBeTruthy();
    expect(screen.getByText('$2.50')).toBeTruthy();
  });

  it('renders estimated cost when authorized (vi)', () => {
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'vi',
    );
    expect(screen.getByText('Chi phí ước tính')).toBeTruthy();
    expect(screen.getByText('$2.50')).toBeTruthy();
  });

  it('shows warning when not authorized', () => {
    renderLocalized(
      <CostEstimateDisplay cost={unauthorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    expect(screen.getByText('Trusted MuAPI pricing and spending authorization required')).toBeTruthy();
    const btn = screen.getByRole('button', { name: /Generate Video/ });
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('button is disabled when checkbox not checked (authorized but unconfirmed)', () => {
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    const btn = screen.getByRole('button', { name: /Generate Video/ });
    expect(btn.hasAttribute('disabled')).toBe(true);
  });

  it('button is enabled after checking checkbox', () => {
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    const btn = screen.getByRole('button', { name: /Generate Video/ });
    expect(btn.hasAttribute('disabled')).toBe(false);
  });

  it('calls onConfirm when confirm button clicked after checking checkbox', () => {
    const onConfirm = vi.fn();
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={onConfirm} onBack={vi.fn()} />,
      'en',
    );
    fireEvent.click(screen.getByLabelText(/I confirm I want to spend/));
    fireEvent.click(screen.getByRole('button', { name: /Generate Video/ }));
    expect(onConfirm).toHaveBeenCalledWith(true);
  });

  it('calls onBack when back button clicked', () => {
    const onBack = vi.fn();
    renderLocalized(
      <CostEstimateDisplay cost={authorizedCost} onConfirm={vi.fn()} onBack={onBack} />,
      'en',
    );
    fireEvent.click(screen.getByRole('button', { name: /I confirm I want to spend/ }));
    expect(onBack).toHaveBeenCalled();
  });

  it('disables confirm checkbox when not authorized', () => {
    renderLocalized(
      <CostEstimateDisplay cost={unauthorizedCost} onConfirm={vi.fn()} onBack={vi.fn()} />,
      'en',
    );
    const checkbox = screen.getByLabelText(/I confirm I want to spend/);
    expect(checkbox.hasAttribute('disabled')).toBe(true);
  });
});
