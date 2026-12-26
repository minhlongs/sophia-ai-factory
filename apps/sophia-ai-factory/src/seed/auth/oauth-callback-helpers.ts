/**
 * Shared OAuth callback helpers for tenant resolution, app origin derivation,
 * and dashboard redirect URL construction.
 *
 * Layer: seed/auth (Foundational primitive — zero upward layer imports)
 * @module seed/auth/oauth-callback-helpers
 */

import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import { hasWorkspaceRole } from '@/seed/auth/workspace-access';
import { createServerClient, getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';

export type OauthTenantResolution =
  | { ok: true; tenantId: string }
  | { ok: false; errorCode: 'workspace_forbidden' | 'workspace_resolution_failed' };

/**
 * Resolve the tenant ID for an OAuth channel binding.
 * - Personal account (no org): binds to `userId`.
 * - Workspace account (org found): requires ADMIN role in D1, then binds to `orgId`.
 */
export async function resolveOauthTenantId(
  userId: string,
  db: ReturnType<typeof createServerClient>,
  logPrefix: string,
): Promise<OauthTenantResolution> {
  try {
    const orgId = await resolveOrgId(userId, db);
    if (!orgId) return { ok: true, tenantId: userId };

    const d1 = await getD1();
    const isAdmin = d1 ? await hasWorkspaceRole(orgId, userId, 'ADMIN', d1) : false;
    if (!isAdmin) {
      logger.warn(`${logPrefix} Non-admin workspace member blocked`, { userId, orgId });
      return { ok: false, errorCode: 'workspace_forbidden' };
    }
    return { ok: true, tenantId: orgId };
  } catch (err) {
    logger.error(
      `${logPrefix} Workspace resolution failed`,
      err instanceof Error ? err : undefined,
    );
    return { ok: false, errorCode: 'workspace_resolution_failed' };
  }
}

/**
 * Resolve the canonical app origin without trailing slashes.
 * Fallback chain: NEXT_PUBLIC_APP_URL -> APP_URL -> request URL origin.
 */
export function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
  const origin = configured || new URL(request.url).origin;
  return origin.replace(/\/+$/, '');
}

/**
 * Build a redirect URL to `/dashboard/settings?tab=connections` with encoded query parameters.
 */
export function buildOauthDashboardRedirect(
  request: Request,
  params: Record<string, string>,
): string {
  const merged = new URLSearchParams({ tab: 'connections', ...params });
  return `${resolveAppOrigin(request)}/dashboard/settings?${merged.toString()}`;
}
