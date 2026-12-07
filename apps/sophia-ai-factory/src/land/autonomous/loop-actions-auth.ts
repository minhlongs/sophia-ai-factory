/**
 * Autonomous Operations Cockpit Authorization & Tenant Guard
 *
 * Enforces Better Auth session verification, DB-verified admin role check,
 * and strict non-wildcard tenant resolution before any D1 read or mutation.
 *
 * Layer: land/autonomous
 * @module land/autonomous/loop-actions-auth
 */

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { isValidTenantId } from '@/seed/auth/tenant-validation';
import { createServerClient } from '@/seed/db/client';

export type AutonomousAuthResult =
  | { ok: true; userId: string; tenantId: string }
  | { ok: false; error: string };

/**
 * Authenticates the caller, verifies DB-backed admin authorization, and
 * resolves a strict, non-wildcard tenant ID matching the caller's org.
 * Rejects unauthenticated callers, non-admins, wildcard/fallback tokens,
 * and cross-tenant requests before any autonomous DB access.
 */
export async function authorizeAutonomousAction(
  requestedTenantId?: string,
): Promise<AutonomousAuthResult> {
  const user = await getCurrentUser();
  if (!user?.id) {
    return { ok: false, error: 'Unauthorized: authentication required' };
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin) {
    return { ok: false, error: 'Forbidden: administrator privileges required' };
  }

  const resolvedOrgId = await resolveOrgId(user.id, createServerClient());
  if (!isValidTenantId(resolvedOrgId)) {
    return { ok: false, error: 'Forbidden: valid organization context required' };
  }

  const verifiedTenantId = resolvedOrgId.trim();

  if (requestedTenantId !== undefined) {
    if (!isValidTenantId(requestedTenantId)) {
      return { ok: false, error: 'Forbidden: invalid tenant identifier' };
    }
    if (requestedTenantId.trim() !== verifiedTenantId) {
      return { ok: false, error: 'Forbidden: cross-tenant access denied' };
    }
  }

  return { ok: true, userId: user.id, tenantId: verifiedTenantId };
}
