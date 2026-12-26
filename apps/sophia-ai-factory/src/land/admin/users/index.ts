/**
 * Admin User Management — paginated/searchable GET list and tier/role PATCH.
 *
 * Layer: land/admin/users
 *
 * Endpoints owned:
 *   GET    /api/admin/users
 *   PATCH  /api/admin/users/[id]
 *
 * Auth: platform admin only via requireAdmin (RBAC).
 * Schema/usage verified against migrations 0001/0086/0087/0272:
 *   users(id,email,email_verified,role,...)
 *   user_profiles(user_id,role,subscription_tier,...)
 *   subscriptions(user_id,plan,tier,status,current_period_end,...)
 *   org_members(org_id,user_id,role)
 *   organizations(id,name,...)
 *   user_api_keys(user_id,provider,encrypted_key,...)
 *   admin_audit_log(actor_user_id,action_type,target_user_id,payload,...)
 */

import { z } from 'zod';
import { type D1Client } from '@/seed/db/client';
import { writeAuditLog } from '@/tree/admin/audit-log';
import { getUserTier } from '@/seed/db/get-user-tier';
import { invalidateUserTierCacheAsync, normalizePlanToTier } from '@/seed/db/user-tier-cache';
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  type AdminPatchUserBody,
  type AdminPatchUserResponse,
  type AdminUser,
  type AdminUserListQuery,
  type AdminUserListResponse,
} from './types';
import { readRenderQuota } from './render-quota';

// ── List query validation ──────────────────────────────────────────────────

const ListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(DEFAULT_PAGE),
  pageSize: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  search: z.string().trim().optional(),
});

// ── List helper ────────────────────────────────────────────────────────────

export async function listAdminUsers(
  db: D1Client,
  query: AdminUserListQuery,
): Promise<AdminUserListResponse> {
  const parsed = ListQuerySchema.safeParse(query);
  const page = parsed.success ? parsed.data.page : DEFAULT_PAGE;
  const pageSize = parsed.success ? parsed.data.pageSize : DEFAULT_PAGE_SIZE;
  const offset = (page - 1) * pageSize;
  const search = parsed.success ? parsed.data.search : undefined;

  const like = search ? `%${search}%` : null;

  const baseWhere = search ? 'WHERE u.email LIKE ? OR u.name LIKE ? OR u.id LIKE ?' : '';

  const countSql = `SELECT COUNT(*) AS cnt FROM "user" u ${baseWhere}`;
  const countBind = search ? [like, like, like] : [];

  const countRes = await db.prepare(countSql).bind(...countBind).all<{ cnt: number }>();
  const total = countRes.results?.[0]?.cnt ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const usersSql = `
    SELECT u.id, u.email, u.emailVerified, u.name AS full_name, u.role,
           up.role AS profile_role, up.subscription_tier AS profile_subscription_tier
    FROM "user" u
    LEFT JOIN user_profiles up ON up.user_id = u.id
    ${baseWhere}
    ORDER BY u.createdAt DESC
    LIMIT ? OFFSET ?
  `;
  const usersBind = search ? [like, like, like, pageSize, offset] : [pageSize, offset];

  const usersRes = await db
    .prepare(usersSql)
    .bind(...usersBind)
    .all<{
      id: string;
      email: string;
      emailVerified: number;
      full_name: string | null;
      role: string | null;
      profile_role: string | null;
      profile_subscription_tier: string | null;
    }>();

  const rows: AdminUser[] = [];
  for (const row of usersRes.results ?? []) {
    const tier = await getUserTier(row.id);
    const memberships = await listWorkspaceMemberships(db, row.id);
    const quota = await readRenderQuota(row.id, tier);
    const byokCount = await countConfiguredByok(db, row.id);
    const subscriptionStatus = await latestSubscriptionStatus(db, row.id);

    rows.push({
      id: row.id,
      email: row.email,
      emailVerified: row.emailVerified === 1,
      globalRole: row.role ?? null,
      workspaceMemberships: memberships,
      entitlement: tier,
      subscriptionStatus,
      renderQuota: quota,
      byokConfiguredCount: byokCount,
    });
  }

  return { users: rows, pagination: { page, pageSize, total, totalPages } };
}

