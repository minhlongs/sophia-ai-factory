export const dynamic = 'force-dynamic';

import DashboardPage from '@/components/stitch/screens/dashboard/dashboard-page';
import { U06ScreenSwitch } from '@/components/stitch/v2/u06/u06-screen-switch';
import { fetchCurrentUserDashboard } from '@/forest/dashboard/metrics';
import { getCurrentUser } from '@/seed/auth/better-auth-session';

export default async function DashboardRoute() {
  const user = await getCurrentUser();
  const initialData = user ? await fetchCurrentUserDashboard() : { ok: false, error: 'Unauthenticated' } as const;
  const userName = user?.email ?? null;

  return (
    <U06ScreenSwitch
      userName={userName}
      isAuthenticated={Boolean(user)}
      dashboardSlot={
        <DashboardPage
          initialData={initialData.ok ? initialData.data : undefined}
          loadFailed={Boolean(user && !initialData.ok)}
        />
      }
    />
  );
}
