import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { getWorkspaceROI } from '@/tree/roi';
import {
  DEFAULT_LIVE_PIPELINE_INPUT,
  runAll34EnginesSnapshot,
  type LivePipelineInput,
} from '@/seed/ui/live-pipeline-runner';
import {
  buildPipelineExecutionSummary,
  normalizeEngineTelemetry,
  type CanonicalEngineTelemetry,
  type PipelineTelemetrySource,
} from './engine-status-contract';

export const dynamic = 'force-dynamic';

const PipelineRequestSchema = z.object({
  script: z.string().trim().min(1, 'Script cannot be empty').max(4000).optional(),
  platform: z.enum(['tiktok', 'youtube_shorts', 'instagram_reels', 'facebook_reels']).optional(),
  jurisdiction: z.enum(['VN', 'US', 'EU', 'UK', 'GLOBAL']).optional(),
  country: z.enum(['VN', 'US', 'UK', 'SG']).optional(),
  grossUsd: z.number().finite().min(0).max(1_000_000_000).optional(),
  postsToday: z.number().int().min(0).max(50).optional(),
  executionMode: z.enum(['live', 'demo']).optional(),
});

export async function POST(request: Request) {
  let rawBody: unknown = {};
  try {
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      rawBody = JSON.parse(rawText);
    }
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Malformed JSON in pipeline input payload',
        issues: [{ field: 'body', message: 'Request body must be valid JSON' }],
      },
      { status: 400 },
    );
  }

  const parsed = PipelineRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Invalid pipeline input payload',
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const executionMode: 'live' | 'demo' = parsed.data.executionMode ?? 'live';
  const isDemoMode = executionMode === 'demo';

  // Resolve grossUsd and telemetrySource truthfully:
  // - Explicit grossUsd in live mode -> customer_input (never mislabeled as default_sample)
  // - Omitted grossUsd -> hydrate from live D1 workspace ROI
  // - default_sample is ONLY permitted in explicit executionMode: 'demo'
  let resolvedGrossUsd: number | undefined = parsed.data.grossUsd;
  let telemetrySource: PipelineTelemetrySource;

  if (resolvedGrossUsd !== undefined) {
    telemetrySource = isDemoMode ? 'default_sample' : 'customer_input';
  } else {
    let liveGrossUsd: number | undefined;
    try {
      const user = await getCurrentUser();
      const db = user ? await getD1() : null;
      const workspaceId = user && db ? await resolveOrgId(user.id, db) : null;
      if (workspaceId) {
        const roi = await getWorkspaceROI(workspaceId);
        if (roi && typeof roi.totalRevenueCents === 'number') {
          liveGrossUsd = Math.round((roi.totalRevenueCents / 100) * 100) / 100;
        }
      }
    } catch {
      liveGrossUsd = undefined;
    }

    if (liveGrossUsd !== undefined) {
      resolvedGrossUsd = liveGrossUsd;
      telemetrySource = 'live_d1';
    } else if (isDemoMode) {
      resolvedGrossUsd = DEFAULT_LIVE_PIPELINE_INPUT.grossUsd;
      telemetrySource = 'default_sample';
    } else {
      return NextResponse.json(
        {
          ok: false,
          code: 'LIVE_TELEMETRY_UNAVAILABLE',
          error:
            'Live workspace ROI telemetry is unavailable. Provide grossUsd explicitly or pass executionMode: "demo" for synthetic sample execution.',
        },
        { status: 400 },
      );
    }
  }

  const input: LivePipelineInput = {
    script: parsed.data.script ?? DEFAULT_LIVE_PIPELINE_INPUT.script,
    platform: parsed.data.platform ?? DEFAULT_LIVE_PIPELINE_INPUT.platform,
    jurisdiction: parsed.data.jurisdiction ?? DEFAULT_LIVE_PIPELINE_INPUT.jurisdiction,
    country: parsed.data.country ?? DEFAULT_LIVE_PIPELINE_INPUT.country,
    grossUsd: resolvedGrossUsd,
    postsToday: parsed.data.postsToday ?? DEFAULT_LIVE_PIPELINE_INPUT.postsToday,
  };

  // Run all 39 registered engines with truthful classification (24 calculating vs 15 non-calculating)
  const baseResults = runAll34EnginesSnapshot(input);
  const results: CanonicalEngineTelemetry[] = baseResults.map((item) =>
    normalizeEngineTelemetry(item, telemetrySource, isDemoMode),
  );
  const summary = buildPipelineExecutionSummary(results);

  return NextResponse.json({
    ok: true,
    executedAt: new Date().toISOString(),
    executionMode,
    syntheticData: telemetrySource === 'default_sample',
    telemetrySource,
    totalEngines: summary.totalEngines,
    summary,
    results,
  });
}
