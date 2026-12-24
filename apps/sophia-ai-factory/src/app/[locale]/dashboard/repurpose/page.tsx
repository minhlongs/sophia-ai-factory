export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getTranslations } from 'next-intl/server';
import { RepurposeWorkflowClient } from '@/app/(app)/dashboard/repurpose/RepurposeWorkflowClient';
import { U21ScreenSwitch } from '@/components/stitch/v2/u21/u21-screen-switch';
import type { U21Locale } from '@/components/stitch/v2/u21/u21-contract';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';

interface RepurposeJobRow {
  id: string;
  sourceVideoId: string;
  userId: string;
  status: string;
  createdAt: string | number | null;
}

interface RepurposeWorkflowPageProps {
  params?: Promise<{ locale: string }>;
}

export default async function RepurposeWorkflowPage({ params }: RepurposeWorkflowPageProps = {}) {
  const resolvedParams = params ? await params : undefined;
  const { user, locale } = await requireAdminOrRedirect({
    locale: resolvedParams?.locale,
    customerRedirectPath: '/dashboard',
  });
  const resolvedLocale: U21Locale = locale;

  const t = await getTranslations('dashboard.repurpose');
  const d1 = createServerClient();
  const workspaceId = (await resolveOrgId(user.id, d1)) ?? '';

  let jobRows: RepurposeJobRow[] = [];
  if (workspaceId) {
    try {
      const jobs = await d1
        .prepare(
          `SELECT id, source_video_id AS sourceVideoId, user_id AS userId,
                  status, created_at AS createdAt
           FROM repurpose_jobs
           WHERE user_id = ?1
           ORDER BY created_at DESC`,
        )
        .bind(user.id)
        .all<RepurposeJobRow>();
      jobRows = jobs.results ?? [];
    } catch {
      jobRows = [];
    }
  }

  return (
    <U21ScreenSwitch
      locale={resolvedLocale}
      jobs={jobRows}
      workflowSlot={
        <Suspense fallback={<div className="p-8 text-center text-muted-foreground">{t('loading')}</div>}>
          <RepurposeWorkflowClient jobs={jobRows} userId={user.id} locale={resolvedLocale} />
        </Suspense>
      }
    />
  );
}