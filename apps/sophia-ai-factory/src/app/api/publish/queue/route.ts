/**
 * GET /api/publish/queue
 *
 * Returns the current user's omnichannel publishing queue (optional `?provider=` filter).
 * Auth: session cookie via getCurrentUser()
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';

export async function GET(request?: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const providerFilter = request?.nextUrl?.searchParams.get('provider')?.trim().toLowerCase() || '';

  try {
    const baseSql = `SELECT
           pj.id, pj.video_id AS videoId, pj.channel_id AS target,
           pj.provider, pj.status, pj.caption, pj.scheduled_at AS scheduledAt,
           pj.created_at AS createdAt, pj.retry_count AS retryCount,
           pj.error AS errorDetail,
           v.title AS videoTitle,
           wt.provider_id AS templateName
         FROM publishing_jobs pj
         LEFT JOIN videos v ON v.id = pj.video_id
         LEFT JOIN whatsapp_templates wt ON pj.provider = 'whatsapp' AND wt.id = CAST(pj.caption AS INTEGER)
         WHERE pj.tenant_id = ?1${providerFilter ? ' AND pj.provider = ?2' : ''}
         ORDER BY pj.created_at DESC
         LIMIT 100`;

    const stmt = providerFilter ? db.prepare(baseSql).bind(user.id, providerFilter) : db.prepare(baseSql).bind(user.id);
    const jobs = await stmt.all<{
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
        templateName: string | null;
      }>();

    const formatted = jobs.results.map((r) => ({
      id: r.id,
      videoId: r.videoId,
      videoTitle: r.videoTitle || r.caption?.slice(0, 60) || r.target,
      provider: r.provider,
      templateId: r.provider === 'whatsapp' ? parseInt(r.caption || '0', 10) : 0,
      templateName: r.templateName || r.provider,
      target: r.target,
      status: r.status,
      createdAt: r.createdAt,
      sentAt: r.status === 'live' || r.status === 'sent' ? r.scheduledAt : undefined,
      errorMessage: r.status === 'failed' ? (r.errorDetail || 'Failed') : undefined,
    }));

    // Check if user has approved WhatsApp sends
    const approvalRow = await db
      .prepare(
        `SELECT whatsapp_approved FROM whatsapp_templates
         WHERE user_id = ?1 ORDER BY is_default DESC LIMIT 1`,
      )
      .bind(user.id)
      .first<{ whatsapp_approved: number }>();

    const showApprovalBanner = !approvalRow || approvalRow.whatsapp_approved !== 1;

    return NextResponse.json({ jobs: formatted, showApprovalBanner });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load queue';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}