/** One search-capable query per row is unavoidable for real-time entitlement
 * (reads D1 directly, never KV) without denormalizing a users-tier cache table. */

async function listWorkspaceMemberships(
  db: D1Client,
  userId: string,
): Promise<AdminUser['workspaceMemberships']> {
  const res = await db
    .prepare(
      `SELECT om.org_id AS workspaceId, o.name AS workspaceName, om.role AS role
       FROM org_members om
       LEFT JOIN organizations o ON o.id = om.org_id
       WHERE om.user_id = ?1
       ORDER BY om.created_at DESC`,
    )
    .bind(userId)
    .all<{ workspaceId: string; workspaceName: string | null; role: string | null }>();
  return res.results ?? [];
}

async function countConfiguredByok(db: D1Client, userId: string): Promise<number> {
  const res = await db
    .prepare('SELECT COUNT(*) AS cnt FROM user_api_keys WHERE user_id = ?1')
    .bind(userId)
    .first<{ cnt: number }>();
  return Number(res?.cnt ?? 0);
}

// ── PATCH helper ───────────────────────────────────────────────────────────

function isMissingColumnError(err: unknown, column: string): boolean {
  const msg = String(err).toLowerCase();
  return (
    (msg.includes('no such column') || msg.includes('has no column named')) &&
    msg.includes(column.toLowerCase())
  );
}

