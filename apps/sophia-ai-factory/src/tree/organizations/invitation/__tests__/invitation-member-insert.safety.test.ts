import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { insertMemberWithRollback } from '../invitation-member-insert';
import type { OrgInvitationLookup } from '../types';

interface RecordedQuery {
  sql: string;
  args: unknown[];
}

function createMockDb(options: {
  plan?: string | null;
  tier?: string | null;
  maxSeats?: number | null;
  orgExists?: boolean;
  organizationMembersChanges?: number;
  organizationMembersThrows?: Error;
  orgMembersChanges?: number;
}) {
  const queries: RecordedQuery[] = [];
  const {
    plan,
    tier,
    maxSeats,
    orgExists = true,
    organizationMembersChanges = 1,
    organizationMembersThrows,
    orgMembersChanges = 1,
  } = options;

  const db = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          queries.push({ sql, args });
          return {
            async first<T>() {
              if (sql.includes('SELECT * FROM organizations WHERE id = ?1 LIMIT 1')) {
                if (!orgExists) return null as T;
                return {
                  ...(plan !== undefined ? { plan } : {}),
                  ...(tier !== undefined ? { tier } : {}),
                  ...(maxSeats !== undefined ? { max_seats: maxSeats } : {}),
                } as T;
              }
              return null as T;
            },
            async run() {
              if (sql.includes('INSERT INTO organization_members')) {
                if (organizationMembersThrows) {
                  throw organizationMembersThrows;
                }
                return { success: true, meta: { changes: organizationMembersChanges } };
              }
              if (sql.includes('INSERT INTO org_members')) {
                return { success: true, meta: { changes: orgMembersChanges } };
              }
              return { success: true, meta: { changes: 1 } };
            },
          };
        },
      };
    },
  } as unknown as D1Database;

  return { db, queries };
}

const baseInvitation: OrgInvitationLookup = {
  id: 'inv_123',
  org_id: 'org_abc',
  email: 'member@example.com',
  role: 'creator',
  status: 'pending',
  expires_at: Date.now() + 60_000,
};

describe('insertMemberWithRollback schema safety', () => {
  it('resolves seat limit from organizations.plan via SELECT * without explicitly referencing max_seats', async () => {
    const { db, queries } = createMockDb({ plan: 'pro', organizationMembersChanges: 1 });

    await insertMemberWithRollback(db, 'org_invitations', baseInvitation, 'usr_1', 1700000000);

    expect(queries.some((q) => q.sql.includes('max_seats'))).toBe(false);
    expect(queries[0]?.sql).toContain('SELECT * FROM organizations WHERE id = ?1 LIMIT 1');
    expect(queries[1]?.sql).toContain('INSERT INTO organization_members');
    expect(queries[1]?.args.at(-1)).toBe(5);
  });

  it('prefers numeric max_seats when present and falls back to tier when plan is absent', async () => {
    const withMaxSeats = createMockDb({ maxSeats: 12, plan: 'free', organizationMembersChanges: 1 });
    await insertMemberWithRollback(withMaxSeats.db, 'org_invitations', baseInvitation, 'usr_1a', 1700000000);
    expect(withMaxSeats.queries[1]?.args.at(-1)).toBe(12);

    const withTier = createMockDb({ tier: 'pro', organizationMembersChanges: 1 });
    await insertMemberWithRollback(withTier.db, 'org_invitations', baseInvitation, 'usr_1b', 1700000000);
    expect(withTier.queries[1]?.args.at(-1)).toBe(5);
  });

  it('enforces seat quota atomically and rolls back CAS claim when full', async () => {
    const { db, queries } = createMockDb({ plan: 'free', organizationMembersChanges: 0 });

    await expect(
      insertMemberWithRollback(db, 'org_invitations', baseInvitation, 'usr_2', 1700000000),
    ).rejects.toThrow('SEAT_QUOTA_EXCEEDED');

    expect(queries[1]?.args.at(-1)).toBe(1);
    expect(queries.some((q) => q.sql.includes("UPDATE org_invitations SET status = 'pending'"))).toBe(true);
  });

  it('falls back to org_members with canonical seat limit when organization_members is unavailable', async () => {
    const { db, queries } = createMockDb({
      plan: 'master',
      organizationMembersThrows: new Error('no such table: organization_members'),
      orgMembersChanges: 1,
    });

    await insertMemberWithRollback(db, 'org_invitations', baseInvitation, 'usr_3', 1700000000);

    expect(queries.some((q) => q.sql.includes('max_seats'))).toBe(false);
    const fallbackQuery = queries.find((q) => q.sql.includes('INSERT INTO org_members'));
    expect(fallbackQuery).toBeDefined();
    expect(fallbackQuery?.args.at(-1)).toBe(999);
  });

  it('fails closed with seat quota error and CAS rollback when organization does not exist', async () => {
    const { db, queries } = createMockDb({ orgExists: false, organizationMembersChanges: 0 });
    const spy = vi.spyOn(db, 'prepare');

    await expect(
      insertMemberWithRollback(db, 'org_invitations', baseInvitation, 'usr_4', 1700000000),
    ).rejects.toThrow('SEAT_QUOTA_EXCEEDED');

    expect(spy).toHaveBeenCalled();
    expect(queries[1]?.args.at(-1)).toBe(0);
    expect(queries.some((q) => q.sql.includes("UPDATE org_invitations SET status = 'pending'"))).toBe(true);
  });
});
