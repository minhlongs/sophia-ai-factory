export const dynamic = 'force-dynamic';

import { U06ScreenSwitch } from '@/components/stitch/v2/u06/u06-screen-switch';
import { OpcCommanderMorningBrief } from '@/components/opc/opc-commander-morning-brief';
import {
  createEmptyOpcWorkspaceSummary,
  loadOpcWorkspaceSummary,
} from '@/forest/b2b-vault/opc-workspace-summary';
import { fetchCurrentUserDashboard } from '@/forest/dashboard/metrics';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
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
  let vaultSummary = createEmptyOpcWorkspaceSummary();
  if (user) {
    try {
      const [resolvedReadiness, db] = await Promise.all([
        verifyUserReadiness({
          userId: user.id,
          userEmail: user.email,
          emailVerified: (user as { emailVerified?: boolean }).emailVerified,
        }).catch(() => null),
        getD1().catch(() => null),
      ]);
      readiness = resolvedReadiness;
      if (db) {
        const workspaceId = (await resolveOrgId(user.id, db).catch(() => null)) ?? user.id;
        vaultSummary = await loadOpcWorkspaceSummary(db, {
          userId: user.id,
          userRole: (user as { role?: string | null }).role ?? null,
          workspaceId,
        });
      }
    } catch {
      readiness = null;
    }
  }

  const campaignMetrics = initialData.ok ? initialData.data.campaignMetrics : undefined;

  return (
    <div className="space-y-4">
      {user && (
        <OpcCommanderMorningBrief
          locale={locale}
          byokReady={Boolean(readiness?.byokEncrypted)}
          activeCampaignsCount={campaignMetrics?.activeCampaigns ?? 0}
          totalVideosGenerated={campaignMetrics?.totalVideosGenerated ?? 0}
          vaultSummary={vaultSummary}
        />
      )}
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
    </div>
  );
}
