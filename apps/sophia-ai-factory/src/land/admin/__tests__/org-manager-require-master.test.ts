import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requireMaster } from '@/land/admin/org-manager';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const mockGetCurrentUser = vi.mocked(getCurrentUser);
const mockIsUserAdminWithRole = vi.mocked(isUserAdminWithRole);
const mockGetD1 = vi.mocked(getD1);

describe('org-manager requireMaster', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns UNAUTHORIZED when user is not authenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const result = await requireMaster();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('UNAUTHORIZED');
      expect(result.error.message).toBe('Not authenticated');
    }
  });

  it('returns success when user is admin via isUserAdminWithRole', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'usr_admin',
      email: 'admin@agencyos.network',
      role: 'user', // session role is 'user' but DB role is 'admin'
    });
    mockIsUserAdminWithRole.mockResolvedValue({
      isAdmin: true,
      dbRole: 'admin',
    });

    const result = await requireMaster();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.userId).toBe('usr_admin');
    }
    // D1 subscription query should be bypassed
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('returns FORBIDDEN when session user.role === "admin" is not verified by isUserAdminWithRole', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'usr_admin_2',
      email: 'admin2@agencyos.network',
      role: 'admin',
    });
    mockIsUserAdminWithRole.mockResolvedValue({
      isAdmin: false,
      dbRole: 'user',
    });

    const result = await requireMaster();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FORBIDDEN');
      expect(result.error.message).toBe('Platform admin privileges required');
    }
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('returns FORBIDDEN when non-admin user has active MASTER subscription', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'usr_master',
      email: 'master@agencyos.network',
      role: 'user',
    });
    mockIsUserAdminWithRole.mockResolvedValue({
      isAdmin: false,
      dbRole: 'user',
    });

    const result = await requireMaster();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FORBIDDEN');
      expect(result.error.message).toBe('Platform admin privileges required');
    }
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('returns FORBIDDEN when non-admin user has non-MASTER subscription', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'usr_basic',
      email: 'basic@agencyos.network',
      role: 'user',
    });
    mockIsUserAdminWithRole.mockResolvedValue({
      isAdmin: false,
      dbRole: 'user',
    });

    const result = await requireMaster();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('FORBIDDEN');
      expect(result.error.message).toBe('Platform admin privileges required');
    }
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('returns INTERNAL when isUserAdminWithRole throws an unexpected error', async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: 'usr_err',
      email: 'user@agencyos.network',
      role: 'user',
    });
    mockIsUserAdminWithRole.mockRejectedValue(new Error('D1 execution failed'));

    const result = await requireMaster();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INTERNAL');
      expect(result.error.message).toBe('D1 execution failed');
    }
  });
});