async function provisionPersonalOrg(
  db: D1Client,
  targetUserId: string,
  targetEmail: string,
  nowIsoSql: string,
): Promise<string> {
  const personalOrgId = crypto.randomUUID();
  const slug =
    'ws-' +
    targetUserId
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) +
    '-' +
    personalOrgId.slice(0, 6);
  const orgName = `${targetEmail} Workspace`;

  try {
    await db
      .prepare(
        `INSERT INTO organizations (id, name, slug, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)`,
      )
      .bind(personalOrgId, orgName, slug, nowIsoSql)
      .run();
  } catch (err) {
    if (!isMissingColumnError(err, 'created_at') && !isMissingColumnError(err, 'updated_at')) {
      throw err;
    }
    await db
      .prepare(`INSERT INTO organizations (id, name, slug) VALUES (?1, ?2, ?3)`)
      .bind(personalOrgId, orgName, slug)
      .run();
  }

  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role, created_at) VALUES (?1, ?2, ?3, 'OWNER', ?4)`,
      )
      .bind(crypto.randomUUID(), personalOrgId, targetUserId, nowIsoSql)
      .run();
  } catch (err) {
    if (!isMissingColumnError(err, 'created_at')) {
      throw err;
    }
    await db
      .prepare(
        `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role) VALUES (?1, ?2, ?3, 'OWNER')`,
      )
      .bind(crypto.randomUUID(), personalOrgId, targetUserId)
      .run();
  }

  return personalOrgId;
}

async function captureAuditBefore(
  db: D1Client,
  targetUserId: string,
  targetRole: string | null,
): Promise<Record<string, unknown>> {
  const before: Record<string, unknown> = { role: targetRole };

  try {
    const previousProfile = await db
      .prepare('SELECT subscription_tier, role FROM user_profiles WHERE user_id = ?1 LIMIT 1')
      .bind(targetUserId)
      .first<{ subscription_tier: string | null; role: string | null }>();
    if (previousProfile) {
      before.profileTier = previousProfile.subscription_tier;
      before.profileRole = previousProfile.role;
    }
  } catch {
    // Best-effort snapshot when user_profiles schema is minimal.
  }

  try {
    const previousSub = await db
      .prepare(
        'SELECT COALESCE(tier, plan) AS raw_tier, status, current_period_end FROM subscriptions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1',
      )
      .bind(targetUserId)
      .first<{ raw_tier: string | null; status: string | null; current_period_end: string | null }>();
    if (previousSub) {
      before.subscriptionTier = previousSub.raw_tier;
      before.subscriptionStatus = previousSub.status;
      before.currentPeriodEnd = previousSub.current_period_end;
    }
  } catch {
    try {
      const previousSub = await db
        .prepare(
          'SELECT COALESCE(tier, plan) AS raw_tier, status FROM subscriptions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1',
        )
        .bind(targetUserId)
        .first<{ raw_tier: string | null; status: string | null }>();
      if (previousSub) {
        before.subscriptionTier = previousSub.raw_tier;
        before.subscriptionStatus = previousSub.status;
      }
    } catch {
      // Best-effort snapshot.
    }
  }

  return before;
}

async function upsertUserProfileField(
  db: D1Client,
  targetUserId: string,
  field: 'subscription_tier' | 'role',
  value: string,
  insertRole: 'user' | 'admin',
  insertTier: string,
  nowIsoSql: string,
): Promise<void> {
  const existingProfile = await db
    .prepare('SELECT user_id FROM user_profiles WHERE user_id = ?1 LIMIT 1')
    .bind(targetUserId)
    .first<{ user_id: string }>();

  if (existingProfile) {
    try {
      await db
        .prepare(`UPDATE user_profiles SET ${field} = ?1, updated_at = ?2 WHERE user_id = ?3`)
        .bind(value, nowIsoSql, targetUserId)
        .run();
    } catch (err) {
      if (!isMissingColumnError(err, 'updated_at')) {
        throw err;
      }
      await db
        .prepare(`UPDATE user_profiles SET ${field} = ?1 WHERE user_id = ?2`)
        .bind(value, targetUserId)
        .run();
    }
  } else {
    await db
      .prepare(
        `INSERT INTO user_profiles (id, user_id, role, subscription_tier) VALUES (?1, ?2, ?3, ?4)`,
      )
      .bind(crypto.randomUUID(), targetUserId, insertRole, insertTier)
      .run();
  }
}

async function runWithOptionalColumnFallback(
  column: string,
  primary: () => Promise<unknown>,
  fallback?: () => Promise<unknown>,
): Promise<void> {
  try {
    await primary();
  } catch (err) {
    if (!isMissingColumnError(err, column)) {
      throw err;
    }
    if (fallback) {
      await fallback();
    }
  }
}

async function updateExistingSubscriptionTier(
  db: D1Client,
  targetUserId: string,
  existingId: string,
  plan: string,
  tier: string,
  nowIsoSql: string,
): Promise<void> {
  await runWithOptionalColumnFallback(
    'current_period_end',
    () =>
      db
        .prepare(
          `UPDATE subscriptions SET plan = ?1, tier = ?2, status = 'active', current_period_end = NULL, updated_at = ?3 WHERE id = ?4`,
        )
        .bind(plan, tier, nowIsoSql, existingId)
        .run(),
    () =>
      db
        .prepare(
          `UPDATE subscriptions SET plan = ?1, tier = ?2, status = 'active', updated_at = ?3 WHERE id = ?4`,
        )
        .bind(plan, tier, nowIsoSql, existingId)
        .run(),
  );

  await runWithOptionalColumnFallback('trial_ends_at', () =>
    db
      .prepare(
        `UPDATE subscriptions SET trial_ends_at = NULL WHERE user_id = ?1 AND (id = ?2 OR status = 'active')`,
      )
      .bind(targetUserId, existingId)
      .run(),
  );

  await runWithOptionalColumnFallback(
    'current_period_end',
    () =>
      db
        .prepare(
          `UPDATE subscriptions SET plan = ?1, tier = ?2, current_period_end = NULL, updated_at = ?3 WHERE user_id = ?4 AND id != ?5 AND status = 'active'`,
        )
        .bind(plan, tier, nowIsoSql, targetUserId, existingId)
        .run(),
    () =>
      db
        .prepare(
          `UPDATE subscriptions SET plan = ?1, tier = ?2, updated_at = ?3 WHERE user_id = ?4 AND id != ?5 AND status = 'active'`,
        )
        .bind(plan, tier, nowIsoSql, targetUserId, existingId)
        .run(),
  );
}

async function insertNewSubscriptionTier(
  db: D1Client,
  targetUserId: string,
  targetEmail: string,
  plan: string,
  tier: string,
  nowIsoSql: string,
): Promise<void> {
  const orgRow = await db
    .prepare('SELECT org_id FROM org_members WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1')
    .bind(targetUserId)
    .first<{ org_id: string | null }>();
  const orgId =
    orgRow?.org_id ?? (await provisionPersonalOrg(db, targetUserId, targetEmail, nowIsoSql));

  await runWithOptionalColumnFallback(
    'current_period_end',
    () =>
      db
        .prepare(
          `INSERT INTO subscriptions (id, org_id, user_id, plan, tier, status, current_period_end, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, 'active', NULL, ?6, ?6)`,
        )
        .bind(crypto.randomUUID(), orgId, targetUserId, plan, tier, nowIsoSql)
        .run(),
    () =>
      db
        .prepare(
          `INSERT INTO subscriptions (id, org_id, user_id, plan, tier, status, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, 'active', ?6, ?6)`,
        )
        .bind(crypto.randomUUID(), orgId, targetUserId, plan, tier, nowIsoSql)
        .run(),
  );
}

async function syncSubscriptionForTier(
  db: D1Client,
  targetUserId: string,
  targetEmail: string,
  tier: NonNullable<AdminPatchUserBody['tier']>,
  nowIsoSql: string,
): Promise<void> {
  const plan = tier.toLowerCase();
  const existingRow = await db
    .prepare('SELECT id FROM subscriptions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1')
    .bind(targetUserId)
    .first<{ id: string }>();

  if (existingRow) {
    await updateExistingSubscriptionTier(db, targetUserId, existingRow.id, plan, tier, nowIsoSql);
    return;
  }

  await insertNewSubscriptionTier(db, targetUserId, targetEmail, plan, tier, nowIsoSql);
}

export async function patchAdminUser(
  db: D1Client,
  actorUserId: string,
  targetUserId: string,
  body: AdminPatchUserBody,
): Promise<AdminPatchUserResponse> {
  const applied: AdminPatchUserBody = {};

  // Validate role upfront before any D1 mutation so an invalid role never leaves partial writes.
  if (body.role !== undefined && body.role !== 'user' && body.role !== 'admin') {
    throw new Error(`Invalid role ${body.role}`);
  }

  // Explicit target existence check — never silently upsert.
  const target = await db
    .prepare('SELECT id, email, role FROM "user" WHERE id = ?1')
    .bind(targetUserId)
    .first<{ id: string; email: string; role: string | null }>();
  if (!target || target.role === undefined) {
    const err = new Error(`Target user ${targetUserId} not found`);
    (err as { status?: number }).status = 404;
    throw err;
  }

  const before = await captureAuditBefore(db, targetUserId, target.role);
  const nowIsoSql = new Date().toISOString().replace('T', ' ').slice(0, 19);

  if (body.tier) {
    await syncSubscriptionForTier(db, targetUserId, target.email, body.tier, nowIsoSql);
    const effectiveRole: 'user' | 'admin' =
      body.role ?? (target.role === 'admin' ? 'admin' : 'user');
    await upsertUserProfileField(
      db,
      targetUserId,
      'subscription_tier',
      body.tier,
      effectiveRole,
      body.tier,
      nowIsoSql,
    );
    applied.tier = body.tier;
  }

  if (body.role !== undefined) {
    await db.prepare(`UPDATE "user" SET role = ?1 WHERE id = ?2`).bind(body.role, targetUserId).run();
    const insertTier = applied.tier ?? (await getUserTier(targetUserId));
    await upsertUserProfileField(
      db,
      targetUserId,
      'role',
      body.role,
      body.role,
      insertTier,
      nowIsoSql,
    );
    applied.role = body.role;
  }

  await invalidateUserTierCacheAsync(targetUserId);

  await writeAuditLog({
    actorUserId,
    actionType: 'reset_tier',
    targetUserId,
    payload: { applied, before },
  });

  const afterTier = applied.tier
    ? normalizePlanToTier(applied.tier)
    : await getUserTier(targetUserId);
  const afterStatus = await latestSubscriptionStatus(db, targetUserId);

  return {
    success: true,
    userId: targetUserId,
    applied,
    entitlement: { tier: afterTier, subscriptionStatus: afterStatus },
  };
}

async function latestSubscriptionStatus(
  db: D1Client,
  userId: string,
): Promise<string | null> {
  const res = await db
    .prepare(
      `SELECT status FROM subscriptions WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ status: string | null }>();
  return res?.status ?? null;
}
