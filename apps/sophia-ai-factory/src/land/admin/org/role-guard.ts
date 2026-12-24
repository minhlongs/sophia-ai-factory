/**
 * role-guard.ts — Land Layer
 * Platform Super Admin authorization guard for cross-organization management
 */

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { success, failure, type Result } from '@/seed/types/result';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';

/**
 * Authorization helper: verifies current session user is a Platform Super Admin
 * (user_profiles.role === 'admin'). Commercial subscription tiers (including MASTER)
 * do NOT grant cross-organization platform admin privileges.
 */
export async function requireMaster(): Promise<
  Result<{ userId: string }, { code: string; message: string }>
> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return failure({ code: 'UNAUTHORIZED', message: 'Not authenticated' });
    }

    const { isAdmin } = await isUserAdminWithRole(user);
    if (!isAdmin) {
      return failure({
        code: 'FORBIDDEN',
        message: 'Platform admin privileges required',
      });
    }

    return success({ userId: user.id });
  } catch (err) {
    const error = toError(err);
    logger.error('[OrgManager] requireMaster failed', error);
    return failure({ code: 'INTERNAL', message: error.message });
  }
}
