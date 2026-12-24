import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

let currentLocale = 'en';

vi.mock('next-intl', () => ({
  useLocale: () => currentLocale,
}));

const mockListUserPasskeys = vi.fn();
const mockAddPasskey = vi.fn();
const mockDeletePasskey = vi.fn();
const mockEnableTwoFactor = vi.fn();
const mockVerifyTotp = vi.fn();

vi.mock('@/seed/auth/better-auth-client', () => ({
  authClient: {
    passkey: {
      listUserPasskeys: () => mockListUserPasskeys(),
      addPasskey: (arg: unknown) => mockAddPasskey(arg),
      deletePasskey: (arg: unknown) => mockDeletePasskey(arg),
    },
    twoFactor: {
      enable: (arg: unknown) => mockEnableTwoFactor(arg),
      verifyTotp: (arg: unknown) => mockVerifyTotp(arg),
    },
  },
}));

import { SettingsSecuritySection } from '../settings-security-section';

function mockMfaFetch(enabled: boolean, ok = true) {
  global.fetch = vi.fn().mockResolvedValue({
    ok,
    json: () => Promise.resolve({ enabled }),
  } as unknown as Response);
}

describe('SettingsSecuritySection', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    currentLocale = 'en';
    vi.clearAllMocks();
    mockListUserPasskeys.mockResolvedValue({ data: [] });
    mockMfaFetch(false);
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
  });

  it('loads initial passkeys and enabled MFA state, and handles load errors non-fatally', async () => {
    mockListUserPasskeys.mockResolvedValueOnce({
      data: [{ id: 'pk-1', name: 'MacBook TouchID' }],
    });
    mockMfaFetch(true);

    const { unmount } = render(<SettingsSecuritySection />);

    await waitFor(() => {
      expect(screen.getByText('MacBook TouchID')).toBeDefined();
      expect(screen.getByText('ENABLED')).toBeDefined();
    });
    expect(screen.queryByPlaceholderText('Confirm password to enable 2FA')).toBeNull();
    unmount();

    mockListUserPasskeys.mockRejectedValueOnce(new Error('offline'));
    render(<SettingsSecuritySection />);
    await waitFor(() => {
      expect(screen.getByText('DISABLED')).toBeDefined();
    });
  });

  it('handles passkey enrollment and deletion across success, API error, and network error paths', async () => {
    mockListUserPasskeys.mockResolvedValue({
      data: [{ id: 'pk-9', name: 'YubiKey' }],
    });
    mockAddPasskey
      .mockResolvedValueOnce({ error: { message: 'Device cancelled' } })
      .mockResolvedValueOnce({ error: {} })
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ data: { id: 'pk-new' } });
    mockDeletePasskey
      .mockRejectedValueOnce(new Error('delete-failed'))
      .mockResolvedValueOnce({});

    render(<SettingsSecuritySection />);
    await waitFor(() => {
      expect(screen.getByText('YubiKey')).toBeDefined();
    });

    const addBtn = screen.getByRole('button', { name: 'Add Passkey' });

    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Device cancelled');
    });

    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Passkey enrollment failed.');
    });

    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Unable to reach passkey enrollment.');
    });

    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Passkey enrolled successfully.');
    });

    const deleteBtn = screen.getByRole('button', { name: 'Delete passkey' });
    fireEvent.click(deleteBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Failed to remove passkey.');
    });

    fireEvent.click(deleteBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Passkey removed.');
    });
  });

  it('handles 2FA enable and TOTP verification across validation, error, and activation paths', async () => {
    mockEnableTwoFactor
      .mockResolvedValueOnce({ error: { message: 'Wrong password' } })
      .mockResolvedValueOnce({ error: {} })
      .mockResolvedValueOnce({ data: { totpURI: 12345 } })
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValueOnce({
        data: { totpURI: 'otpauth://totp/Sophia:founder?secret=JBSWY3DPEHPK3PXP' },
      });
    mockVerifyTotp
      .mockResolvedValueOnce({ error: { message: 'Code expired' } })
      .mockResolvedValueOnce({ error: {} })
      .mockRejectedValueOnce(new Error('verify-net'))
      .mockResolvedValueOnce({ data: { verified: true } });

    render(<SettingsSecuritySection />);

    const enableBtn = screen.getByRole('button', { name: 'Enable 2FA' });
    fireEvent.click(enableBtn);
    expect(screen.getByRole('alert').textContent).toBe(
      'Enter your account password to configure 2FA.',
    );

    const passwordInput = screen.getByPlaceholderText('Confirm password to enable 2FA');
    fireEvent.change(passwordInput, { target: { value: 'super-secret' } });

    fireEvent.click(enableBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Wrong password');
    });

    fireEvent.click(enableBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Failed to enable 2FA.');
    });

    fireEvent.click(enableBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        '2FA provider did not return a TOTP setup URI.',
      );
    });

    fireEvent.click(enableBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Network error while enabling 2FA.');
    });

    fireEvent.click(enableBtn);
    await waitFor(() => {
      expect(
        screen.getByText('otpauth://totp/Sophia:founder?secret=JBSWY3DPEHPK3PXP'),
      ).toBeDefined();
    });

    const totpInput = screen.getByPlaceholderText('6-digit TOTP') as HTMLInputElement;
    const verifyBtn = screen.getByRole('button', { name: 'Verify' }) as HTMLButtonElement;
    expect(verifyBtn.disabled).toBe(true);

    fireEvent.change(totpInput, { target: { value: '12a34b56' } });
    expect(totpInput.value).toBe('123456');
    expect(verifyBtn.disabled).toBe(false);

    fireEvent.click(verifyBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Code expired');
    });

    fireEvent.click(verifyBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Invalid TOTP code.');
    });

    fireEvent.click(verifyBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'Network error while verifying 2FA code.',
      );
    });

    fireEvent.click(verifyBtn);
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe(
        'Two-Factor Authentication (TOTP) activated.',
      );
      expect(screen.getByText('ENABLED')).toBeDefined();
    });
  });

  it('renders Vietnamese copy and working state during in-flight 2FA request', async () => {
    currentLocale = 'vi';
    let resolveEnable: ((value: unknown) => void) | undefined;
    mockEnableTwoFactor.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveEnable = resolve;
        }),
    );

    render(<SettingsSecuritySection />);

    expect(screen.getByText('Xác thực hai lớp (2FA TOTP)')).toBeDefined();
    expect(screen.getByText('CHƯA BẬT')).toBeDefined();

    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu để bật 2FA'), {
      target: { value: 'matkhau' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Bật 2FA' }));

    await waitFor(() => {
      expect(screen.getAllByText('Đang xử lý…').length).toBeGreaterThanOrEqual(1);
    });

    resolveEnable?.({ data: { totpURI: 'otpauth://totp/Sophia:vn' } });
    await waitFor(() => {
      expect(screen.getByText('otpauth://totp/Sophia:vn')).toBeDefined();
    });
  });
});
