export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { getTranslations } from 'next-intl/server';
import { ScheduleManagementClient } from '@/app/(app)/dashboard/publish/schedule/ScheduleManagementClient';
import { U22ScreenSwitch } from '@/components/stitch/v2/u22/u22-screen-switch';
import type { U22Locale } from '@/components/stitch/v2/u22/u22-contract';

interface ScheduledPublishJobRow {
  id: string;
  videoId: string;
  target: string;
  provider: string;
  status: string;
  caption: string | null;
  scheduledAt: number;
  createdAt: number;
  retryCount: number;
}

export default async function ScheduleManagementPage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U22Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

  const t = await getTranslations('dashboard.publish');
  let workspaceId = user.id;
  let initialJobs: ScheduledPublishJobRow[] = [];

  try {
    const d1 = createServerClient();
    workspaceId = (await resolveOrgId(user.id, d1)) ?? user.id;

    const scheduled = await d1
      .prepare(
        `SELECT pj.id, pj.video_id AS videoId, pj.channel_id AS target,
                pj.provider, pj.status, pj.caption, pj.scheduled_at AS scheduledAt,
                pj.created_at AS createdAt, pj.retry_count AS retryCount
         FROM publishing_jobs pj
         WHERE pj.tenant_id = ?1 AND pj.status = 'scheduled'
         ORDER BY pj.scheduled_at ASC`,
      )
      .bind(workspaceId)
      .all<ScheduledPublishJobRow>();
    initialJobs = scheduled.results ?? [];
  } catch (err) {
    logger.error(
      '[ScheduleManagementPage] Failed to load scheduled publishing jobs',
      err instanceof Error ? err : new Error(String(err)),
    );
    initialJobs = [];
  }

  const nowMs = Date.now();

  return (
    <U22ScreenSwitch
      locale={resolvedLocale}
      jobs={initialJobs}
      nowMs={nowMs}
      scheduleSlot={
        <Suspense
          fallback={
            <div className="p-8 text-center text-on-surface-variant">
              {t('loading')}
            </div>
          }
        >
          <ScheduleManagementClient
            workspaceId={workspaceId}
            initialJobs={initialJobs}
          />
        </Suspense>
      }
    />
  );
}
