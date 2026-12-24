import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockIsUserAdminWithRole = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (user: unknown) => mockIsUserAdminWithRole(user),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

import { requireMaster } from '../role-guard';

describe('role-guard security — Platform Super Admin privilege separation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies unauthenticated callers with UNAUTHORIZED', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const result = await requireMaster();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('UNAUTHORIZED');
    }
    expect(mockIsUserAdminWithRole).not.toHaveBeenCalled();
  });

  it('denies non-admin MASTER subscriber with FORBIDDEN', async () => {
    const masterSubscriber = {
      id: 'user-master-subscriber',
      email: 'master@tenant.example',
      role: 'user',
      tier: 'MASTER',
    };
    mockGetCurrentUser.mockResolvedValue(masterSubscriber);
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    const result = await requireMaster();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FORBIDDEN');
    }
  });

  it('denies user when session claims admin but DB user_profiles.role is not admin', async () => {
    const spoofedSessionUser = {
      id: 'user-spoofed-session',
      email: 'spoof@tenant.example',
      role: 'admin',
    };
    mockGetCurrentUser.mockResolvedValue(spoofedSessionUser);
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    const result = await requireMaster();

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FORBIDDEN');
    }
  });

  it('allows verified Platform Super Admin (user_profiles.role === admin)', async () => {
    const superAdmin = {
      id: 'user-platform-admin',
      email: 'admin@sophia.example',
      role: 'admin',
    };
    mockGetCurrentUser.mockResolvedValue(superAdmin);
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    const result = await requireMaster();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.userId).toBe('user-platform-admin');
    }
  });
});
