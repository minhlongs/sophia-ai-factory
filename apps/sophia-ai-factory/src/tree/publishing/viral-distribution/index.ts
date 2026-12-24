/**
 * 5-Gate Multi-Platform Viral Distribution Engine — Public Barrel
 *
 * Layer: tree (pure domain logic — zero external side effects)
 * @module tree/publishing/viral-distribution
 */

export {
  compileMultiPlatformViralPack,
  extractTriModalNicheHashtags,
  type CompileMultiPlatformViralPackInput,
  type ExtractTriModalHashtagsInput,
  type InstagramViralMetadata,
  type MultiPlatformViralPack,
  type TikTokViralMetadata,
  type YouTubeViralMetadata,
} from './tri-modal-metadata-compiler';

export {
  evaluatePrePublishViralReadiness,
  type ViralReadinessDimensions,
  type ViralReadinessInput,
  type ViralReadinessResult,
} from './viral-readiness-gate';

export {
  computeGeoPrimeStaggerSchedule,
  GEO_PRIME_LOCALE_PROFILES,
  type GeoPrimeLocaleProfile,
  type GeoPrimeStaggerInput,
  type GeoPrimeStaggerSchedule,
} from './geo-prime-stagger-scheduler';
