/**
 * Publish Pipeline Monitor — pure short-form video channel health evaluator.
 *
 * Tracks per-channel publish success rate, p95 latency, zero-post stall,
 * and canonical failure taxonomy strictly for short-form video channels:
 * YouTube Shorts (`youtube`), TikTok (`tiktok`), Instagram Reels (`instagram`).
 *
 * Layer: tree (domain-specific reusable). Pure — no DB or network calls.
 *
 * @module tree/distribution/pipeline-monitor
 */

export const SHORT_FORM_VIDEO_CHANNELS = ['youtube', 'tiktok', 'instagram'] as const;

export type ShortFormVideoChannel = (typeof SHORT_FORM_VIDEO_CHANNELS)[number];

export const PUBLISH_FAILURE_CATEGORIES = [
  'auth_failure',
  'rate_limit',
  'timeout',
  'quota_exceeded',
  'policy_violation',
  'network_error',
  'server_error',
  'unknown',
] as const;

export type PublishFailureCategory = (typeof PUBLISH_FAILURE_CATEGORIES)[number];

export type PipelineAlertReason =
  | 'failure_rate_spike'
  | 'latency_p95_spike'
  | 'zero_post_stall';

export interface PipelinePostSample {
  workspace_id: string;
  platform: string;
  status: string;
  error: string | null;
  created_at: number;
  scheduled_at: number | null;
  posted_at: number | null;
}

export interface ChannelHealthEvaluation {
  shouldAlert: boolean;
  alertReasons: PipelineAlertReason[];
  publishedCount: number;
  failedCount: number;
  totalCount: number;
  publishSuccessRate: number;
  failureRate: number;
  baselineFailureRate: number;
  p95LatencyMs: number;
  baselineP95LatencyMs: number;
  zeroPostStall: boolean;
  failureTaxonomy: Record<string, number>;
}

export interface WorkspaceChannelGroup {
  workspaceId: string;
  platform: ShortFormVideoChannel;
  rows: PipelinePostSample[];
}

export const PIPELINE_MONITOR_THRESHOLDS = {
  failureRateThreshold: 0.15,
  latencyMultiplier: 2,
  zeroPostRatio: 0.2,
  minBaselineHourly: 5,
  baselineHours: 7 * 24 - 1,
} as const;

const CHANNEL_ALIASES: Record<string, ShortFormVideoChannel> = {
  youtube: 'youtube',
  youtube_shorts: 'youtube',
  'youtube-shorts': 'youtube',
  shorts: 'youtube',
  tiktok: 'tiktok',
  instagram: 'instagram',
  instagram_reels: 'instagram',
  'instagram-reels': 'instagram',
  reels: 'instagram',
};

/**
 * Normalize a raw platform string to a canonical short-form video channel.
 * Returns null for off-mission text social networks (x, facebook, blog, whatsapp, etc.).
 */
export function normalizeShortFormChannel(raw: string): ShortFormVideoChannel | null {
  const key = raw.trim().toLowerCase();
  return CHANNEL_ALIASES[key] ?? null;
}

export function isShortFormVideoChannel(raw: string): raw is ShortFormVideoChannel {
  return normalizeShortFormChannel(raw) !== null;
}

/**
 * Normalize Unix timestamps to milliseconds.
 * Handles both Unix seconds (< 1e12) and Unix milliseconds (>= 1e12).
 */
export function normalizeTimestampMs(ts: number): number {
  if (!Number.isFinite(ts) || ts <= 0) return 0;
  return ts < 1_000_000_000_000 ? ts * 1000 : ts;
}

/**
 * Classify a raw publish error string into a bounded canonical failure taxonomy.
 */
export function classifyPublishFailure(rawError: string | null | undefined): PublishFailureCategory {
  if (!rawError || !rawError.trim()) return 'unknown';
  const msg = rawError.toLowerCase();

  if (/\b(401|403|unauth\w*|invalid[\s_-]+grant|token[\s_-]+expired|oauth\w*|revoked|auth(?:enticat|oriz)?\w*)\b/.test(msg)) {
    return 'auth_failure';
  }
  if (/\b(429|rate[\s_-]?limit\w*|too[\s_-]+many[\s_-]+requests|throttl\w*)\b/.test(msg)) {
    return 'rate_limit';
  }
  if (/\b(quota\w*|limit[\s_-]+exceeded|(?:daily|upload)[\s_-]+limit)\b/.test(msg)) {
    return 'quota_exceeded';
  }
  if (/\b(timeout\w*|timed?[\s_-]*out|etimedout|deadline|abort\w*)\b/.test(msg)) {
    return 'timeout';
  }
  if (/\b(policy|copyright|community[\s_-]+guideline\w*|spam|nsfw|blocked|rejected|strike)\b/.test(msg)) {
    return 'policy_violation';
  }
  if (/\b(econnreset|econnrefused|enotfound|network|socket|dns|fetch[\s_-]+failed)\b/.test(msg)) {
    return 'network_error';
  }
  if (/\b(500|502|503|504|server[\s_-]+error|internal[\s_-]+error|api[\s_-]+error|upstream|unavailable)\b/.test(msg)) {
    return 'server_error';
  }
  return 'unknown';
}

