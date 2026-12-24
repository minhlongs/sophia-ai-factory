import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const {
  isVnPaymentRailsEnabled,
  redirectMock,
  getCurrentUserMock,
  isUserAdminWithRoleMock,
} = vi.hoisted(() => ({
  isVnPaymentRailsEnabled: vi.fn(),
  redirectMock: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getCurrentUserMock: vi.fn(),
  isUserAdminWithRoleMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'x-next-intl-locale': 'vi' })),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: getCurrentUserMock,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: isUserAdminWithRoleMock,
}));

vi.mock('@/seed/config/flags', () => ({
  isVnPaymentRailsEnabled,
}));

vi.mock('../creator-studio-client', () => ({
  CreatorStudioClient: ({ locale, vnQrEnabled }: { locale: string; vnQrEnabled: boolean }) => (
    <div data-testid="creator-studio-client">{`${locale}:${String(vnQrEnabled)}`}</div>
  ),
}));

import CreatorStudioPage from '../page';

describe('CreatorStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValue({ id: 'admin-1', email: 'admin@sophia.ai' });
    isUserAdminWithRoleMock.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
  });

  afterEach(cleanup);

  it('passes vi locale and enabled flag when VN rails are on', async () => {
    isVnPaymentRailsEnabled.mockReturnValue(true);

    render(await CreatorStudioPage({ params: Promise.resolve({ locale: 'vi' }) }));

    expect(screen.getByTestId('creator-studio-client').textContent).toBe('vi:true');
  });

  it('maps non-vi locales to en and passes disabled flag when VN rails are off', async () => {
    isVnPaymentRailsEnabled.mockReturnValue(false);

    render(await CreatorStudioPage({ params: Promise.resolve({ locale: 'fr' }) }));

    expect(screen.getByTestId('creator-studio-client').textContent).toBe('en:false');
  });

  it('redirects non-admin customers to canonical /video-studio', async () => {
    isUserAdminWithRoleMock.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });

    await expect(
      CreatorStudioPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('REDIRECT:/vi/video-studio');
  });
});
