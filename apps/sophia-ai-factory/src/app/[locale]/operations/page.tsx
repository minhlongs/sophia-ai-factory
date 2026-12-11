import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { CustomerOperationsView, type BatchJobItem, type ChannelSyndicationStats } from '@/components/operations/customer-operations-view';
import { type ActiveProviderStatus } from '@/components/support/diagnostic-bundle-generator';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale === 'vi';
  return {
    title: isVi ? 'Trung tâm Vận hành | Sophia AI' : 'Operations Center | Sophia AI',
    description: isVi ? 'Giám sát hàng đợi render video và trạng thái đồng bộ kênh.' : 'Monitor batch video queue and channel syndication.',
  };
}

const RUNNING_JOB_STATUSES = new Set([
  'queued',
  'scripting',
  'tts_pending',
  'visual_pending',
  'composing',
]);

function classifyJobStatus(rawStatus: string): BatchJobItem['status'] {
  if (RUNNING_JOB_STATUSES.has(rawStatus)) return 'running';
  if (rawStatus === 'scheduled') return 'scheduled';
  if (rawStatus === 'failed') return 'failed';
  return 'completed';
}

function summarizeVideoJobs(
  rows: Array<{ id: string; status: string; prompt: string; created_at: number }>,
) {
  let runningCount = 0;
  let scheduledCount = 0;
  let completedCount = 0;
  let failedCount = 0;
  const recentJobs: BatchJobItem[] = [];

  for (const j of rows) {
    const status = classifyJobStatus(j.status);
    if (status === 'running') runningCount += 1;
    else if (status === 'scheduled') scheduledCount += 1;
    else if (status === 'failed') failedCount += 1;
    else completedCount += 1;

    const title = j.prompt
      ? j.prompt.slice(0, 48) + (j.prompt.length > 48 ? '...' : '')
      : `Job ${j.id.slice(0, 8)}`;

    recentJobs.push({
      id: j.id,
      title,
      status,
      createdAt: new Date(j.created_at).toISOString(),
    });
  }

  return { runningCount, scheduledCount, completedCount, failedCount, recentJobs };
}

async function loadOperationsTelemetry(userId: string) {
  let batchQueue = {
    runningCount: 0,
    scheduledCount: 0,
    completedCount: 0,
    failedCount: 0,
    recentJobs: [] as BatchJobItem[],
  };
  let openTicketsCount = 0;
  const activeProviders: ActiveProviderStatus[] = [];
  const syndication: ChannelSyndicationStats = {
    youtube: { status: 'not_configured', activeVideosCount: 0 },
    tiktok: { status: 'not_configured', activeVideosCount: 0 },
    telegram: { status: 'not_connected', alertsEnabled: false },
  };

  try {
    const db = createServerClient();

    const vJobs = await db.prepare(
      'SELECT id, status, prompt, created_at FROM video_jobs WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 15'
    ).bind(userId).all<{ id: string; status: string; prompt: string; created_at: number }>();
    batchQueue = summarizeVideoJobs(vJobs.results ?? []);

    const ytConfig = await db.prepare(
      'SELECT channel_title, is_active FROM youtube_channel_configs WHERE user_id = ?1 LIMIT 1'
    ).bind(userId).first<{ channel_title: string | null; is_active: number }>();
    if (ytConfig) {
      syndication.youtube = {
        status: ytConfig.is_active ? 'connected' : 'idle',
        channelTitle: ytConfig.channel_title ?? undefined,
        activeVideosCount: batchQueue.completedCount,
      };
    }

    const tg = await db.prepare(
      'SELECT chat_id, paired_at FROM telegram_paired_chats WHERE paired_by = ?1 LIMIT 1'
    ).bind(userId).first<{ chat_id: string; paired_at: string }>();
    if (tg?.chat_id) {
      syndication.telegram = { status: 'connected', alertsEnabled: true, pairedAt: tg.paired_at };
    }

    const tCount = await db.prepare(
      "SELECT COUNT(*) as cnt FROM support_tickets WHERE user_id = ?1 AND status IN ('open', 'in_progress')"
    ).bind(userId).first<{ cnt: number }>();
    if (tCount) openTicketsCount = tCount.cnt;

    const keys = await db.prepare(
      'SELECT provider FROM user_api_keys WHERE user_id = ?1'
    ).bind(userId).all<{ provider: string }>();
    for (const k of keys.results ?? []) {
      activeProviders.push({ name: k.provider, configured: true, status: 'ACTIVE' });
    }
  } catch {
    // Safe fallbacks on schema/D1 unreadiness
  }

  return { batchQueue, syndication, openTicketsCount, activeProviders };
}

export default async function OperationsPage({ params }: PageProps) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === 'en' ? 'en' : 'vi';
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  const { batchQueue, syndication, openTicketsCount, activeProviders } =
    await loadOperationsTelemetry(user.id);

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <CustomerOperationsView
          locale={locale}
          userId={user.id}
          batchQueue={batchQueue}
          syndication={syndication}
          openTicketsCount={openTicketsCount}
          appVersion="0.1.5"
          commitSha={process.env.COMMIT_SHA || 'c35840f4'}
          activeProviders={activeProviders}
        />
      </div>
    </div>
  );
}
