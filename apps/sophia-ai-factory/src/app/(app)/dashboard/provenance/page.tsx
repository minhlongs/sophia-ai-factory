export const dynamic = 'force-dynamic';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getD1 } from '@/seed/db/client';
import { ProvenanceChainClient } from '@/components/stitch/screens/provenance/provenance-chain-client';
import { U20ScreenSwitch } from '@/components/stitch/v2/u20/u20-screen-switch';
import type {
  U20Locale,
  U20RecentRecord,
  U20TelemetryStats,
} from '@/components/stitch/v2/u20/u20-contract';

interface ProvenanceSummaryRow {
  total_records: number | null;
  distinct_assets: number | null;
  approved_count: number | null;
  derived_count: number | null;
  agent_count: number | null;
  human_count: number | null;
}

interface ProvenanceRecentRow {
  id: string;
  asset_id: string;
  action: string;
  actor_type: string;
  model: string | null;
  source_asset_id: string | null;
  created_at: number;
}

export default async function ProvenancePage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U20Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

  const workspaceId = (await resolveOrgId(user.id)) ?? '';

  let stats: U20TelemetryStats = {
    workspaceId,
    totalRecordsCount: 0,
    distinctAssetsCount: 0,
    approvedOrPublishedCount: 0,
    derivedCount: 0,
    agentActorsCount: 0,
    humanActorsCount: 0,
    recentRecords: [],
  };

  if (workspaceId) {
    try {
      const db = await getD1();
      if (db) {
        const [summary, recent] = await Promise.all([
          db
            .prepare(
              `SELECT
                 COUNT(*) AS total_records,
                 COUNT(DISTINCT asset_id) AS distinct_assets,
                 SUM(CASE WHEN action IN ('approved', 'published') THEN 1 ELSE 0 END) AS approved_count,
                 SUM(CASE WHEN derivative_of IS NOT NULL OR action = 'derived' THEN 1 ELSE 0 END) AS derived_count,
                 SUM(CASE WHEN actor_type = 'agent' THEN 1 ELSE 0 END) AS agent_count,
                 SUM(CASE WHEN actor_type = 'human' THEN 1 ELSE 0 END) AS human_count
               FROM provenance_records
               WHERE workspace_id = ?1`,
            )
            .bind(workspaceId)
            .first<ProvenanceSummaryRow>(),
          db
            .prepare(
              `SELECT id, asset_id, action, actor_type, model, source_asset_id, created_at
               FROM provenance_records
               WHERE workspace_id = ?1
               ORDER BY created_at DESC
               LIMIT 6`,
            )
            .bind(workspaceId)
            .all<ProvenanceRecentRow>(),
        ]);

        const recentRecords: U20RecentRecord[] = (recent.results ?? []).map((row) => ({
          id: row.id,
          assetId: row.asset_id,
          action: row.action,
          actorType: row.actor_type === 'agent' ? 'agent' : 'human',
          model: row.model,
          sourceAssetId: row.source_asset_id,
          createdAt: row.created_at,
        }));

        stats = {
          workspaceId,
          totalRecordsCount: Number(summary?.total_records ?? 0),
          distinctAssetsCount: Number(summary?.distinct_assets ?? 0),
          approvedOrPublishedCount: Number(summary?.approved_count ?? 0),
          derivedCount: Number(summary?.derived_count ?? 0),
          agentActorsCount: Number(summary?.agent_count ?? 0),
          humanActorsCount: Number(summary?.human_count ?? 0),
          recentRecords,
        };
      }
    } catch {
      // Defaults gracefully when D1 is unavailable or table is empty
    }
  }

  return (
    <U20ScreenSwitch
      locale={resolvedLocale}
      stats={stats}
      provenanceSlot={<ProvenanceChainClient workspaceId={workspaceId} />}
    />
  );
}
