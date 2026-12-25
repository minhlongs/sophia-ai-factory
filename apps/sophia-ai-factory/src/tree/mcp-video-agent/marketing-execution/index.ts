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

export { handleExecuteMarketingCampaign } from './execute-marketing-campaign-pack';
export { handleCompileGeoSeoPack } from './compile-geo-seo-pack';
export {
  handlePullMarketingTelemetry,
  type BottleneckDiagnosisCode,
} from './pull-marketing-telemetry';
