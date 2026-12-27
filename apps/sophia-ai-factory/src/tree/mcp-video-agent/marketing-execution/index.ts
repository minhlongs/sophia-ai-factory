/**
 * Public barrel for Sophia Cloud Marketing Execution & Telemetry Bridge.
 *
 * Layer: tree/mcp-video-agent/marketing-execution
 * @module tree/mcp-video-agent/marketing-execution
 */

export {
  AuthoredCreativeOverridesSchema,
  CompileGeoSeoPackInputSchema,
  ExecuteMarketingCampaignInputSchema,
  MARKETING_EXECUTION_TOOL_DESCRIPTORS,
  MARKETING_EXECUTION_TOOL_NAMES,
  PullMarketingTelemetryInputSchema,
  ROUTING_MODES,
  SynthesizeByokFalMediaInputSchema,
  VIRAL_PACK_JOB_KEYS,
  ViralPackPollJobInputSchema,
  detectBannedHypePhrase,
  isSafePublicHttpsUrl,
  validateDirectBrandNetwork,
  type AuthoredCreativeOverrides,
  type CompileGeoSeoPackInput,
  type ExecuteMarketingCampaignInput,
  type MarketingExecutionToolDescriptor,
  type MarketingExecutionToolName,
  type MarketingRoutingMode,
  type PullMarketingTelemetryInput,
  type SynthesizeByokFalMediaInput,
  type ViralPackJobKey,
  type ViralPackPollJobInput,
} from './marketing-execution-schemas';

export {
  synthesizeByokFalMediaInWorkerRam,
  type ByokFalMediaBrollResult,
  type ByokFalMediaSynthesisResult,
  type ByokFalMediaSynthesisStatus,
  type ByokFalMediaSynthesizerDeps,
  type ByokFalMediaSynthesizerInput,
  type ByokFalMediaTtsResult,
} from './byok-fal-media-synthesizer';

export {
  buildProportionalWordTimings,
  pollViralPackInWorkerRam,
  submitViralPackInWorkerRam,
  type ViralPackJobDescriptor,
  type ViralPackJobStatus,
  type ViralPackPollResult,
  type ViralPackSubmitResult,
  type ViralPackTtsSegmentResult,
  type ViralPackTtsSegments,
} from './byok-fal-viral-pack-queue';

export {
  autoStageCompletedViralPackInD1,
  commitMcpMediaSyncToWebUiD1,
  initiateMcpMediaSyncUpload,
  type McpMediaSyncCommitted,
  type McpMediaSyncResponse,
  type McpMediaSyncResult,
  type McpMediaSyncUploadInitiated,
} from './mcp-web-ui-video-sync';

export { handleExecuteMarketingCampaign } from './execute-marketing-campaign-pack';
export { handleCompileGeoSeoPack } from './compile-geo-seo-pack';
export {
  handlePullMarketingTelemetry,
  type BottleneckDiagnosisCode,
} from './pull-marketing-telemetry';

export {
  AbPrimaryMetricSchema,
  AntiPersonaExclusionSchema,
  BehavioralBarrierTypeSchema,
  EvidenceProvenanceBucketSchema,
  MARKETING_STRATEGY_BRIEF_SCHEMA_VERSION,
  MarketingStrategyBriefV1Schema,
  MarketingStrategyGateError,
  SOPHIA_SELF_SELLING_STRATEGY_BRIEF,
  SchwartzAwarenessStageSchema,
  VocSignalSchema,
  assertMarketingStrategyGatePass,
  reconcileStrategyClaimsAgainstUiEvidence,
  synthesizeDefaultMarketingStrategyBrief,
  type AbPrimaryMetric,
  type BehavioralBarrierType,
  type EvidenceProvenanceBucket,
  type MarketingStrategyBriefV1,
  type ReconcileStrategyClaimsInput,
  type ReconcileStrategyClaimsResult,
  type SchwartzAwarenessStage,
  type SynthesizeMarketingStrategyBriefInput,
  type VocSignal,
} from './global-marketing-strategy-brief';
