/**
 * /api/v1/tracking/links/[id]
 *
 * GET    — Get tracking link detail with click count
 * DELETE — Soft-delete (set active=0)
 *
 * Auth: getCurrentUser() — tenant isolation enforced
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getTrackingLink } from '@/land/tracking/edge-link';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';

export const dynamic = 'force-dynamic';

const LinkIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid link id');

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse> {
  return withRateLimit(async (_r: NextRequest) => {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsedId = LinkIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid link id' }, { status: 400 });
    }

    try {
      const link = await getTrackingLink(user.id, parsedId.data);
      if (!link) {
        return NextResponse.json({ error: 'Link not found' }, { status: 404 });
      }

      let clickCount = 0;
      try {
        const db = createServerClient();
        const { count } = await db
          .from('tracking_clicks')
          .select('id', { count: 'exact', head: true })
          .eq('link_id', parsedId.data);
        clickCount = count ?? 0;
      } catch { /* non-fatal */ }

      return NextResponse.json({ ...link, clickCount });
    } catch (err) {
      logger.error('[tracking] Get link failed', err instanceof Error ? err : new Error(String(err)), {
        userId: user.id,
        linkId: parsedId.data,
      });
      return NextResponse.json({ error: 'Failed to fetch link' }, { status: 500 });
    }
  }, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 60 } })(_request);
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse> {
  return withRateLimit(async (_r: NextRequest) => {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const parsedId = LinkIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Invalid link id' }, { status: 400 });
    }

    try {
      const link = await getTrackingLink(user.id, parsedId.data);
      if (!link) {
        return NextResponse.json({ error: 'Link not found' }, { status: 404 });
      }

      const db = createServerClient();
      const { error } = await db
        .from('tracking_links')
        .update({ active: 0 })
        .eq('id', parsedId.data)
        .eq('tenant_id', user.id);

      if (error) {
        throw new Error('Tracking link update failed');
      }

      return NextResponse.json({ success: true });
    } catch (err) {
      logger.error('[tracking] Delete link failed', err instanceof Error ? err : new Error(String(err)), {
        userId: user.id,
        linkId: parsedId.data,
      });
      return NextResponse.json({ error: 'Failed to delete link' }, { status: 500 });
    }
  }, { addHeaders: true, config: { intervalMs: 60_000, maxRequests: 30 } })(_request);
}
