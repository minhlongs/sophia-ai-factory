export const dynamic = 'force-dynamic';

import { U06ScreenSwitch } from '@/components/stitch/v2/u06/u06-screen-switch';
import { fetchCurrentUserDashboard } from '@/forest/dashboard/metrics';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyUserReadiness } from '@/tree/readiness/readiness-checker';

interface DashboardRouteProps {
  params?: Promise<{ locale?: string }>;
}

export default async function DashboardRoute({ params }: DashboardRouteProps = {}) {
  const resolvedParams = params ? await params : {};
  const locale = resolvedParams.locale === 'en' ? 'en' : 'vi';
  const user = await getCurrentUser();
  const initialData = user
    ? await fetchCurrentUserDashboard()
    : ({ ok: false, error: 'Unauthenticated' } as const);

  let readiness = null;
  if (user) {
    try {
      readiness = await verifyUserReadiness({
        userId: user.id,
        userEmail: user.email,
        emailVerified: (user as { emailVerified?: boolean }).emailVerified,
      });
    } catch {
      readiness = null;
    }
  }

  return (
    <U06ScreenSwitch
      locale={locale}
      initialData={initialData.ok ? initialData.data : undefined}
      loadFailed={!initialData.ok}
      readiness={readiness}
      user={
        user
          ? {
              name: (user as { name?: string | null }).name ?? null,
              email: user.email ?? null,
              tier: readiness?.tier ?? 'BASIC',
            }
          : null
      }
      isAuthenticated={Boolean(user)}
      embeddedInShell
    />
  );
}
