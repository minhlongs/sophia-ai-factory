/**
 * Admin Immediate / Dry-Run ZAi Release Broadcast Endpoint
 *
 * `POST /api/admin/zai-release-notify`
 * Authenticated via `verifyCronAuth` (`Authorization: Bearer <CRON_SECRET>` or `x-cron-secret`).
 * Supports `dryRun: true` (zero DB writes, masked recipient preview) and `forceImmediate: true`
 * (default `true` — bypasses 15m settle & 6h cooldown while preserving strict per-recipient
 * `(userId, bundleId16)` idempotency).
 *
 * @module app/api/admin/zai-release-notify/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getD1 } from '@/seed/db/client';
import { verifyCronAuth } from '@/seed/security/cron-auth';
import { logger } from '@/seed/utils/logger-utility';
import { evaluateAndDispatchZaiReleaseNotification } from '@/tree/mcp-video-agent/zai-release-announcement';

export const dynamic = 'force-dynamic';

const AdminZaiReleaseNotifyBodySchema = z
  .object({
    dryRun: z.boolean().optional(),
    forceImmediate: z.boolean().optional(),
    includeUnprovisionedSeats: z.boolean().optional(),
    includeEnterprise: z.boolean().optional(),
    highlightsVi: z.array(z.string().max(300)).max(10).optional(),
    highlightsEn: z.array(z.string().max(300)).max(10).optional(),
  })
  .strict();

export async function POST(req: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(req);
  if (authError) return authError;

  let rawBody: unknown = {};
  try {
    const text = await req.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
  }

  const parsed = AdminZaiReleaseNotifyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: 'INVALID_BODY',
        details: parsed.error.issues[0]?.message ?? 'Invalid request payload',
      },
      { status: 400 },
    );
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'D1 not available' }, { status: 503 });
  }

  try {
    const body = parsed.data;
    const mode = body.forceImmediate === false ? 'auto_cron' : 'admin_immediate';
    const result = await evaluateAndDispatchZaiReleaseNotification(db, {
      mode,
      dryRun: Boolean(body.dryRun),
      includeUnprovisionedSeats: Boolean(body.includeUnprovisionedSeats),
      includeEnterprise: Boolean(body.includeEnterprise),
      highlightsVi: body.highlightsVi,
      highlightsEn: body.highlightsEn,
    });
    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[admin/zai-release-notify] Failed', err instanceof Error ? err : new Error(msg));
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
