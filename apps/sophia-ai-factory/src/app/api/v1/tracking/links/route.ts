/**
 * /api/v1/tracking/links
 *
 * POST — Create a new tracking link (tenant-scoped)
 * GET  — List tracking links for current user/tenant
 *
 * Auth: getCurrentUser()
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createTrackingLink } from '@/land/tracking/edge-link';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { errorResponse } from '@/seed/api';
import { PRODUCTION_TECHNICAL_HOSTNAME } from '@/seed/domain';

export const dynamic = 'force-dynamic';

function isPrivateOrReservedHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (
    /^0\./.test(host) ||
    /^10\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    /^127\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^(22[4-9]|23\d)\./.test(host) ||
    /^(24\d|25[0-5])\./.test(host)
  ) {
    return true;
  }
  return (
    host === '::' ||
    host === '::1' ||
    host.startsWith('::ffff:') ||
    host.startsWith('64:ff9b:') ||
    /^f[cd][0-9a-f]{2}:/.test(host) ||
    /^fe[89ab][0-9a-f]:/.test(host) ||
    /^ff[0-9a-f]{2}:/.test(host)
  );
}

function isSafePublicHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return !isPrivateOrReservedHost(parsed.hostname);
  } catch {
    return false;
  }
}

const CreateLinkSchema = z.object({
  destinationUrl: z.string().trim().max(2048).url().refine(isSafePublicHttpUrl, {
    message: 'Destination URL must be a public HTTP(S) URL',
  }),
  affiliateId: z.string().trim().min(1).max(128).optional(),
  campaignId: z.string().trim().min(1).max(128).optional(),
});

export const POST = withRateLimit(async function POST(request: NextRequest): Promise<NextResponse> {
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

  const parsed = CreateLinkSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('Invalid request body', 'VALIDATION_ERROR', 422);
  }

  try {
    const result = await createTrackingLink({
      tenantId: user.id,
      destinationUrl: parsed.data.destinationUrl,
      affiliateId: parsed.data.affiliateId,
      campaignId: parsed.data.campaignId,
    });

    return NextResponse.json({ id: result.id, shortUrl: result.shortUrl }, { status: 201 });
  } catch (err) {
    logger.error('[tracking] Create link failed', err instanceof Error ? err : new Error(String(err)), {
      userId: user.id,
    });
    return NextResponse.json({ error: 'Failed to create link' }, { status: 500 });
  }
}, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 30 } });

export const GET = withRateLimit(async function GET(_request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = createServerClient();
    const { data, error } = await db
      .from('tracking_links')
      .select('id,destination_url,affiliate_id,campaign_id,active,created_at')
      .eq('tenant_id', user.id);

    if (error) throw new Error(error.message ?? 'DB error');

    const rows = (data ?? []) as Array<{
      id: string;
      destination_url: string;
      affiliate_id: string | null;
      campaign_id: string | null;
      active: number;
      created_at: string;
    }>;

    return NextResponse.json({
      links: rows.map((r) => ({
        id: r.id,
        destinationUrl: r.destination_url,
        affiliateId: r.affiliate_id,
        campaignId: r.campaign_id,
        active: r.active === 1,
        createdAt: r.created_at,
        shortUrl: `https://track.${PRODUCTION_TECHNICAL_HOSTNAME}/r/${r.id}`,
      })),
    });
  } catch (err) {
    logger.error('[tracking] List links failed', err instanceof Error ? err : new Error(String(err)), {
      userId: user.id,
    });
    return NextResponse.json({ error: 'Failed to list links' }, { status: 500 });
  }
}, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } });
