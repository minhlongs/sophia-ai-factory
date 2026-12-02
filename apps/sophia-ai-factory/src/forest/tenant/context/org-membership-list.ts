/**
 * Organization Membership Listing Helper
 *
 * Layer: forest/tenant/context
 * @module forest/tenant/context/org-membership-list
 */

import { getMaxSeatsForTier } from '@/seed/config/tiers/seat-quotas';
import { getD1, type D1Database } from '@/seed/db/client';
import type { OrgRole } from '@/seed/types/rbac-matrix';
import type { UserOrgMembership } from './types';

export async function listUserOrganizations(
  userId: string,
  activeOrgId?: string | null,
  dbClient?: D1Database | null,
): Promise<UserOrgMembership[]> {
  if (!userId) return [];
  const d1 = dbClient ?? (await getD1());
  if (!d1) return [];

  try {
    const { results } = await d1
      .prepare(
        `SELECT
           o.*,
           m.org_id, m.role, m.created_at
         FROM organization_members m
         JOIN organizations o ON o.id = m.org_id
         WHERE m.user_id = ?1
         ORDER BY m.created_at ASC`,
      )
      .bind(userId)
      .all<{
        org_id: string;
        role: string;
        created_at: number;
        name: string;
        slug: string;
        plan?: string | null;
        tier?: string | null;
        max_seats?: number | null;
      }>();

    if (results && results.length > 0) {
      return results.map((r) => {
        const tier = r.plan ?? r.tier ?? 'free';
        const maxSeats = typeof r.max_seats === 'number' ? r.max_seats : getMaxSeatsForTier(tier);
        return {
          orgId: r.org_id,
          orgName: r.name,
          slug: r.slug,
          role: (typeof r.role === 'string' ? r.role.trim() : '') as OrgRole,
          tier,
          maxSeats,
          isOwner: r.role === 'owner',
          isActiveContext: r.org_id === activeOrgId,
          joinedAt: r.created_at,
        };
      });
    }
  } catch {
    // Fallback to legacy schema
  }

  try {
    const { results: legacyResults } = await d1
      .prepare(
        `SELECT o.*, m.org_id, m.role
         FROM org_members m
         JOIN organizations o ON o.id = m.org_id
         WHERE m.user_id = ?1
         ORDER BY m.created_at ASC`,
      )
      .bind(userId)
      .all<{
        org_id: string;
        role: string;
        name: string;
        slug: string;
        plan?: string | null;
        tier?: string | null;
        max_seats?: number | null;
      }>();

    return (legacyResults || []).map((r) => {
      const tier = r.plan ?? r.tier ?? 'free';
      const maxSeats = typeof r.max_seats === 'number' ? r.max_seats : getMaxSeatsForTier(tier);
      return {
        orgId: r.org_id,
        orgName: r.name,
        slug: r.slug,
        role: (r.role || 'member') as OrgRole,
        tier,
        maxSeats,
        isOwner: r.role === 'owner',
        isActiveContext: r.org_id === activeOrgId,
        joinedAt: Date.now(),
      };
    });
  } catch {
    return [];
  }
}
