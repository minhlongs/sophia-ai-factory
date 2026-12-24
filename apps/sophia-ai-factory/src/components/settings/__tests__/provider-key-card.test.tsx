import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

import { ProviderKeyCard, PROVIDERS, type ProviderKeyCardProps } from '../provider-key-card';

function makeProps(overrides: Partial<ProviderKeyCardProps> = {}): ProviderKeyCardProps {
  return {
    provider: PROVIDERS[0],
    isConfigured: false,
    isEditing: false,
    inputKey: '',
    actionLoading: false,
    onStartEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onInputKeyChange: vi.fn(),
    onTestAndSave: vi.fn(),
    onRevoke: vi.fn(),
    ...overrides,
  };
}

describe('ProviderKeyCard', () => {
  beforeEach(() => {
    currentLocale = 'en';
  });

  afterEach(() => {
    cleanup();
  });

  it('renders unconfigured provider with Connect trigger in en and vi', () => {
    const props = makeProps();
    const { rerender } = render(<ProviderKeyCard {...props} />);

    expect(screen.getByText(PROVIDERS[0].name)).toBeDefined();
    expect(screen.getByText(PROVIDERS[0].hint)).toBeDefined();
    expect(screen.queryByRole('button', { name: /Revoke/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(props.onStartEdit).toHaveBeenCalledWith(PROVIDERS[0].id);

    currentLocale = 'vi';
    rerender(<ProviderKeyCard {...props} />);
    expect(screen.getByRole('button', { name: 'Kết nối' })).toBeDefined();
  });

  it('renders configured provider with masked key, Replace Key, and Revoke in en and vi', () => {
    const props = makeProps({ isConfigured: true });
    const { rerender } = render(<ProviderKeyCard {...props} />);

    expect(screen.getByText('••••••••••••••••••••••••••••')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Replace Key' })).toBeDefined();

    const revokeBtn = screen.getByRole('button', {
      name: `Revoke ${PROVIDERS[0].name} key`,
    }) as HTMLButtonElement;
    expect(revokeBtn.disabled).toBe(false);
    fireEvent.click(revokeBtn);
    expect(props.onRevoke).toHaveBeenCalledWith(PROVIDERS[0].id);

    currentLocale = 'vi';
    const viName = PROVIDERS[0].nameVi ?? PROVIDERS[0].name;
    rerender(<ProviderKeyCard {...props} actionLoading={true} />);
    expect(screen.getByRole('button', { name: 'Đổi khóa' })).toBeDefined();
    const viRevokeBtn = screen.getByRole('button', {
      name: `Thu hồi khóa ${viName}`,
    }) as HTMLButtonElement;
    expect(viRevokeBtn.disabled).toBe(true);
  });

  it('renders edit form, handles input, cancel, save, and loading states in en and vi', () => {
    const props = makeProps({ isConfigured: true, isEditing: true, inputKey: '   ' });
    const { rerender } = render(<ProviderKeyCard {...props} />);

    expect(screen.queryByRole('button', { name: /Revoke/i })).toBeNull();

    const input = screen.getByPlaceholderText(`Enter ${PROVIDERS[0].name} key`);
    fireEvent.change(input, { target: { value: 'sk-or-v1-secret' } });
    expect(props.onInputKeyChange).toHaveBeenCalledWith('sk-or-v1-secret');

    const disabledSave = screen.getByRole('button', { name: 'Test & Save' }) as HTMLButtonElement;
    expect(disabledSave.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onCancelEdit).toHaveBeenCalledTimes(1);

    rerender(<ProviderKeyCard {...props} inputKey="sk-or-v1-valid" actionLoading={false} />);
    const activeSave = screen.getByRole('button', { name: 'Test & Save' }) as HTMLButtonElement;
    expect(activeSave.disabled).toBe(false);
    fireEvent.click(activeSave);
    expect(props.onTestAndSave).toHaveBeenCalledWith(PROVIDERS[0].id);

    rerender(<ProviderKeyCard {...props} inputKey="sk-or-v1-valid" actionLoading={true} />);
    const loadingSave = screen.getByRole('button', { name: 'Testing…' }) as HTMLButtonElement;
    expect(loadingSave.disabled).toBe(true);

    currentLocale = 'vi';
    const viName = PROVIDERS[0].nameVi ?? PROVIDERS[0].name;
    rerender(<ProviderKeyCard {...props} inputKey="sk-or-v1-valid" actionLoading={false} />);
    expect(screen.getByPlaceholderText(`Nhập khóa ${viName}`)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Kiểm tra & Lưu' })).toBeDefined();

    rerender(<ProviderKeyCard {...props} inputKey="sk-or-v1-valid" actionLoading={true} />);
    expect(screen.getByRole('button', { name: 'Đang kiểm tra…' })).toBeDefined();
  });
});
