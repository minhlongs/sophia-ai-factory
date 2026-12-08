/**
 * POST /api/performance/events — Record performance event
 *
 * Phase 4: Creative Learning Loop
 *
 * Auth: session-based via getCurrentUser()
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { recordPerformanceEvent, newPerformanceEventId } from '@/tree/performance';
import type { PerformanceEvent } from '@/seed/types/creative-domain';
import { createLogger } from '@/seed/utils/logger-utility';

export const dynamic = 'force-dynamic';

const logger = createLogger('api/performance/events');

const MAX_RAW_DATA_KEYS = 50;
const MAX_RAW_DATA_BYTES = 16_384;

const eventSchema = z.object({
  workspaceId: z.string().trim().min(1).max(128),
  assetId: z.string().trim().min(1).max(128),
  projectId: z.string().trim().max(128).optional(),
  entityType: z.string().trim().min(1).max(64),
  entityId: z.string().trim().min(1).max(128),
  eventType: z.string().trim().min(1).max(64),
  count: z.number().int().positive().max(1_000_000).default(1),
  valueCents: z.number().int().nonnegative().max(1_000_000_000).default(0),
  channel: z.string().trim().max(64).optional(),
  rawData: z
    .record(z.string().max(64), z.unknown())
    .refine(
      (obj) => Object.keys(obj).length <= MAX_RAW_DATA_KEYS,
      `rawData cannot exceed ${MAX_RAW_DATA_KEYS} keys`,
    )
    .refine(
      (obj) => {
        try {
          return new TextEncoder().encode(JSON.stringify(obj)).byteLength <= MAX_RAW_DATA_BYTES;
        } catch {
          return false;
        }
      },
      `rawData exceeds ${MAX_RAW_DATA_BYTES} byte limit`,
    )
    .optional(),
  recordedAt: z.number().int().nonnegative().max(4_102_444_800_000).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parsed.error.issues.map((e) => e.message) },
        { status: 400 },
      );
    }

    const event: PerformanceEvent = {
      id: newPerformanceEventId(),
      workspaceId: parsed.data.workspaceId,
      assetId: parsed.data.assetId,
      projectId: parsed.data.projectId ?? '',
      entityType: parsed.data.entityType,
      entityId: parsed.data.entityId,
      eventType: parsed.data.eventType,
      count: parsed.data.count,
      valueCents: parsed.data.valueCents,
      channel: parsed.data.channel || 'unknown',
      rawData: parsed.data.rawData ?? {},
      recordedAt: parsed.data.recordedAt ?? Date.now(),
    };

    const hasAccess = await verifyWorkspaceAccess(event.workspaceId, user.id);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await recordPerformanceEvent(event);

    return NextResponse.json({ id: event.id, status: 'recorded' }, { status: 201 });
  } catch (err) {
    logger.error('PERFORMANCE_EVENT_RECORD_ERROR', { error: String(err) });
    return NextResponse.json(
      { error: 'Failed to record performance event' },
      { status: 500 },
    );
  }
}