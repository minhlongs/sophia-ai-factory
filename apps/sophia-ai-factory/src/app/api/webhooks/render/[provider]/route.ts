/**
 * POST /api/webhooks/render/[provider]
 *
 * Push-based render completion webhook for `fal` and `heygen`.
 * Eliminates Inngest polling loops: verifies constant-time HMAC token bound to
 * (provider, tenantId, runId), records the verified external MP4 metadata in D1
 * (0 bytes in Sophia R2), and emits `execution.publish.requested` immediately.
 *
 * @module app/api/webhooks/render/[provider]/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  isRenderWebhookProvider,
  verifyRenderWebhookToken,
  type RenderWebhookProvider,
} from '@/seed/security/render-webhook-token';
import { logger } from '@/seed/utils/logger-utility';
import {
  getExecutionRun,
  recordVerifiedArtifact,
} from '@/tree/affiliate/execution';
import { getCampaignApprovalById } from '@/tree/affiliate/approval/campaign-approval-repo';
import { verifyExternalMediaUrlZeroCogs } from '@/land/video/storage/byok-media-staging';

export const dynamic = 'force-dynamic';

function resolveRenderWebhookSecret(): string | null {
  const secret =
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    '';
  return secret.length > 0 ? secret : null;
}

function readOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function readOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function extractCompletedVideoUrl(
  provider: RenderWebhookProvider,
  body: Record<string, unknown>,
): { videoUrl: string | null; durationSec?: number } {
  const payloadObj = (body.payload ?? null) as Record<string, unknown> | null;
  const outputObj = (body.output ?? null) as Record<string, unknown> | null;
  const videoObj = (body.video ?? null) as Record<string, unknown> | null;
  const payloadVideoObj = (payloadObj?.video ?? null) as Record<string, unknown> | null;
  const eventDataObj = (body.event_data ?? null) as Record<string, unknown> | null;
  const dataObj = (body.data ?? null) as Record<string, unknown> | null;

  if (provider === 'fal') {
    const videoUrl =
      readOptionalString(body.video_url) ??
      readOptionalString(videoObj?.url) ??
      readOptionalString(payloadObj?.video_url) ??
      readOptionalString(payloadVideoObj?.url) ??
      readOptionalString(outputObj?.video_url) ??
      readOptionalString(outputObj?.url);
    const durationSec =
      readOptionalNumber(body.duration) ??
      readOptionalNumber(payloadObj?.duration) ??
      readOptionalNumber(videoObj?.duration);
    return { videoUrl, durationSec };
  }

  const videoUrl =
    readOptionalString(eventDataObj?.url) ??
    readOptionalString(eventDataObj?.video_url) ??
    readOptionalString(dataObj?.video_url) ??
    readOptionalString(body.video_url);
  const durationSec =
    readOptionalNumber(eventDataObj?.duration) ??
    readOptionalNumber(dataObj?.duration) ??
    readOptionalNumber(body.duration);
  return { videoUrl, durationSec };
}

async function parseWebhookJsonBody(
  request: NextRequest,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, response: NextResponse.json({ error: 'Invalid JSON object payload' }, { status: 400 }) };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 }) };
  }
}

function validateSafeVideoUrl(
  provider: RenderWebhookProvider,
  body: Record<string, unknown>,
): { ok: true; videoUrl: string; durationSec?: number } | { ok: false; response: NextResponse } {
  const { videoUrl, durationSec } = extractCompletedVideoUrl(provider, body);
  if (!videoUrl) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Missing completed video_url in callback payload' }, { status: 400 }),
    };
  }
  try {
    return { ok: true, videoUrl: assertSafePublicHttpsUrl(videoUrl).toString(), durationSec };
  } catch (err) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: err instanceof Error ? err.message : 'Invalid video URL' },
        { status: 400 },
      ),
    };
  }
}

async function resolveWebhookRunUserId(
  db: D1Database,
  tenantId: string,
  approvalId: string | null,
): Promise<string | null> {
  if (!approvalId) return null;
  try {
    const approval = await getCampaignApprovalById(db, tenantId, approvalId);
    if (!approval?.dispatchJson) return null;
    const parsed = JSON.parse(approval.dispatchJson) as Record<string, unknown>;
    return readOptionalString(parsed.userId);
  } catch {
    return null;
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider: rawProvider } = await context.params;
  if (!isRenderWebhookProvider(rawProvider)) {
    return NextResponse.json({ error: 'Unsupported render webhook provider' }, { status: 400 });
  }

  const secret = resolveRenderWebhookSecret();
  if (!secret) {
    return NextResponse.json({ error: 'Render webhook secret not configured' }, { status: 503 });
  }

  const token =
    request.headers.get('x-sophia-render-token') ??
    new URL(request.url).searchParams.get('token');
  const claims = await verifyRenderWebhookToken({ token, provider: rawProvider, secret });
  if (!claims) {
    return NextResponse.json({ error: 'Invalid or expired render webhook token' }, { status: 401 });
  }

  const parsedBody = await parseWebhookJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const extracted = validateSafeVideoUrl(rawProvider, parsedBody.body);
  if (!extracted.ok) return extracted.response;

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const run = await getExecutionRun(db, claims.tenantId, claims.runId);
  if (!run) {
    return NextResponse.json({ error: 'Execution run not found' }, { status: 404 });
  }
  if (run.state === 'publish_queued' || run.state === 'published') {
    return NextResponse.json({ ok: true, idempotent: true, runId: run.id, state: run.state });
  }
  if (run.state === 'rendered') {
    await inngest.send({
      name: 'execution.publish.requested',
      data: { tenantId: claims.tenantId, runId: claims.runId },
    });
    return NextResponse.json({
      ok: true,
      idempotent: true,
      reQueuedPublish: true,
      runId: run.id,
      state: run.state,
    });
  }

  const userId = await resolveWebhookRunUserId(db, claims.tenantId, run.approvalId);
  let verified;
  try {
    verified = await verifyExternalMediaUrlZeroCogs({
      tenantId: claims.tenantId,
      runId: claims.runId,
      mediaUrl: extracted.videoUrl,
      userId,
    });
  } catch (err) {
    logger.warn('[webhooks/render] Zero-COGS media verification failed', {
      provider: rawProvider,
      tenantId: claims.tenantId,
      runId: claims.runId,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: 'Completed media URL verification failed' }, { status: 422 });
  }

  const recorded = await recordVerifiedArtifact(db, claims.tenantId, claims.runId, {
    id: `art_${claims.runId}`,
    storageKey: verified.storageKey,
    mediaType: 'video/mp4',
    byteSize: verified.byteSize,
    checksumSha256: verified.checksumSha256,
    isFixture: false,
    verifiedAtMs: Date.now(),
    durationSec: extracted.durationSec,
  });
  if (!recorded.ok) {
    return NextResponse.json({ error: recorded.error }, { status: 409 });
  }

  await inngest.send({
    name: 'execution.publish.requested',
    data: { tenantId: claims.tenantId, runId: claims.runId },
  });

  logger.info('[webhooks/render] Recorded external artifact & queued publish', {
    provider: rawProvider,
    tenantId: claims.tenantId,
    runId: claims.runId,
    artifactId: recorded.value.artifactId,
    backend: verified.backend,
  });

  return NextResponse.json({
    ok: true,
    runId: claims.runId,
    artifactId: recorded.value.artifactId,
    state: recorded.value.state,
    storageKey: verified.storageKey,
  });
}
