/**
 * Tests for `requireMasterTier()` — admin route gate.
 *
 * Verifies: no-user → redirect to login; non-MASTER → redirect to deny URL;
 * MASTER → returns user; custom redirect overrides honored.
 *
 * @module seed/auth/__tests__/require-master-tier.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { User } from '@/seed/db/client';

// Mocks must be declared before module under test is imported.
const redirectMock = vi.fn((url: string) => {
  // Mirror Next.js: throw a sentinel error so callers cannot continue.
  // Real redirect() has return type `never`.
  const err = new Error(`NEXT_REDIRECT:${url}`);
  (err as Error & { digest?: string }).digest = `NEXT_REDIRECT;${url}`;
  throw err;
});

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

const getCurrentUserMock = vi.fn();
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: getCurrentUserMock,
}));

const isUserAdminWithRoleMock = vi.fn();
vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: isUserAdminWithRoleMock,
}));

const SAMPLE_USER: User = {
  id: 'user-test-1',
  email: 'master@example.com',
  full_name: 'Master User',
  avatar_url: null,
  role: 'user',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as unknown as User;

beforeEach(() => {
  redirectMock.mockClear();
  getCurrentUserMock.mockReset();
  isUserAdminWithRoleMock.mockReset();
});

describe('requireMasterTier', () => {
  it('redirects to /login when no current user', async () => {
    getCurrentUserMock.mockResolvedValue(null);
    const { requireMasterTier } = await import('../require-master-tier');

    await expect(requireMasterTier()).rejects.toThrow(/NEXT_REDIRECT:\/vi\/login/);
    expect(redirectMock).toHaveBeenCalledWith('/vi/login');
    expect(isUserAdminWithRoleMock).not.toHaveBeenCalled();
  });

  it('redirects to deny URL when user is not a verified Platform Super Admin', async () => {
    getCurrentUserMock.mockResolvedValue(SAMPLE_USER);
    isUserAdminWithRoleMock.mockResolvedValue({ isAdmin: false, role: 'user' });
    const { requireMasterTier } = await import('../require-master-tier');

    await expect(requireMasterTier()).rejects.toThrow(
      /NEXT_REDIRECT:\/dashboard\?error=admin_required/,
    );
    expect(redirectMock).toHaveBeenCalledWith('/dashboard?error=admin_required');
  });

  it('redirects to deny URL for MASTER commercial tier user without admin DB role', async () => {
    getCurrentUserMock.mockResolvedValue(SAMPLE_USER);
    isUserAdminWithRoleMock.mockResolvedValue({ isAdmin: false, role: 'user' });
    const { requireMasterTier } = await import('../require-master-tier');

    await expect(requireMasterTier()).rejects.toThrow(
      /NEXT_REDIRECT:\/dashboard/,
    );
  });

  it('returns user when verified Platform Super Admin', async () => {
    getCurrentUserMock.mockResolvedValue(SAMPLE_USER);
    isUserAdminWithRoleMock.mockResolvedValue({ isAdmin: true, role: 'admin' });
    const { requireMasterTier } = await import('../require-master-tier');

    const user = await requireMasterTier();
    expect(user).toEqual(SAMPLE_USER);
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('honors custom loginRedirect when user missing', async () => {
    getCurrentUserMock.mockResolvedValue(null);
    const { requireMasterTier } = await import('../require-master-tier');

    await expect(
      requireMasterTier({ loginRedirect: '/sign-in?next=/dashboard/admin' }),
    ).rejects.toThrow(/NEXT_REDIRECT:\/sign-in/);
    expect(redirectMock).toHaveBeenCalledWith('/sign-in?next=/dashboard/admin');
  });

  it('honors custom denyRedirect when non-admin denied', async () => {
    getCurrentUserMock.mockResolvedValue(SAMPLE_USER);
    isUserAdminWithRoleMock.mockResolvedValue({ isAdmin: false, role: 'user' });
    const { requireMasterTier } = await import('../require-master-tier');

    await expect(
      requireMasterTier({ denyRedirect: '/?denied=admin' }),
    ).rejects.toThrow(/NEXT_REDIRECT:\/\?denied=admin/);
    expect(redirectMock).toHaveBeenCalledWith('/?denied=admin');
  });
});
