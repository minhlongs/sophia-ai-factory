/**
 * Cửu Biến Stop-Loss & 200-View Jail Detector
 * Pure evaluator that distinguishes Hook Failure from Distribution Suppression
 * and enforces hard BYOK spend / distribution stop-losses with Telegram pivot options.
 *
 * Layer: tree (pure domain logic) | LOC: < 200 | Zero :any
 * @module tree/strategy/cuu-bien-stop-loss
 */

export type DistributionHealth = 'HEALTHY' | 'HOOK_FAILURE' | 'DISTRIBUTION_SUPPRESSION';

export type StopLossStatus =
  | 'ACTIVE'
  | 'HOLD_TRIAL_BAKING'
  | 'PAUSED_DISTRIBUTION_DEAD'
  | 'PAUSED_STOP_LOSS';

export interface DistributionHealthMetrics {
  views24h: number;
  avgViewPercentage: number;
  engagementRate: number;
  /** Optional fraction [0..1] of views coming from Shorts/FYP feed. */
  shortsFeedShare?: number;
}

export interface StopLossInput {
  consecutiveZeroClickVideos: number;
  consecutiveSuppressedVideos: number;
  totalByokSpendUsd: number;
  commissionUsd: number;
  conversions: number;
  /** SaaS Free Trial window in days (0 | 7 | 14 | 30). When > 0, protects active trials from premature stop-loss. */
  trialWindowDays?: number;
  /** Observed cohort age in hours. */
  observedWindowHours?: number;
  /** Observed affiliate clicks in the cohort. */
  clicks?: number;
  /** Pending SaaS trial signups awaiting paid conversion. */
  pendingTrialsCount?: number;
}

export interface StopLossPivotOption {
  id: 'PIVOT_SEARCH_INTENT' | 'PIVOT_NEW_OFFER' | 'PIVOT_NEW_CHANNEL_OR_HOOK';
  command: string;
  labelEn: string;
  labelVi: string;
}

export interface StopLossDecision {
  status: StopLossStatus;
  shouldPause: boolean;
  reason: string;
  spendCapUsd: number;
  pivotOptions: StopLossPivotOption[];
}

export const JAIL_VIEWS_24H_THRESHOLD = 300;
export const HOOK_FAILURE_AVG_VIEW_PCT_THRESHOLD = 50;
export const SUPPRESSION_AVG_VIEW_PCT_THRESHOLD = 70;
export const SUPPRESSION_ENGAGEMENT_RATE_THRESHOLD = 0.05;
export const MAX_CONSECUTIVE_DEAD_VIDEOS = 3;
export const HARD_BYOK_SPEND_CAP_USD = 10;
export const COMMISSION_SPEND_MULTIPLIER = 1.5;

const TELEGRAM_PIVOT_OPTIONS: readonly StopLossPivotOption[] = [
  {
    id: 'PIVOT_SEARCH_INTENT',
    command: '/campaign pivot search',
    labelEn: 'Switch to High-Intent Search videos (review & comparison queries)',
    labelVi: 'Chuyển sang video Search ý định mua cao (review & so sánh)',
  },
  {
    id: 'PIVOT_NEW_OFFER',
    command: '/campaign pivot offer',
    labelEn: 'Swap to a higher-converting affiliate offer (>= $25 commission)',
    labelVi: 'Đổi sang offer affiliate chuyển đổi cao hơn (hoa hồng >= $25)',
  },
  {
    id: 'PIVOT_NEW_CHANNEL_OR_HOOK',
    command: '/campaign pivot hook',
    labelEn: 'Test a fresh 3-second hook or warm up a clean distribution channel',
    labelVi: 'Thử hook 3 giây mới hoặc làm ấm kênh phân phối sạch',
  },
];

