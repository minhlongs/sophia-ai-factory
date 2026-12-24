/**
 * Customer Activity & Job Telemetry Resolvers.
 * @module land/growth/retention/activity-resolvers
 */

import { getD1 } from '@/seed/db/client';

type D1Client = ReturnType<typeof getD1> extends Promise<infer T> ? T : never;

interface D1SessionRow {
  updatedAt: string | null;
  createdAt: string | null;
}

interface D1StreakRow {
  last_activity_date: string | null;
  updated_at: number | null;
}

interface D1JobStatusRow {
  status: string;
  cnt: number;
}

export async function resolveLastActiveTimestamp(
  db: D1Client,
  userId: string,
  userCreatedAt: string | null,
): Promise<number | null> {
  let lastActiveMs: number | null = null;
  if (!db) return null;

  try {
    const sessionRow = await db
      .prepare('SELECT updatedAt, createdAt FROM "session" WHERE userId = ? ORDER BY createdAt DESC LIMIT 1')
      .bind(userId)
      .first<D1SessionRow>();

    if (sessionRow?.updatedAt) {
      lastActiveMs = new Date(sessionRow.updatedAt).getTime();
    } else if (sessionRow?.createdAt) {
      lastActiveMs = new Date(sessionRow.createdAt).getTime();
    }
  } catch {
    // Non-fatal
  }

  try {
    const streakRow = await db
      .prepare('SELECT last_activity_date, updated_at FROM user_streaks WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .bind(userId)
      .first<D1StreakRow>();

    if (streakRow?.last_activity_date) {
      const streakTime = new Date(streakRow.last_activity_date).getTime();
      if (!Number.isNaN(streakTime) && (!lastActiveMs || streakTime > lastActiveMs)) {
        lastActiveMs = streakTime;
      }
    }
  } catch {
    // Non-fatal
  }

  if (!lastActiveMs && userCreatedAt) {
    lastActiveMs = new Date(userCreatedAt).getTime();
  }

  return lastActiveMs;
}

async function queryJobStatusCounts(
  db: NonNullable<D1Client>,
  sql: string,
  userId: string,
  completedStatuses: ReadonlySet<string>,
): Promise<{ completedJobs: number; failedJobs: number }> {
  let completedJobs = 0;
  let failedJobs = 0;
  try {
    const rows = await db.prepare(sql).bind(userId).all<D1JobStatusRow>();
    for (const row of rows.results ?? []) {
      if (completedStatuses.has(row.status)) {
        completedJobs += row.cnt;
      } else if (row.status === 'failed') {
        failedJobs += row.cnt;
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return { completedJobs, failedJobs };
}

const VIDEO_JOBS_COMPLETED = new Set(['published', 'uploaded', 'completed']);
const LEGACY_VIDEOS_COMPLETED = new Set(['completed']);

export async function resolveRenderJobCounts(
  db: D1Client,
  userId: string,
): Promise<{ completedJobs: number; failedJobs: number }> {
  if (!db) return { completedJobs: 0, failedJobs: 0 };

  const primary = await queryJobStatusCounts(
    db,
    'SELECT status, COUNT(*) as cnt FROM video_jobs WHERE user_id = ? GROUP BY status',
    userId,
    VIDEO_JOBS_COMPLETED,
  );
  if (primary.completedJobs > 0 || primary.failedJobs > 0) {
    return primary;
  }

  return queryJobStatusCounts(
    db,
    'SELECT status, COUNT(*) as cnt FROM videos WHERE user_id = ? GROUP BY status',
    userId,
    LEGACY_VIDEOS_COMPLETED,
  );
}
