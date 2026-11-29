/**
 * POST /api/v1/videos/[id]/distribute
 * Insert publishing_jobs rows for selected channels + emit publish.scheduled events.
 *
 * @module app/api/v1/videos/[id]/distribute/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { hasMinimumRole, resolveRequestWorkspace, verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { createServerClient } from '@/seed/db/client';
import { schedulePublish } from '@/forest/publishing/schedule-publish';
import { parseCanonicalPrivateR2Uri } from '@/land/video/publishing/private-media-resolver';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { logger } from '@/seed/utils/logger-utility';
import {
  distributeSchema,
  clampDistributeScheduleTime,
  findUnsupportedChannelProviders,
  resolveExplicitChannels,
  resolveConnectedChannels,
  type ResolvedChannelTarget,
} from './distribute-helpers';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(
  request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse> {
  const { id: videoId } = await params;

  return withRateLimit(async (req: NextRequest): Promise<NextResponse> => {
    const user = await getCurrentUserFromHeaders(req.headers);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!videoId) return NextResponse.json({ error: 'Missing video id' }, { status: 400 });

    const db = createServerClient().unwrap();
    const workspace = await resolveRequestWorkspace({
      userId: user.id,
      headers: req.headers,
      cookies: req.cookies,
      isMutation: true,
      db,
    });
    if (!workspace.ok) {
      return NextResponse.json(
        { code: workspace.code, error: workspace.error },
        { status: workspace.status },
      );
    }
    if (!workspace.isSolo && !hasMinimumRole(workspace.role, 'OPERATOR')) {
      return NextResponse.json(
        { code: 'INSUFFICIENT_WORKSPACE_ROLE', error: 'Operator or admin role required to distribute videos' },
        { status: 403 },
      );
    }
    const { workspaceId } = workspace;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = distributeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 422 },
      );
    }

    const { channelIds, channelProviders, caption, scheduledAt } = parsed.data;
    const resolvedScheduledAt = clampDistributeScheduleTime(scheduledAt);

    const videoRow = await db
      .prepare('SELECT user_id, video_url FROM videos WHERE id = ? LIMIT 1')
      .bind(videoId)
      .first<{ user_id: string; video_url?: string | null }>();

    if (!videoRow) return NextResponse.json({ error: 'Video not found' }, { status: 404 });

    const parsedPrivateMedia = videoRow.video_url ? parseCanonicalPrivateR2Uri(videoRow.video_url) : null;
    if (parsedPrivateMedia) {
      if (parsedPrivateMedia.orgId !== workspaceId) {
        return NextResponse.json({ code: 'WORKSPACE_FORBIDDEN', error: 'Video does not belong to active workspace' }, { status: 403 });
      }
      const hasWorkspaceAccess = await verifyWorkspaceAccess(parsedPrivateMedia.orgId, user.id, db).catch(() => false);
      if (!hasWorkspaceAccess) {
        return NextResponse.json({ code: 'WORKSPACE_FORBIDDEN', error: 'Workspace access denied' }, { status: 403 });
      }
    } else if (workspace.isSolo) {
      if (videoRow.user_id !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else {
      const [campaignLink, artifactLink] = await Promise.all([
        videoRow.video_url
          ? db
              .prepare('SELECT id FROM campaigns WHERE org_id = ?1 AND video_url = ?2 LIMIT 1')
              .bind(workspaceId, videoRow.video_url)
              .first<{ id: string }>()
              .catch(() => null)
          : Promise.resolve(null),
        db
          .prepare('SELECT id FROM affiliate_media_artifacts WHERE (id = ?1 OR run_id = ?1) AND tenant_id = ?2 AND is_fixture = 0 LIMIT 1')
          .bind(videoId, workspaceId)
          .first<{ id: string }>()
          .catch(() => null),
      ]);
      if (!campaignLink && !artifactLink) {
        return NextResponse.json({ code: 'WORKSPACE_FORBIDDEN', error: 'Video is not owned by active workspace' }, { status: 403 });
      }
    }

    let targets: ResolvedChannelTarget[] = [];

    if (channelIds && channelIds.length > 0) {
      const resolved = await resolveExplicitChannels(db, workspaceId, user.id, channelIds);
      if (resolved.missingChannelIds.length > 0) {
        return NextResponse.json(
          {
            code: 'CHANNEL_NOT_FOUND',
            error: 'Some selected channels are not connected or inactive in this workspace',
            missingChannelIds: resolved.missingChannelIds,
          },
          { status: 422 },
        );
      }
      if (resolved.unsupportedProviders.length > 0) {
        return NextResponse.json(
          {
            code: 'PROVIDER_NOT_IMPLEMENTED',
            error: 'Selected channel provider does not have an executable publisher adapter',
            unsupportedProviders: resolved.unsupportedProviders,
          },
          { status: 422 },
        );
      }
      targets = resolved.targets;
    } else if (channelProviders && channelProviders.length > 0) {
      const unsupportedProviders = findUnsupportedChannelProviders(channelProviders);
      if (unsupportedProviders.length > 0) {
        return NextResponse.json(
          {
            code: 'PROVIDER_NOT_IMPLEMENTED',
            error: 'Selected channel provider does not have an executable publisher adapter',
            unsupportedProviders,
          },
          { status: 422 },
        );
      }
      const resolved = await resolveConnectedChannels(db, workspaceId, user.id, channelProviders);
      if (resolved.ambiguousProviders.length > 0) {
        return NextResponse.json(
          {
            code: 'AMBIGUOUS_CHANNEL_SELECTION',
            error: 'Multiple active channels exist for one or more providers; pass explicit channelIds',
            ambiguousProviders: resolved.ambiguousProviders,
          },
          { status: 409 },
        );
      }
      if (resolved.missingProviders.length > 0) {
        return NextResponse.json(
          { error: 'Some channels are not connected', missingProviders: resolved.missingProviders },
          { status: 422 },
        );
      }
      targets = resolved.targets;
    }

    const jobIds: string[] = [];

    for (const target of targets) {
      try {
        const { jobId } = await schedulePublish(db, {
          channelId: target.channelId,
          videoId,
          tenantId: workspaceId,
          userId: user.id,
          caption,
          scheduledAt: resolvedScheduledAt,
          provider: target.provider,
        });
        jobIds.push(jobId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/UNIQUE constraint/i.test(msg)) {
          return NextResponse.json(
            {
              code: 'JOB_ALREADY_SCHEDULED',
              error: `Active publish job already exists for channel: ${target.channelId}`,
              jobIds,
            },
            { status: 409 },
          );
        }
        logger.error('[distribute] schedulePublish failed', err instanceof Error ? err : undefined, {
          provider: target.provider,
          channelId: target.channelId,
          videoId,
          workspaceId,
        });
        return NextResponse.json(
          { error: `Failed to schedule publish for provider: ${target.provider}`, jobIds },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({ jobIds }, { status: 200 });
  }, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 10 } })(request);
}
