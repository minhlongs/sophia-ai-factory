/**
 * Sophia FAL-RTK — 5-Modality Outbound Prompt, Duration & Dedup Cost/ROI Compiler
 *
 * Layer: tree (imports seed only)
 * @module tree/video/fal-rtk
 */

export type {
  FalModality,
  FalRtkBillingOptimizeOptions,
  FalRtkBillingOptimizeResult,
  FalRtkCacheEntry,
  FalRtkCompiledPayload,
  FalRtkCompileOptions,
  FalRtkLlmBudget,
  FalRtkLlmPromptResult,
  FalRtkPromptCompressionOptions,
  FalRtkPromptCompressionResult,
  FalRtkSavingsReceipt,
  FalRtkTtsCompressionOptions,
  FalRtkTtsCompressionResult,
} from './fal-rtk-types';

export {
  RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
  RTK_TALKING_HEAD_DEFAULT_DIRECTIVE,
  RTK_TALKING_HEAD_MAX_WORDS,
  RTK_VISUAL_MAX_WORDS,
  RTK_FOLEY_MAX_WORDS,
  RTK_LLM_DEFAULT_BUDGET,
  classifyFalModelModality,
  compressPromptForFalModality,
  compressTtsTextRtk,
  buildRtkLlmRequestBudget,
} from './fal-rtk-prompt-compressor';

export {
  snapVeoDurationRtk,
  snapKlingDurationRtk,
  snapSeedanceDurationRtk,
  optimizeFalVideoBillingParams,
} from './fal-rtk-duration-guard';

export {
  FAL_RTK_CACHE_MAX_ENTRIES,
  FAL_RTK_CACHE_TTL_MS,
  FAL_RTK_CACHE_NAMESPACE_PREFIX,
  FAL_RTK_DEFAULT_CACHE_TENANT_ID,
  isAllowedRtkCachedFalMediaUrl,
  canonicalizeRtkPayload,
  computeFalRtkHash,
  FalRtkDedupCache,
  type FalRtkCacheLookupOptions,
  type FalRtkCacheStoreOptions,
} from './fal-rtk-dedup-cache';

export { compileFalRtkQueuePayload } from './fal-rtk-payload-compiler';
