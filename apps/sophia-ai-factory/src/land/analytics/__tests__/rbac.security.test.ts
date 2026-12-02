import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSingle = vi.fn();
const mockEq = vi.fn(() => ({ single: mockSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    from: mockFrom,
  }),
}));

import { checkAdmin, canAccessRevenue, canExport } from '../rbac';

describe('analytics rbac security — decouple MASTER tier from platform admin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies non-admin MASTER subscriber in checkAdmin()', async () => {
    mockSingle.mockResolvedValue({ data: { role: 'user' } });

    const isAdmin = await checkAdmin('user-master-subscriber');

    expect(isAdmin).toBe(false);
    expect(mockFrom).toHaveBeenCalledWith('user_profiles');
  });

  it('denies user with null/missing profile role in checkAdmin()', async () => {
    mockSingle.mockResolvedValue({ data: null });

    const isAdmin = await checkAdmin('user-no-profile');

    expect(isAdmin).toBe(false);
  });

  it('fails closed (false) when DB query throws in checkAdmin()', async () => {
    mockSingle.mockRejectedValue(new Error('D1 unavailable'));

    const isAdmin = await checkAdmin('user-db-error');

    expect(isAdmin).toBe(false);
  });

  it('allows verified Platform Super Admin (user_profiles.role === admin) in checkAdmin()', async () => {
    mockSingle.mockResolvedValue({ data: { role: 'admin' } });

    const isAdmin = await checkAdmin('user-platform-admin');

    expect(isAdmin).toBe(true);
  });

  it('preserves legitimate MASTER commercial capabilities on tenant-scoped features', () => {
    expect(canAccessRevenue('MASTER', false)).toBe(true);
    expect(canExport('MASTER', false)).toBe(true);
    expect(canAccessRevenue('BASIC', false)).toBe(false);
    expect(canAccessRevenue('BASIC', true)).toBe(true);
  });
});
