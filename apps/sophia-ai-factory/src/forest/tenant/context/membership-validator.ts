/**
 * Membership Validator
 *
 * Layer: forest/tenant/context
 */

import { getD1, type D1Database } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { OrgRole } from '@/seed/types/rbac-matrix';

export { listUserOrganizations } from './org-membership-list';

export async function validateOrgMembership(
  userId: string,
  targetOrgId: string,
  dbClient?: D1Database | null,
): Promise<{
  isMember: boolean;
  role: OrgRole | null;
  org: { name: string; slug: string; tier: string; status: string; maxSeats: number } | null;
}> {
  if (!userId || !targetOrgId || targetOrgId.trim() === '') {
    return { isMember: false, role: null, org: null };
  }

  const d1 = dbClient ?? (await getD1());
  if (!d1) {
    logger.error('[OrgContext] D1 database unavailable for membership validation');
    return { isMember: false, role: null, org: null };
  }

  try {
    let memberRow: {
      role: string;
      name: string;
      slug: string;
      tier: string | null;
      status?: string | null;
    } | null = null;

    try {
      memberRow = await d1
        .prepare(
          `SELECT m.role, o.name, o.slug, o.plan AS tier, o.status
           FROM org_members m
           JOIN organizations o ON o.id = m.org_id
           WHERE m.user_id = ?1 AND m.org_id = ?2
           LIMIT 1`,
        )
        .bind(userId, targetOrgId)
        .first<{
          role: string;
          name: string;
          slug: string;
          tier: string | null;
          status: string | null;
        }>();
    } catch (statusErr) {
      const msg = statusErr instanceof Error ? statusErr.message : String(statusErr);
      if (!/no such column/i.test(msg)) {
        throw statusErr;
      }
      memberRow = await d1
        .prepare(
          `SELECT m.role, o.name, o.slug, o.plan AS tier
           FROM org_members m
           JOIN organizations o ON o.id = m.org_id
           WHERE m.user_id = ?1 AND m.org_id = ?2
           LIMIT 1`,
        )
        .bind(userId, targetOrgId)
        .first<{
          role: string;
          name: string;
          slug: string;
          tier: string | null;
        }>();
    }

    if (memberRow) {
      if (memberRow.status && memberRow.status !== 'active') {
        return { isMember: false, role: null, org: null };
      }
      return {
        isMember: true,
        role: (memberRow.role || 'member') as OrgRole,
        org: {
          name: memberRow.name,
          slug: memberRow.slug,
          tier: memberRow.tier || 'free',
          status: memberRow.status || 'active',
          maxSeats: 5,
        },
      };
    }
  } catch (err) {
    logger.warn('[OrgContext] Failed to validate organization membership', {
      userId,
      targetOrgId,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return { isMember: false, role: null, org: null };
}
