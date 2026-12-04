'use server';

/**
 * Operator User Management route — Admin shell A01 extension.
 *
 * Route: /admin/users
 * Server component gate: resolves locale from middleware header, enforces
 * Better Auth + Admin RBAC, loads bilingual translations, then mounts the
 * client-side user management view backed by GET /api/admin/users and
 * PATCH /api/admin/users/[id].
 *
 * @module app/(app)/admin/users/page
 */

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { AdminUsersViewClient } from '@/components/stitch/v2/admin-users/admin-users-view';

export const dynamic = 'force-dynamic';

export default async function AdminUsersRoute() {
  const headerList = await headers();
  const resolvedLocale = headerList.get('x-next-intl-locale')?.toLowerCase() === 'en'
    ? 'en'
    : 'vi';
  const t = await getTranslations('admin.users');

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login?redirect=/admin/users`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin && user.role !== 'admin') {
    redirect(`/${resolvedLocale}/dashboard?error=admin_required`);
  }

  return (
    <main className="min-h-screen w-full">
      <AdminUsersViewClient translations={t} />
    </main>
  );
}
