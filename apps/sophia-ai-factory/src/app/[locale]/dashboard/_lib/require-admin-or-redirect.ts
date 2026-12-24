import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import type { User } from '@/seed/db/client';

export type RouteLocale = 'vi' | 'en';

export async function resolveRouteLocale(explicitLocale?: string): Promise<RouteLocale> {
  if (explicitLocale === 'en') return 'en';
  if (explicitLocale === 'vi') return 'vi';
  try {
    const reqHeaders = await headers();
    return reqHeaders.get('x-next-intl-locale') === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

/**
 * Gates legacy out-of-flow pages behind platform admin access.
 * - Unauthenticated callers are redirected to `/${locale}/login`.
 * - Non-admin customers are redirected to `/${locale}${customerRedirectPath}`.
 * - Platform admins pass through with `{ user, locale }`.
 */
export async function requireAdminOrRedirect(options: {
  locale?: string;
  customerRedirectPath: '/video-studio' | '/dashboard';
  loginNextPath?: string;
}): Promise<{ user: User; locale: RouteLocale }> {
  const locale = await resolveRouteLocale(options.locale);
  const user = await getCurrentUser();
  if (!user) {
    const nextSuffix = options.loginNextPath
      ? `?next=${encodeURIComponent(`/${locale}${options.loginNextPath}`)}`
      : '';
    redirect(`/${locale}/login${nextSuffix}`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin) {
    redirect(`/${locale}${options.customerRedirectPath}`);
  }

  return { user, locale };
}
