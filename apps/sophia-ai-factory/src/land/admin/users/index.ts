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
import { normalizePlanToTier } from '@/seed/db/user-tier-cache';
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

export async function patchAdminUser(
  db: D1Client,
  actorUserId: string,
  targetUserId: string,
  body: AdminPatchUserBody,
): Promise<AdminPatchUserResponse> {
  const applied: AdminPatchUserBody = {};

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

  const before: Record<string, unknown> = { role: target.role };

  if (body.tier) {
    const plan = body.tier.toLowerCase();
    const tier = body.tier;
    const existingRow = await db
      .prepare('SELECT id FROM subscriptions WHERE user_id = ?1 ORDER BY updated_at DESC LIMIT 1')
      .bind(targetUserId)
      .first<{ id: string }>();

    const now = Math.floor(Date.now() / 1000);
    const orgRow = await db
      .prepare('SELECT org_id FROM org_members WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 1')
      .bind(targetUserId)
      .first<{ org_id: string | null }>();
    if (existingRow) {
      await db
        .prepare(
          `UPDATE subscriptions SET plan = ?1, tier = ?2, status = 'active', updated_at = ?3 WHERE id = ?4`,
        )
        .bind(plan, tier, now, existingRow.id)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO subscriptions (id, org_id, user_id, plan, tier, status, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, 'active', ?6, ?7)`,
        )
        .bind(
          crypto.randomUUID(),
          orgRow?.org_id ?? null,
          targetUserId,
          plan,
          tier,
          now,
          now,
        )
        .run();
    }
    applied.tier = tier;
  }

  if (body.role !== undefined) {
    if (body.role !== 'user' && body.role !== 'admin') {
      throw new Error(`Invalid role ${body.role}`);
    }
    await db.prepare(`UPDATE "user" SET role = ?1 WHERE id = ?2`).bind(body.role, targetUserId).run();
    applied.role = body.role;
  }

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
      `SELECT status FROM subscriptions WHERE user_id = ?1 ORDER BY updated_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ status: string | null }>();
  return res?.status ?? null;
}
