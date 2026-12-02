/**
 * Organization Invitation Acceptor — member insertion with CAS rollback
 * Layer: tree/organizations
 */

import { getMaxSeatsForTier } from '@/seed/config/tiers/seat-quotas';
import type { D1Database } from '@/seed/db/client';
import type { OrgInvitationLookup } from './types';

async function resolveOrganizationSeatLimit(db: D1Database, orgId: string): Promise<number> {
  const org = await db
    .prepare('SELECT * FROM organizations WHERE id = ?1 LIMIT 1')
    .bind(orgId)
    .first<{ max_seats?: number | null; plan?: string | null; tier?: string | null }>();
  if (!org) {
    return 0;
  }
  const maxSeats =
    typeof org.max_seats === 'number'
      ? org.max_seats
      : getMaxSeatsForTier(org.plan ?? org.tier ?? 'free');
  return maxSeats;
}

async function rollbackCasClaim(db: D1Database, targetTable: string, invitationId: string): Promise<void> {
  try {
    await db
      .prepare(`UPDATE ${targetTable} SET status = 'pending', accepted_at = NULL WHERE id = ?1`)
      .bind(invitationId)
      .run();
  } catch {}
}

async function insertMemberToOrganizationMembers(
  db: D1Database,
  invitation: OrgInvitationLookup,
  userId: string,
  memberId: string,
  now: number,
  maxSeats: number,
): Promise<boolean> {
  try {
    const insertResult = await db
      .prepare(
        `INSERT INTO organization_members (id, org_id, user_id, role, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6
         WHERE EXISTS (SELECT 1 FROM organizations WHERE id = ?2)
           AND (SELECT COUNT(*) FROM organization_members WHERE org_id = ?2) < ?7`
      )
      .bind(memberId, invitation.org_id, userId, invitation.role, now, now, maxSeats)
      .run();

    const insertChanges = insertResult.meta?.changes ?? (insertResult as { changes?: number }).changes ?? 0;
    if (insertChanges === 0) {
      throw new Error('SEAT_QUOTA_EXCEEDED: Organization is full');
    }
    return true;
  } catch (err: unknown) {
    const errStr = err instanceof Error ? err.message : String(err);
    if (errStr.includes('SEAT_QUOTA_EXCEEDED') || errStr.toLowerCase().includes('unique')) {
      throw err;
    }
    return false;
  }
}

async function insertMemberToOrgMembers(
  db: D1Database,
  invitation: OrgInvitationLookup,
  userId: string,
  memberId: string,
  now: number,
  maxSeats: number,
): Promise<void> {
  const insertResult = await db
    .prepare(
      `INSERT INTO org_members (id, org_id, user_id, role, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5
       WHERE EXISTS (SELECT 1 FROM organizations WHERE id = ?2)
         AND (SELECT COUNT(*) FROM org_members WHERE org_id = ?2) < ?6`
    )
    .bind(memberId, invitation.org_id, userId, invitation.role, now, maxSeats)
    .run();

  const insertChanges = insertResult.meta?.changes ?? (insertResult as { changes?: number }).changes ?? 0;
  if (insertChanges === 0) {
    throw new Error('SEAT_QUOTA_EXCEEDED: Organization is full');
  }
}

export async function insertMemberWithRollback(
  db: D1Database,
  targetTable: string,
  invitation: OrgInvitationLookup,
  userId: string,
  now: number,
): Promise<void> {
  const memberId = `mem_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  try {
    const maxSeats = await resolveOrganizationSeatLimit(db, invitation.org_id);
    const inserted = await insertMemberToOrganizationMembers(
      db,
      invitation,
      userId,
      memberId,
      now,
      maxSeats,
    );
    if (!inserted) {
      await insertMemberToOrgMembers(db, invitation, userId, memberId, now, maxSeats);
    }
  } catch (err: unknown) {
    await rollbackCasClaim(db, targetTable, invitation.id);
    throw err;
  }
}
