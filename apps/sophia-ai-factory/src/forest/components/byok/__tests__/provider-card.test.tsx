import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ProviderCard } from '../form/provider-card';
import { PROVIDERS, type ProviderInfo } from '../form/types';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const hunterInfo = PROVIDERS.find((p) => p.value === 'hunter') as ProviderInfo;
const openRouterInfo = PROVIDERS.find((p) => p.value === 'openrouter') as ProviderInfo;

function renderCard(overrides: Partial<React.ComponentProps<typeof ProviderCard>> = {}) {
  const onInputChange = vi.fn();
  const onToggleEditing = vi.fn();
  const onSubmit = vi.fn();
  const onTest = vi.fn();
  const onClear = vi.fn();

  const utils = render(
    <ProviderCard
      providerInfo={openRouterInfo}
      isConfigured={true}
      isEditing={false}
      isPending={false}
      keyValue=""
      testResult={null}
      testingProvider={null}
      validation={{ ok: true }}
      onInputChange={onInputChange}
      onToggleEditing={onToggleEditing}
      onSubmit={onSubmit}
      onTest={onTest}
      onClear={onClear}
      {...overrides}
    />,
  );

  return { ...utils, onInputChange, onToggleEditing, onSubmit, onTest, onClear };
}

describe('ProviderCard & ProviderCardActions (#451)', () => {
  it('does NOT render a Test button for hunter even when configured', () => {
    const { onToggleEditing, onClear } = renderCard({
      providerInfo: hunterInfo,
      isConfigured: true,
      isEditing: false,
    });

    expect(screen.getByText('Hunter.io')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /test_button/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    expect(onToggleEditing).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: /Delete key/i }));
    expect(onClear).toHaveBeenCalledWith('hunter');
  });

  it('renders an active Test button for openrouter and invokes onTest', () => {
    const { onTest } = renderCard({
      providerInfo: openRouterInfo,
      isConfigured: true,
      isEditing: false,
      testResult: { provider: 'openrouter', ok: true, latencyMs: 85 },
    });

    const testBtn = screen.getByRole('button', { name: /test_button/i });
    expect(testBtn).toBeTruthy();
    expect(screen.getByText('✓ 85ms')).toBeTruthy();

    fireEvent.click(testBtn);
    expect(onTest).toHaveBeenCalledWith('openrouter');
  });

  it('shows testing state and disables Test button while provider is being tested', () => {
    renderCard({
      providerInfo: openRouterInfo,
      isConfigured: true,
      isEditing: false,
      testingProvider: 'openrouter',
    });

    const testBtn = screen.getByRole('button', { name: /test_button/i }) as HTMLButtonElement;
    expect(testBtn.disabled).toBe(true);
  });

  it('shows error badge and error indicator when testResult fails', () => {
    renderCard({
      providerInfo: openRouterInfo,
      isConfigured: true,
      isEditing: false,
      testResult: { provider: 'openrouter', ok: false, error: 'Unauthorized' },
    });

    expect(screen.getByText('✗ Error')).toBeTruthy();
  });

  it('renders KeyInputForm in editing mode and handles cancel', () => {
    const { onToggleEditing } = renderCard({
      providerInfo: openRouterInfo,
      isConfigured: true,
      isEditing: true,
    });

    const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);
    expect(onToggleEditing).toHaveBeenCalledWith(false);
  });

  it('falls back to isProviderTestable when providerInfo.testable is omitted', () => {
    renderCard({
      providerInfo: { value: 'hunter', label: 'Hunter.io', hint: 'email finder key' },
      isConfigured: false,
      isEditing: false,
    });

    expect(screen.queryByRole('button', { name: /test_button/i })).toBeNull();
  });
});
