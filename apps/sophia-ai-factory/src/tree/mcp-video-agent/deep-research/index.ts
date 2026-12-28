export {
  DEEP_RESEARCH_DOSSIER_SCHEMA,
  DeepResearchInputSchema,
  type DeepResearchDossierV1,
  type DeepResearchRequestV1,
  type DealSafetyVerdict,
} from './deep-research-types';
export {
  ALLOWED_DEEP_RESEARCH_ORIGINS,
  BANNED_FAKE_EXPERIENCE_PATTERNS,
  assertAllowedDeepResearchProviderUrl,
  isSafePublicResearchTargetUrl,
  sanitizeUntrustedScrapedText,
  detectFakeFirstPersonExperience,
} from './deep-research-sanitizer';
export {
  scoreTenCountriesDeterministically,
  buildNativeQueriesForCountry,
  parseAffiliateEconomicsFromText,
} from './deep-research-geo-and-synthesis';
export {
  runByokDeepResearchInWorkerRam,
  type ByokDeepResearchDeps,
} from './byok-deep-research-worker-engine';
export {
  formatPtsRangeTag,
  formatPtsValue,
  normalizeAndMergePtsVideoChunks,
  parsePtsTaggedCaptionLines,
  type MergedPtsAutopsySegment,
  type PtsTemporalAutopsyResult,
  type RawTemporalVideoChunk,
} from './pts-temporal-chunk-autopsy';
export {
  fetchSafePublicHttpsTextWithManualRedirects,
  runDirectWebMacroFallback,
  runPublicRedditMicroFallback,
  shouldInvalidateDeepResearchCache,
  type DeepResearchByokProviderName,
  type DirectWebMacroFallbackResult,
  type SafePublicHttpsTextOptions,
  type SafePublicHttpsTextResult,
} from './zero-key-web-fallback';
