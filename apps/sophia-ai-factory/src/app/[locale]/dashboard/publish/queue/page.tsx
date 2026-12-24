export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import {
  DashboardSubnavPills,
  PUBLISHING_SUBNAV_ITEMS,
} from '@/forest/dashboard/dashboard-subnav-pills';
import { U23ScreenSwitch } from '@/components/stitch/v2/u23/u23-screen-switch';
import type {
  U23Locale,
  U23QueueJobStatus,
  U23QueueJobSummary,
} from '@/components/stitch/v2/u23/u23-contract';
import { PublishQueueClient } from './PublishQueueClient';

interface PublishQueuePageProps {
  params: Promise<{ locale: string }>;
}

interface QueueSummaryRow {
  id: string;
  videoId: string;
  target: string;
  provider: string;
  status: string;
  caption: string | null;
  scheduledAt: number;
  createdAt: number;
  retryCount: number;
  errorDetail: string | null;
  videoTitle: string | null;
  pendingApprovalPlatform: string | null;
}

const VALID_JOB_STATUSES: ReadonlySet<U23QueueJobStatus> = new Set<U23QueueJobStatus>([
  'pending',
  'scheduled',
  'uploading',
  'processing',
  'live',
  'sent',
  'failed',
  'pending_approval',
]);

function normalizeJobStatus(
  rawStatus: string,
  pendingApprovalPlatform: string | null,
): U23QueueJobStatus {
  const isTerminal =
    rawStatus === 'live' || rawStatus === 'sent' || rawStatus === 'failed';
  if (!isTerminal && pendingApprovalPlatform) {
    return 'pending_approval';
  }
  if (VALID_JOB_STATUSES.has(rawStatus as U23QueueJobStatus)) {
    return rawStatus as U23QueueJobStatus;
  }
  return 'pending';
}

export async function generateMetadata({
  params,
}: PublishQueuePageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: U23Locale = rawLocale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale, namespace: 'publish.queue' });
  return {
    title: t('title'),
    description: t('subtitle'),
  };
}

export default async function PublishQueuePage({
  params,
}: PublishQueuePageProps) {
  const { locale: rawLocale } = await params;
  const locale: U23Locale = rawLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }

  const t = await getTranslations({ locale, namespace: 'publish.queue' });
  const d1 = createServerClient();
  const workspaceId = (await resolveOrgId(user.id, d1)) ?? '';

  let initialJobs: U23QueueJobSummary[] = [];
  let activeChannelCount = 0;
  let showApprovalBanner = false;

  if (workspaceId) {
    try {
      const approvalRow = await d1
        .prepare(
          `SELECT whatsapp_approved FROM whatsapp_templates
           WHERE user_id = ?1 ORDER BY is_default DESC LIMIT 1`,
        )
        .bind(user.id)
        .first<{ whatsapp_approved: number }>();
      showApprovalBanner = !approvalRow || approvalRow.whatsapp_approved !== 1;
    } catch {
      showApprovalBanner = false;
    }

    try {
      const channelCountRow = await d1
        .prepare(
          `SELECT COUNT(*) AS count FROM channel_accounts
           WHERE tenant_id = ?1 AND (status IS NULL OR status = 'active')`,
        )
        .bind(workspaceId)
        .first<{ count: number }>();
      activeChannelCount = Number(channelCountRow?.count ?? 0);
    } catch {
      activeChannelCount = 0;
    }

    try {
      const rows = await d1
        .prepare(
          `SELECT
             pj.id,
             pj.video_id AS videoId,
             pj.channel_id AS target,
             pj.provider,
             pj.status,
             pj.caption,
             pj.scheduled_at AS scheduledAt,
             pj.created_at AS createdAt,
             pj.retry_count AS retryCount,
             pj.error AS errorDetail,
             v.title AS videoTitle,
             pl.platform AS pendingApprovalPlatform
           FROM publishing_jobs pj
           LEFT JOIN videos v ON v.id = pj.video_id
           LEFT JOIN (
             SELECT DISTINCT tenant_id, channel_id, platform
             FROM publish_ledger
             WHERE decision = 'pending'
           ) pl ON pl.tenant_id = pj.tenant_id AND pl.channel_id = pj.channel_id AND pl.platform = pj.provider
           WHERE pj.tenant_id = ?1
           ORDER BY pj.created_at DESC
           LIMIT 100`,
        )
        .bind(workspaceId)
        .all<QueueSummaryRow>();

      initialJobs = (rows.results ?? []).map((row) => {
        const status = normalizeJobStatus(row.status, row.pendingApprovalPlatform);
        return {
          id: row.id,
          videoId: row.videoId,
          videoTitle: row.videoTitle || row.caption?.slice(0, 60) || row.target,
          provider: row.provider,
          target: row.target,
          status,
          createdAt: row.createdAt,
          scheduledAt: row.scheduledAt,
          retryCount: row.retryCount ?? 0,
          errorMessage:
            status === 'failed' ? row.errorDetail || undefined : undefined,
        };
      });
    } catch {
      initialJobs = [];
    }
  }

  return (
    <div>
      <DashboardSubnavPills
        items={PUBLISHING_SUBNAV_ITEMS}
        activeId="publish-queue"
        isVi={locale === 'vi'}
        ariaLabelVi="Điều hướng duyệt & xuất bản"
        ariaLabelEn="Approvals & publish queue navigation"
      />
      <U23ScreenSwitch
        locale={locale}
        title={t('title')}
        subtitle={t('subtitle')}
        jobs={initialJobs}
        activeChannelCount={activeChannelCount}
        showApprovalBanner={showApprovalBanner}
        nowMs={Date.now()}
        embeddedInShell
        queueSlot={
          <Suspense
            fallback={
              <div className="p-8 text-center text-sm text-on-surface-variant">
                {t('loading')}
              </div>
            }
          >
            <PublishQueueClient embedded />
          </Suspense>
        }
      />
    </div>
  );
}
