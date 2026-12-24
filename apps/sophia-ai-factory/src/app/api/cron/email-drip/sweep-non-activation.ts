/**
 * Re-engagement, win-back, post-purchase, first-success sweeps.
 * Extracted from sweep-activation-rest.ts to keep all files under 200 LOC.
 * @module app/api/cron/email-drip/sweep-non-activation
 */
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  evaluateReEngagementD14Emails,
  evaluateWinBackEmails,
} from '@/tree/email/lifecycle-email-rules';
import { processDecisions } from './sweep-helpers';
import { runPostPurchaseNudgeSweep, runFirstSuccessSweep } from './sweep-post-purchase';
import type {
  ReEngagementCandidateRow,
  CancelledSubscriptionRow,
} from './email-drip-types';

export interface NonActivationSweepCounts {
  reEngagement: number; winBack: number;
  postPurchaseNudge: number; firstSuccess: number;
}

async function runReEngagementSweep(db: D1Database, now: number, nowSec: number): Promise<number> {
  const candidates = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.createdAt,
              (SELECT MAX(s.createdAt) FROM session s WHERE s.userId = u.id) AS last_login_at,
              (SELECT MAX(v.created_at) FROM videos v WHERE v.user_id = u.id) AS last_video_at,
              (SELECT sub.status FROM subscriptions sub WHERE sub.user_id = u.id ORDER BY sub.updated_at DESC LIMIT 1) AS sub_status
       FROM user u
       WHERE datetime(u.createdAt) >= datetime('now', '-15 days')
         AND datetime(u.createdAt) <= datetime('now', '-13 days', '-12 hours')`,
    )
    .all<ReEngagementCandidateRow>();

  let sent = 0;
  for (const cand of candidates.results ?? []) {
    try {
      const signupMs = Date.parse(cand.createdAt);
      if (Number.isNaN(signupMs)) continue;
      const lastLoginMs = cand.last_login_at ? Date.parse(cand.last_login_at) : NaN;
      const lastVideoMs = cand.last_video_at ? cand.last_video_at * 1000 : NaN;
      const lastActivityMs = Math.max(
        Number.isFinite(lastLoginMs) ? lastLoginMs : 0,
        Number.isFinite(lastVideoMs) ? lastVideoMs : 0,
      );

      const decisions = evaluateReEngagementD14Emails(
        {
          signupAt: signupMs,
          lastActivityAt: lastActivityMs > 0 ? lastActivityMs : null,
          subscriptionActive: cand.sub_status === 'active',
          ownerFullName: cand.name ?? cand.email.split('@')[0],
          locale: 'en',
        },
        now,
      );

      sent += await processDecisions(db, cand.id, cand.email, decisions, nowSec, `re-engagement ${cand.id}`);
    } catch (e) {
      logger.error(`[email-drip] Re-engagement sweep failed for ${cand.id}`, toError(e));
    }
  }
  return sent;
}

async function runWinBackSweep(db: D1Database, now: number, nowSec: number): Promise<number> {
  const candidates = await db
    .prepare(
      `SELECT s.user_id, u.email, u.name, s.updated_at
       FROM subscriptions s
       JOIN user u ON u.id = s.user_id
       WHERE s.status = 'cancelled'
         AND s.user_id IS NOT NULL
         AND datetime(s.updated_at) >= datetime('now', '-61 days')
         AND datetime(s.updated_at) <= datetime('now', '-59 days', '-12 hours')`,
    )
    .all<CancelledSubscriptionRow>();

  let sent = 0;
  for (const row of candidates.results ?? []) {
    try {
      const cancelledMs = Date.parse(row.updated_at);
      if (Number.isNaN(cancelledMs)) continue;

      const decisions = evaluateWinBackEmails(
        {
          cancelledAt: cancelledMs,
          cancelledAtIso: new Date(cancelledMs).toISOString().slice(0, 10),
          reactivatedAt: null,
          ownerFullName: row.name ?? row.email.split('@')[0],
          locale: 'en',
        },
        now,
      );

      sent += await processDecisions(db, row.user_id, row.email, decisions, nowSec, `win-back ${row.user_id}`);
    } catch (e) {
      logger.error(`[email-drip] Win-back sweep failed for ${row.user_id}`, toError(e));
    }
  }
  return sent;
}

/** Run re-engagement, win-back, post-purchase, first-success sweeps. */
export async function runNonActivationSweeps(
  db: D1Database, now: number, nowSec: number,
): Promise<NonActivationSweepCounts> {
  const reEngagement = await runReEngagementSweep(db, now, nowSec);
  const winBack = await runWinBackSweep(db, now, nowSec);
  const postPurchaseNudge = await runPostPurchaseNudgeSweep(db, now, nowSec);
  const firstSuccess = await runFirstSuccessSweep(db, now, nowSec);

  return { reEngagement, winBack, postPurchaseNudge, firstSuccess };
}