function sanitizeNonNegative(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

/**
 * Classify 200-view jail outcomes into Hook Failure vs Distribution Suppression.
 * - views24h < 300 && shortsFeedShare === 0 -> DISTRIBUTION_SUPPRESSION
 * - views24h < 300 && avgViewPercentage >= 70 && engagementRate >= 0.05 -> DISTRIBUTION_SUPPRESSION
 * - views24h < 300 && avgViewPercentage < 50 -> HOOK_FAILURE
 * - Otherwise -> HEALTHY
 */
export function classifyDistributionHealth(
  metrics: DistributionHealthMetrics,
): DistributionHealth {
  const views24h = sanitizeNonNegative(metrics.views24h);
  const avgViewPercentage = sanitizeNonNegative(metrics.avgViewPercentage);
  const engagementRate = sanitizeNonNegative(metrics.engagementRate);

  if (views24h >= JAIL_VIEWS_24H_THRESHOLD) {
    return 'HEALTHY';
  }

  if (metrics.shortsFeedShare !== undefined && sanitizeNonNegative(metrics.shortsFeedShare) === 0) {
    return 'DISTRIBUTION_SUPPRESSION';
  }

  if (
    avgViewPercentage >= SUPPRESSION_AVG_VIEW_PCT_THRESHOLD &&
    engagementRate >= SUPPRESSION_ENGAGEMENT_RATE_THRESHOLD
  ) {
    return 'DISTRIBUTION_SUPPRESSION';
  }

  if (avgViewPercentage < HOOK_FAILURE_AVG_VIEW_PCT_THRESHOLD) {
    return 'HOOK_FAILURE';
  }

  return 'HEALTHY';
}

/**
 * Evaluate campaign stop-loss rules:
 * - PAUSED_DISTRIBUTION_DEAD when consecutiveZeroClickVideos >= 3 or consecutiveSuppressedVideos >= 3
 * - PAUSED_STOP_LOSS when totalByokSpendUsd > Math.min(10, 1.5 * commissionUsd) && conversions === 0
 * Returns 3 actionable pivot options for @Sophia_Bbot when paused.
 */
export function evaluateStopLoss(input: StopLossInput): StopLossDecision {
  const consecutiveZeroClickVideos = sanitizeNonNegative(input.consecutiveZeroClickVideos);
  const consecutiveSuppressedVideos = sanitizeNonNegative(input.consecutiveSuppressedVideos);
  const totalByokSpendUsd = sanitizeNonNegative(input.totalByokSpendUsd);
  const commissionUsd = sanitizeNonNegative(input.commissionUsd);
  const conversions = sanitizeNonNegative(input.conversions);
  const spendCapUsd = Math.min(
    HARD_BYOK_SPEND_CAP_USD,
    COMMISSION_SPEND_MULTIPLIER * commissionUsd,
  );

  if (
    consecutiveZeroClickVideos >= MAX_CONSECUTIVE_DEAD_VIDEOS ||
    consecutiveSuppressedVideos >= MAX_CONSECUTIVE_DEAD_VIDEOS
  ) {
    return {
      status: 'PAUSED_DISTRIBUTION_DEAD',
      shouldPause: true,
      reason:
        consecutiveSuppressedVideos >= MAX_CONSECUTIVE_DEAD_VIDEOS
          ? 'CONSECUTIVE_DISTRIBUTION_SUPPRESSION'
          : 'CONSECUTIVE_ZERO_CLICK_VIDEOS',
      spendCapUsd,
      pivotOptions: [...TELEGRAM_PIVOT_OPTIONS],
    };
  }

  const trialWindowDays = sanitizeNonNegative(input.trialWindowDays ?? 0);
  const clicks = sanitizeNonNegative(input.clicks ?? 0);
  const pendingTrialsCount = sanitizeNonNegative(input.pendingTrialsCount ?? 0);
  const hasObservedWindow =
    typeof input.observedWindowHours === 'number' &&
    Number.isFinite(input.observedWindowHours) &&
    input.observedWindowHours >= 0;
  const trialBakingCutoffHours = (trialWindowDays + 2) * 24;
  const insideTrialWindow =
    trialWindowDays > 0 &&
    hasObservedWindow &&
    (input.observedWindowHours as number) < trialBakingCutoffHours;

  if (totalByokSpendUsd > spendCapUsd && conversions === 0) {
    if (insideTrialWindow && (clicks >= 15 || pendingTrialsCount >= 1)) {
      return {
        status: 'HOLD_TRIAL_BAKING',
        shouldPause: false,
        reason: 'TRIAL_WINDOW_BAKING',
        spendCapUsd,
        pivotOptions: [],
      };
    }
    return {
      status: 'PAUSED_STOP_LOSS',
      shouldPause: true,
      reason: 'BYOK_SPEND_CAP_EXCEEDED_ZERO_CONVERSIONS',
      spendCapUsd,
      pivotOptions: [...TELEGRAM_PIVOT_OPTIONS],
    };
  }

  return {
    status: 'ACTIVE',
    shouldPause: false,
    reason: 'WITHIN_RISK_LIMITS',
    spendCapUsd,
    pivotOptions: [],
  };
}
