/**
 * GET /api/performance/aggregates — Workspace performance aggregates
 *
 * Returns: per-channel avg metrics + event counts (from performance_events)
 * Phase 4: Creative Learning Loop
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { createServerClient } from '@/seed/db/client';
import { createLogger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

const logger = createLogger('api/performance/aggregates');

const MAX_WINDOW_HOURS = 720; // 30 days
const DEFAULT_WINDOW_HOURS = 24;
const MAX_GROUP_LIMIT = 200;
const DEFAULT_GROUP_LIMIT = 100;

const querySchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required').max(128, 'workspaceId is too long'),
  windowHours: z
    .string()
    .regex(/^\d+$/, 'windowHours must be a positive integer')
    .transform((v) => Number(v))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= 1 && n <= MAX_WINDOW_HOURS,
      `windowHours must be between 1 and ${MAX_WINDOW_HOURS}`,
    )
    .optional(),
  limit: z
    .string()
    .regex(/^\d+$/, 'limit must be a positive integer')
    .transform((v) => Number(v))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= 1 && n <= MAX_GROUP_LIMIT,
      `limit must be between 1 and ${MAX_GROUP_LIMIT}`,
    )
    .optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = new URL(request.url).searchParams;
    const rawWorkspaceId = searchParams.get('workspaceId');
    if (!rawWorkspaceId || !rawWorkspaceId.trim()) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const parsed = querySchema.safeParse({
      workspaceId: rawWorkspaceId,
      windowHours: searchParams.get('windowHours') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Invalid query parameters',
          details: parsed.error.issues.map((issue) => issue.message),
        },
        { status: 400 },
      );
    }

    const { workspaceId } = parsed.data;
    const windowHours = parsed.data.windowHours ?? DEFAULT_WINDOW_HOURS;
    const groupLimit = parsed.data.limit ?? DEFAULT_GROUP_LIMIT;

    const hasAccess = await verifyWorkspaceAccess(workspaceId, user.id);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const db = createServerClient();
    const windowStart = Date.now() - windowHours * 60 * 60 * 1000;

    // Bounded per-channel aggregates (protects p95 < 200ms SLO)
    const channelRows = await db
      .prepare(
        `SELECT channel, event_type, COUNT(*) as count, AVG(value_cents) as avg_value_cents
         FROM performance_events
         WHERE workspace_id = ? AND recorded_at >= ?
         GROUP BY channel, event_type
         ORDER BY count DESC
         LIMIT ?`,
      )
      .bind(workspaceId, windowStart, groupLimit)
      .all<{ channel: string; event_type: string; count: number; avg_value_cents: number | null }>();

    const channelMap = new Map<
      string,
      { count: number; weightedValueCents: number; eventTypes: string[] }
    >();
    for (const row of channelRows.results ?? []) {
      const count = Number(row.count) || 0;
      const avgVal = Number(row.avg_value_cents ?? 0);
      const existing = channelMap.get(row.channel) ?? {
        count: 0,
        weightedValueCents: 0,
        eventTypes: [],
      };
      existing.count += count;
      existing.weightedValueCents += avgVal * count;
      existing.eventTypes.push(row.event_type);
      channelMap.set(row.channel, existing);
    }

    const aggregates = Array.from(channelMap.entries()).map(([channel, data]) => ({
      channel,
      eventCount: data.count,
      avgValueCents: data.count > 0 ? Math.round(data.weightedValueCents / data.count) : 0,
      eventTypes: data.eventTypes,
    }));

    // Total event count
    const totalRows = await db
      .prepare(`SELECT COUNT(*) as total FROM performance_events WHERE workspace_id = ? AND recorded_at >= ?`)
      .bind(workspaceId, windowStart)
      .all<{ total: number }>();
    const total = Number(totalRows.results?.[0]?.total ?? 0);

    return NextResponse.json({
      workspaceId,
      windowHours,
      totalEvents: total,
      channels: aggregates,
    });
  } catch (err) {
    logger.error('PERFORMANCE_AGGREGATES_ERROR', { error: String(err) });
    return NextResponse.json(
      { error: 'Failed to retrieve performance aggregates' },
      { status: 500 },
    );
  }
}