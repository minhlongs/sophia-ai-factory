/**
 * @module tree/video/c2pa-credentials
 * Public barrel for post-FFmpeg C2PA Content Credentials (`uuid` JUMBF MP4) signer
 * and Dec-2026/2027 Platform AI Label Matrix.
 */

export {
  C2PA_JUMBF_UUID_HEX,
  C2PA_JUMBF_UUID_BYTES,
  assertFinalPostFfmpegPipelineStage,
  parseMp4TopLevelBoxes,
  signMp4WithC2paContentCredentials,
  verifyMp4C2paContentCredentials,
  buildMinimalValidMp4Fixture,
  type C2paDigitalSourceType,
  type C2paProductionMode,
  type C2paSignatureAlgorithm,
  type PipelineStageName,
  type PipelineStageRecord,
  type Mp4TopLevelBox,
  type C2paModelLineageEntry,
  type C2paClaimManifest,
  type SignMp4C2paInput,
  type SignMp4C2paResult,
  type VerifyMp4C2paResult,
} from './c2pa-jumbf-mp4-signer';

export {
  PLATFORM_AI_LABEL_MATRIX,
  resolvePlatformAiDisclosurePlan,
  type DistributionPlatformId,
  type PlatformAiLabelRule,
  type PlatformAiDisclosureInput,
  type PlatformDisclosureDirective,
  type PlatformAiDisclosurePlan,
} from './platform-ai-label-matrix';
