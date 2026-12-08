/**
 * GET /api/distribution/analytics?workspaceId=X&channel=Y&planId=Z&windowDays=30
 *
 * Returns per-short-form-channel (YouTube Shorts, TikTok, Instagram Reels)
 * distribution analytics: views, average retention rate, affiliate clicks,
 * affiliate click-through rate (CTR), conversions, revenue, and publish success rate.
 *
 * Fail-closed auth, strict workspaceId tenant scoping, Zod validation, sanitized errors.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { listDistributionAssets } from '@/tree/distribution';
import { aggregateDistributionAnalytics } from '@/tree/distribution/analytics';
import { SHORT_FORM_VIDEO_CHANNELS } from '@/tree/distribution/pipeline-monitor';

export const dynamic = 'force-dynamic';

const AnalyticsQuerySchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required').max(128),
  channel: z.enum(SHORT_FORM_VIDEO_CHANNELS).optional(),
  planId: z.string().trim().min(1).max(128).optional(),
  windowDays: z.coerce.number().int().min(1).max(90).default(30),
});

export async function GET(request: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = AnalyticsQuerySchema.safeParse({
    workspaceId: searchParams.get('workspaceId') ?? '',
    channel: searchParams.get('channel') ?? undefined,
    planId: searchParams.get('planId') ?? undefined,
    windowDays: searchParams.get('windowDays') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { workspaceId, channel, planId, windowDays } = parsed.data;

  if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const assets = await listDistributionAssets(workspaceId, planId);
    const analytics = aggregateDistributionAnalytics(assets, {
      workspaceId,
      windowDays,
      channelFilter: channel,
    });

    return NextResponse.json({ analytics });
  } catch (err) {
    logger.error('[api/distribution/analytics] GET failed', toError(err), {
      workspaceId,
      channel,
      planId,
    });
    return NextResponse.json(
      { error: 'Failed to load distribution analytics' },
      { status: 500 },
    );
  }
}
