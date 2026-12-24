/**
 * POST /api/distribution/asset — create distribution asset
 * GET  /api/distribution/asset?workspaceId=X&planId=Y&platform=Z — list assets
 *
 * Strictly enforces short-form video channels (youtube, tiktok, instagram),
 * fail-closed auth, workspace membership verification, and sanitized errors.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  createDistributionAsset,
  DistributionError,
  getDistributionPlan,
  listDistributionAssets,
} from '@/tree/distribution';
import { SHORT_FORM_VIDEO_CHANNELS } from '@/tree/distribution/pipeline-monitor';

export const dynamic = 'force-dynamic';

// ─── Validation ─────────────────────────────────────────────────────────────

const CreateAssetBody = z.object({
  workspaceId: z.string().trim().min(1).max(128),
  planId: z.string().trim().min(1).max(128),
  platform: z.enum(SHORT_FORM_VIDEO_CHANNELS),
  assetUrl: z.string().trim().min(1).max(2048),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const ListAssetsQuery = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required').max(128),
  planId: z.string().trim().min(1).max(128).optional(),
  platform: z.enum(SHORT_FORM_VIDEO_CHANNELS).optional(),
});

// ─── POST ───────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  if (!raw) {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = CreateAssetBody.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { workspaceId, planId, platform, assetUrl, metadata } = parsed.data;

  if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    await getDistributionPlan(planId, workspaceId);

    const asset = await createDistributionAsset({
      workspaceId,
      planId,
      assetId: assetUrl,
      channel: platform,
      status: 'draft',
      scheduledAt: Math.floor(Date.now() / 1000),
      analytics: metadata ?? {},
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    if (err instanceof DistributionError && err.code === 'NOT_FOUND') {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }
    logger.error('[api/distribution/asset] POST failed', toError(err), { workspaceId, planId });
    return NextResponse.json(
      { error: 'Failed to create distribution asset' },
      { status: 500 },
    );
  }
}

// ─── GET ────────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const queryParsed = ListAssetsQuery.safeParse({
    workspaceId: searchParams.get('workspaceId') ?? '',
    planId: searchParams.get('planId') ?? undefined,
    platform: searchParams.get('platform') ?? undefined,
  });

  if (!queryParsed.success) {
    return NextResponse.json(
      { error: 'Invalid query parameters', details: queryParsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { workspaceId, planId, platform } = queryParsed.data;

  if (!(await verifyWorkspaceAccess(workspaceId, user.id))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    let assets = await listDistributionAssets(workspaceId, planId);

    if (platform) {
      assets = assets.filter((a) => a.channel === platform);
    }

    return NextResponse.json({ assets });
  } catch (err) {
    logger.error('[api/distribution/asset] GET failed', toError(err), { workspaceId, planId });
    return NextResponse.json(
      { error: 'Failed to list distribution assets' },
      { status: 500 },
    );
  }
}
