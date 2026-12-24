/**
 * Fast Adaptive Polling Backoff for 2026 Flagship Video Generation Jobs
 *
 * Cuts average idle completion latency from 15s down to 3–4s while raising the
 * total Pro-model safety window above 220s across 36 polls:
 * - Polls 1..4:  3s  (12s)
 * - Polls 5..14: 5s  (50s)
 * - Polls 15..36: 8s (176s)
 * Total safety window: 238s across 36 polls.
 *
 * Layer: tree (pure helper — zero external dependencies)
 * @module tree/video/flagship-2026-radar/adaptive-fast-poll
 */

export const FAST_ADAPTIVE_MAX_TALKING_HEAD_POLLS = 36;

/**
 * Returns an Inngest `step.sleep` duration string for a 1-indexed poll attempt.
 * - Polls 1..4  -> `'3s'`
 * - Polls 5..14 -> `'5s'`
 * - Polls 15+   -> `'8s'`
 */
export function resolveFastAdaptivePollSleep(pollIndex: number): string {
  const safePoll = Number.isFinite(pollIndex) ? Math.max(1, Math.floor(pollIndex)) : 1;
  if (safePoll <= 4) return '3s';
  if (safePoll <= 14) return '5s';
  return '8s';
}
