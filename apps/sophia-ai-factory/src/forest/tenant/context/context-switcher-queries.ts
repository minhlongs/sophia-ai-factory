/**
 * Fallback Organization Context Queries for Multi-Tenant Context Switcher
 * @module forest/tenant/context/context-switcher-queries
 */

import type { D1Database } from '@/seed/db/client';
import type { OrgRole } from '@/seed/types/rbac-matrix';
import type { ActiveOrgContext } from './types';

export async function queryDefaultUserOrgContext(
  d1: D1Database,
  userId: string,
): Promise<ActiveOrgContext | null> {
  try {
    const row = await d1
      .prepare(
        `SELECT m.org_id, m.role, o.name, o.slug, o.plan AS tier
         FROM org_members m
         JOIN organizations o ON o.id = m.org_id
         WHERE m.user_id = ?1
         ORDER BY m.created_at ASC
         LIMIT 1`,
      )
      .bind(userId)
      .first<{
        org_id: string;
        role: string;
        name: string;
        slug: string;
        tier: string | null;
      }>();

    if (row) {
      return {
        orgId: row.org_id,
        orgName: row.name,
        slug: row.slug,
        role: (row.role || 'member') as OrgRole,
        tier: row.tier || 'free',
        userId,
      };
    }
  } catch {
    // No orgs found
  }

  return null;
}
