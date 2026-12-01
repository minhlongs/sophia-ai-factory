import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  type A01AuditEvent,
  type A01Locale,
  type A01RecentSignup,
  type A01Telemetry,
} from '@/components/stitch/v2/a01/a01-contract';
import { A01OverviewPanel } from '@/components/stitch/v2/a01/a01-overview-panel';
import { A01ScreenSwitch } from '@/components/stitch/v2/a01/a01-screen-switch';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import { getPublishingQuiescenceState } from '@/tree/publishing/quiescence-store';

export const dynamic = 'force-dynamic';

interface CountRow {
  total: number | null;
}

interface RawAuditRow {
  id: string;
  action_type: string;
  actor_user_id: string;
  created_at: number | string | null;
}

interface RawSignupRow {
  user_id: string;
  subscription_tier?: string | null;
  role?: string | null;
  created_at: string | number | null;
  email?: string | null;
  name?: string | null;
}

interface AdminDashboardData {
  telemetry: A01Telemetry;
  recentSignups: A01RecentSignup[];
  signupsLoadFailed: boolean;
}

function resolveLocaleFromHeader(rawLocale: string | null): A01Locale {
  return rawLocale === 'en' ? 'en' : 'vi';
}

async function queryCount(sql: string): Promise<{ value: number; ok: boolean }> {
  try {
    const db = await getD1();
    if (!db) {
      return { value: 0, ok: false };
    }
    const row = await db.prepare(sql).first<CountRow>();
    return { value: Number(row?.total ?? 0), ok: true };
  } catch {
    return { value: 0, ok: false };
  }
}

async function queryPendingPayoutsCount(): Promise<{ value: number; ok: boolean }> {
  try {
    const db = await getD1();
    if (!db) {
      return { value: 0, ok: false };
    }
    try {
      const row = await db
        .prepare("SELECT COUNT(*) AS total FROM affiliate_payouts WHERE status = 'pending_approval'")
        .first<CountRow>();
      return { value: Number(row?.total ?? 0), ok: true };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.toLowerCase().includes('no such table')) {
        return { value: 0, ok: true };
      }
      return { value: 0, ok: false };
    }
  } catch {
    return { value: 0, ok: false };
  }
}

async function queryRecentAuditEvents(): Promise<{ events: A01AuditEvent[]; ok: boolean }> {
  try {
    const db = await getD1();
    if (!db) {
      return { events: [], ok: false };
    }
    const result = await db
      .prepare(
        'SELECT id, action_type, actor_user_id, created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 4',
      )
      .all<RawAuditRow>();
    const rows = result.results ?? [];
    const events: A01AuditEvent[] = rows.map((row) => ({
      id: String(row.id),
      actionType: String(row.action_type),
      actorUserId: String(row.actor_user_id),
      createdAtEpoch: Number(row.created_at ?? 0),
    }));
    return { events, ok: true };
  } catch {
    return { events: [], ok: false };
  }
}

function mapSignupRow(row: RawSignupRow): A01RecentSignup {
  const email = typeof row.email === 'string' && row.email.trim().length > 0 ? row.email.trim() : null;
  const name = typeof row.name === 'string' && row.name.trim().length > 0 ? row.name.trim() : null;
  const userId = String(row.user_id);
  const tier =
    typeof row.subscription_tier === 'string' && row.subscription_tier.trim().length > 0
      ? row.subscription_tier.trim().toUpperCase()
      : 'BASIC';
  const role =
    typeof row.role === 'string' && row.role.trim().length > 0 ? row.role.trim() : 'user';

  return {
    userId,
    displayLabel: email ?? name ?? userId,
    tier,
    role,
    createdAtRaw: row.created_at ?? null,
  };
}

async function queryRecentSignups(): Promise<{ signups: A01RecentSignup[]; ok: boolean }> {
  try {
    const db = await getD1();
    if (!db) {
      return { signups: [], ok: false };
    }
    try {
      const joined = await db
        .prepare(
          'SELECT up.user_id, up.subscription_tier, up.role, up.created_at, u.email, u.name FROM user_profiles up LEFT JOIN "user" u ON u.id = up.user_id ORDER BY up.created_at DESC LIMIT 5',
        )
        .all<RawSignupRow>();
      return { signups: (joined.results ?? []).map(mapSignupRow), ok: true };
    } catch {
      const fallback = await db
        .prepare(
          'SELECT user_id, subscription_tier, role, created_at FROM user_profiles ORDER BY created_at DESC LIMIT 5',
        )
        .all<RawSignupRow>();
      return { signups: (fallback.results ?? []).map(mapSignupRow), ok: true };
    }
  } catch {
    return { signups: [], ok: false };
  }
}

async function loadAdminDashboardData(operatorEmail: string | null): Promise<AdminDashboardData> {
  const [usersResult, subsResult, payoutsResult, auditResult, signupsResult, quiescence] =
    await Promise.all([
      queryCount('SELECT COUNT(*) AS total FROM user_profiles'),
      queryCount("SELECT COUNT(*) AS total FROM subscriptions WHERE status = 'active'"),
      queryPendingPayoutsCount(),
      queryRecentAuditEvents(),
      queryRecentSignups(),
      getPublishingQuiescenceState().catch(() => ({ active: false, known: false })),
    ]);

  const deploySha = process.env.COMMIT_SHA ? process.env.COMMIT_SHA.slice(0, 8) : null;
  const dataLoadFailed =
    !usersResult.ok ||
    !subsResult.ok ||
    !payoutsResult.ok ||
    !auditResult.ok ||
    !signupsResult.ok;

  return {
    telemetry: {
      totalUsersCount: usersResult.value,
      activeSubscriptionsCount: subsResult.value,
      pendingPayoutsCount: payoutsResult.value,
      quiescenceActive: quiescence.active,
      quiescenceKnown: quiescence.known,
      deploySha,
      operatorEmail,
      recentAuditEvents: auditResult.events,
      dataLoadFailed,
    },
    recentSignups: signupsResult.signups,
    signupsLoadFailed: !signupsResult.ok,
  };
}

export default async function AdminRoute() {
  const headerList = await headers();
  const resolvedLocale = resolveLocaleFromHeader(headerList.get('x-next-intl-locale'));

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/admin`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  const { telemetry, recentSignups, signupsLoadFailed } = await loadAdminDashboardData(
    user.email ?? null,
  );

  return (
    <main className="min-h-screen w-full">
      <A01ScreenSwitch
        locale={resolvedLocale}
        telemetry={telemetry}
        overviewSlot={
          <A01OverviewPanel
            locale={resolvedLocale}
            telemetry={telemetry}
            recentSignups={recentSignups}
            signupsLoadFailed={signupsLoadFailed}
          />
        }
      />
    </main>
  );
}