/**
 * Compute nearest-rank p95 latency in milliseconds, clamping negative samples to 0.
 */
export function computeP95LatencyMs(samplesMs: readonly number[]): number {
  const valid = samplesMs
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.max(0, n))
    .sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  const idx = Math.min(valid.length - 1, Math.max(0, Math.ceil(valid.length * 0.95) - 1));
  return Math.round(valid[idx]);
}

function isPublishedStatus(status: string): boolean {
  return status === 'published' || status === 'success';
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/**
 * Group distribution_posts rows by (workspaceId, shortFormChannel).
 * Drops off-mission platforms and rows with empty workspace_id.
 */
export function groupShortFormRows(rows: readonly PipelinePostSample[]): WorkspaceChannelGroup[] {
  const groups = new Map<string, WorkspaceChannelGroup>();
  for (const row of rows) {
    const workspaceId = row.workspace_id?.trim();
    if (!workspaceId) continue;
    const channel = normalizeShortFormChannel(row.platform);
    if (!channel) continue;

    const mapKey = `${workspaceId}\0${channel}`;
    let group = groups.get(mapKey);
    if (!group) {
      group = { workspaceId, platform: channel, rows: [] };
      groups.set(mapKey, group);
    }
    group.rows.push(row);
  }
  return Array.from(groups.values());
}

/**
 * Evaluate pipeline health for a single (workspace, short-form channel) group.
 */
export function evaluateShortFormChannelHealth(
  rows: readonly PipelinePostSample[],
  hourAgoMs: number,
  sevenDaysAgoMs: number,
): ChannelHealthEvaluation {
  const currentHourRows = rows.filter((r) => normalizeTimestampMs(r.created_at) >= hourAgoMs);
  const totalCount = currentHourRows.length;
  const failedCount = currentHourRows.filter((r) => r.status === 'failed').length;
  const publishedCount = currentHourRows.filter((r) => isPublishedStatus(r.status)).length;

  const baselineRows = rows.filter((r) => {
    const ts = normalizeTimestampMs(r.created_at);
    return ts >= sevenDaysAgoMs && ts < hourAgoMs;
  });

  const baselineHours = PIPELINE_MONITOR_THRESHOLDS.baselineHours;
  const baselineFailedHourly =
    baselineRows.filter((r) => r.status === 'failed').length / baselineHours;
  const baselineTotalHourly = baselineRows.length / baselineHours;

  const failureRate = totalCount > 0 ? round6(failedCount / totalCount) : 0;
  const baselineFailureRate =
    baselineTotalHourly > 0 ? round6(baselineFailedHourly / baselineTotalHourly) : 0;

  const extractLatencies = (items: readonly PipelinePostSample[]): number[] => {
    const samples: number[] = [];
    for (const r of items) {
      if (!isPublishedStatus(r.status) || r.posted_at === null || r.scheduled_at === null) {
        continue;
      }
      const postedMs = normalizeTimestampMs(r.posted_at);
      const scheduledMs = normalizeTimestampMs(r.scheduled_at);
      if (postedMs > 0 && scheduledMs > 0) {
        samples.push(postedMs - scheduledMs);
      }
    }
    return samples;
  };

  const p95LatencyMs = computeP95LatencyMs(extractLatencies(currentHourRows));
  const baselineP95LatencyMs = computeP95LatencyMs(extractLatencies(baselineRows));

  const failureTaxonomy: Record<string, number> = {};
  for (const row of currentHourRows) {
    if (row.status !== 'failed') continue;
    const category = classifyPublishFailure(row.error);
    failureTaxonomy[category] = (failureTaxonomy[category] ?? 0) + 1;
  }

  const zeroPostStall =
    totalCount < baselineTotalHourly * PIPELINE_MONITOR_THRESHOLDS.zeroPostRatio &&
    baselineTotalHourly > PIPELINE_MONITOR_THRESHOLDS.minBaselineHourly;

  const publishSuccessRate =
    totalCount > 0 ? round6(publishedCount / totalCount) : zeroPostStall ? 0 : 1;

  const alertReasons: PipelineAlertReason[] = [];
  if (
    totalCount > 0 &&
    failureRate > PIPELINE_MONITOR_THRESHOLDS.failureRateThreshold &&
    failureRate > baselineFailureRate * 2
  ) {
    alertReasons.push('failure_rate_spike');
  }
  if (
    p95LatencyMs > 0 &&
    baselineP95LatencyMs > 0 &&
    p95LatencyMs > baselineP95LatencyMs * PIPELINE_MONITOR_THRESHOLDS.latencyMultiplier
  ) {
    alertReasons.push('latency_p95_spike');
  }
  if (zeroPostStall) {
    alertReasons.push('zero_post_stall');
  }

  return {
    shouldAlert: alertReasons.length > 0,
    alertReasons,
    publishedCount,
    failedCount,
    totalCount,
    publishSuccessRate,
    failureRate,
    baselineFailureRate,
    p95LatencyMs,
    baselineP95LatencyMs,
    zeroPostStall,
    failureTaxonomy,
  };
}
