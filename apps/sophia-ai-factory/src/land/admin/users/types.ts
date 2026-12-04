/**
 * Shared response types for Admin User Management API.
 *
 * @module land/admin/users/types
 */

export type Tier = 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER';

/**
 * Full public-safe user row returned to the admin UI. No password, no key
 * material, no internal tokens are ever included.
 */
export interface AdminUser {
  id: string;
  email: string;
  emailVerified: boolean;
  /** Better Auth session global role (e.g. 'user' | 'admin'). */
  globalRole: string | null;
  /** Workspace/org memberships the user belongs to. */
  workspaceMemberships: Array<{
    workspaceId: string;
    workspaceName: string | null;
    role: string | null;
  }>;
  /** Authoritative entitlement resolved via canonical getUserTier semantics. */
  entitlement: Tier;
  /** Latest direct subscription status. */
  subscriptionStatus: string | null;
  /** Authoritative render quota (unavailable when no supported quota source). */
  renderQuota: {
    available: boolean | null;
    limit: number | null;
    used: number | null;
    remaining: number | null;
  };
  /** Masked count of configured BYOK providers (never exposes key material). */
  byokConfiguredCount: number;
}

export interface AdminUserPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminUserListResponse {
  users: AdminUser[];
  pagination: AdminUserPagination;
}

export interface AdminUserListQuery {
  page?: number;
  pageSize?: number;
  search?: number | string | undefined;
}

export interface AdminPatchUserBody {
  tier?: Tier;
  role?: 'user' | 'admin';
}

export interface AdminPatchUserResponse {
  success: boolean;
  userId: string;
  applied: AdminPatchUserBody;
  /** Readback after mutation: latest direct subscription tier/status. */
  entitlement: {
    tier: Tier;
    subscriptionStatus: string | null;
  };
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;
