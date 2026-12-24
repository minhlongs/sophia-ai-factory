/**
 * Distribution Pipeline Scan Helper — metrics calculation & alert evaluation.
 *
 * Delegates short-form channel filtering (YouTube Shorts, TikTok, Instagram Reels),
 * publish success rate, p95 latency, zero-post stall, and failure taxonomy
 * classification to `@/tree/distribution/pipeline-monitor`.
 */

import {
  evaluateShortFormChannelHealth,
  groupShortFormRows,
  type ChannelHealthEvaluation,
  type PipelinePostSample,
  type ShortFormVideoChannel,
  type WorkspaceChannelGroup,
} from '@/tree/distribution/pipeline-monitor';

export const ALERT_THROTTLE_TTL = 6 * 60 * 60; // 6 hours in KV seconds

export type DistPostRow = PipelinePostSample;
export type PipelineMetricsEvaluation = ChannelHealthEvaluation;
export type { ShortFormVideoChannel, WorkspaceChannelGroup };

export function groupRowsByWorkspacePlatform(rows: readonly DistPostRow[]): WorkspaceChannelGroup[] {
  return groupShortFormRows(rows);
}

export function evaluateWorkspacePlatformMetrics(
  platformRows: readonly DistPostRow[],
  hourAgo: number,
  sevenDaysAgo: number,
): PipelineMetricsEvaluation {
  return evaluateShortFormChannelHealth(platformRows, hourAgo, sevenDaysAgo);
}
