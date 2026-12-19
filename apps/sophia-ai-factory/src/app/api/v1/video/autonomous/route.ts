/**
 * POST /api/v1/video/autonomous
 *
 * Dispatches an autonomous video generation pipeline execution for SaaS Global or Crypto Global affiliate campaigns.
 *
 * Layer: app/api/v1/video/autonomous (Interface Adapter / API Gateway)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { runAutonomousVideoPipeline } from '@/forest/video/autonomous-video-orchestrator';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { inngest } from '@/seed/inngest/client';
import { errorResponse, handleThrownError } from '@/seed/api';

export const dynamic = 'force-dynamic';

const HttpsUrlSchema = z
  .string()
  .url()
  .refine((u) => u.startsWith('https://'), 'URL must use https://');

const AutonomousVideoSchema = z.object({
  campaignId: z.string().min(1).max(128),
  niche: z.enum(['saas_global', 'crypto_global']),
  productName: z.string().min(1).max(200),
  productUrl: HttpsUrlSchema,
  productDescription: z.string().min(5).max(4000),
  targetDurationSeconds: z.number().min(5).max(60).optional().default(15.0),
  affiliateBaseUrl: HttpsUrlSchema,
  affiliateCode: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine(
      (code) => code.toLowerCase() !== 'sophia_partner',
      'Creator-owned BYOK affiliateCode is required',
    ),
  asyncExecution: z.boolean().optional().default(false),
});

async function handlePost(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = AutonomousVideoSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      'Invalid request parameters',
      'VALIDATION_ERROR',
      422,
      JSON.stringify(parsed.error.flatten().fieldErrors),
    );
  }

  const {
    campaignId,
    niche,
    productName,
    productUrl,
    productDescription,
    targetDurationSeconds,
    affiliateBaseUrl,
    affiliateCode,
    asyncExecution,
  } = parsed.data;

  try {
    const db = await getD1();
    if (!db) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
    }

    const ownedCampaign = await db
      .prepare('SELECT id FROM campaigns WHERE id = ?1 AND user_id = ?2 LIMIT 1')
      .bind(campaignId, user.id)
      .first<{ id: string }>();

    if (!ownedCampaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    if (asyncExecution) {
      await inngest.send({
        name: 'autonomous.video.pipeline.requested',
        data: {
          campaignId,
          userId: user.id,
          tenantId: user.id,
          niche,
          productName,
          productUrl,
          productDescription,
          targetDurationSeconds,
          affiliateBaseUrl,
          affiliateCode,
        },
      });

      return NextResponse.json(
        {
          success: true,
          mode: 'ASYNC_QUEUED',
          campaignId,
          message: 'Video pipeline synthesis queued in background',
        },
        { status: 202 },
      );
    }

    const summary = runAutonomousVideoPipeline({
      campaignId,
      niche,
      productName,
      productUrl,
      productDescription,
      targetDurationSeconds,
      affiliateBaseUrl,
      affiliateCode,
    });

    return NextResponse.json(
      {
        success: true,
        mode: 'SYNC_SYNTHESIZED',
        summary,
      },
      { status: 200 },
    );
  } catch (err: unknown) {
    return handleThrownError(err, 'Failed to execute autonomous video pipeline', 'PIPELINE_EXECUTION_ERROR', 500);
  }
}

export const POST = withRateLimit(handlePost);
