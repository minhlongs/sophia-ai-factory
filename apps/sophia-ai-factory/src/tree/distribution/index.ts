/**
 * Distribution OS — barrel export.
 * Layer: tree (domain-specific reusable)
 *
 * @module tree/distribution
 */

export { DistributionError } from './errors';
export type { DistributionErrorCode } from './errors';

export {
  newDistributionPlanId,
  newDistributionAssetId,
  planRowToDomain,
  assetRowToDomain,
  planDomainToRow,
  assetDomainToRow,
} from './types';
export type { DistributionPlanRow, DistributionAssetRow } from './types';

export {
  createDistributionPlan,
  getDistributionPlan,
  listDistributionPlans,
  updateDistributionPlanStatus,
  isValidPlanTransition,
} from './plans';

export {
  createDistributionAsset,
  getDistributionAsset,
  listDistributionAssets,
  updateDistributionAssetStatus,
  markDistributionAssetFailed,
  isValidAssetTransition,
} from './assets';

export {
  SHORT_FORM_VIDEO_CHANNELS,
  PUBLISH_FAILURE_CATEGORIES,
  PIPELINE_MONITOR_THRESHOLDS,
  normalizeShortFormChannel,
  isShortFormVideoChannel,
  normalizeTimestampMs,
  classifyPublishFailure,
  computeP95LatencyMs,
  groupShortFormRows,
  evaluateShortFormChannelHealth,
} from './pipeline-monitor';
export type {
  ShortFormVideoChannel,
  PublishFailureCategory,
  PipelineAlertReason,
  PipelinePostSample,
  ChannelHealthEvaluation,
  WorkspaceChannelGroup,
} from './pipeline-monitor';

export { aggregateDistributionAnalytics } from './analytics';
export type {
  ChannelDistributionAnalytics,
  DistributionAnalyticsSummary,
} from './analytics';
