/**
 * Sophia FAL-RTK — 5-Modality Outbound Prompt, Duration & Payload Compiler Types
 *
 * Layer: tree (imports seed only)
 * @module tree/video/fal-rtk/fal-rtk-types
 */

export type FalModality =
  | 'talking_head'
  | 'cinema_video'
  | 'image_portrait'
  | 'tts_audio'
  | 'foley_audio'
  | 'llm_text'
  | 'ffmpeg_compose';

export interface FalRtkPromptCompressionOptions {
  readonly allowTitleCardText?: boolean;
  readonly maxWords?: number;
}

export interface FalRtkPromptCompressionResult {
  readonly prompt: string;
  readonly originalChars: number;
  readonly compiledChars: number;
  readonly savedChars: number;
  readonly strippedSlopTokens: readonly string[];
  readonly strippedCameraVerbs: readonly string[];
  readonly wordCount: number;
}

export interface FalRtkTtsCompressionOptions {
  readonly supportsEmotionTags?: boolean;
}

export interface FalRtkTtsCompressionResult {
  readonly text: string;
  readonly originalChars: number;
  readonly compiledChars: number;
  readonly savedChars: number;
  readonly strippedTags: readonly string[];
}

export interface FalRtkLlmBudget {
  readonly maxTokens: number;
  readonly temperature: number;
}

export interface FalRtkLlmPromptResult {
  readonly prompt: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly originalChars: number;
  readonly compiledChars: number;
  readonly savedChars: number;
}

export interface FalRtkBillingOptimizeOptions {
  readonly rtkGraceSnap?: boolean;
  readonly preferRetentionCut?: boolean;
  readonly allowNativeModelAudio?: boolean;
}

export interface FalRtkBillingOptimizeResult {
  readonly payload: Record<string, unknown>;
  readonly originalDurationSec?: number;
  readonly optimizedDurationSec?: number;
  readonly durationClamped: boolean;
  readonly audioTaxBlocked: boolean;
}

export interface FalRtkCompileOptions extends FalRtkBillingOptimizeOptions {
  readonly allowTitleCardText?: boolean;
  readonly supportsEmotionTags?: boolean;
  readonly injectAntiGibberishNegative?: boolean;
  readonly lockHailuoDocumentaryBracket?: boolean;
}

export interface FalRtkSavingsReceipt {
  readonly modality: FalModality;
  readonly originalChars: number;
  readonly compiledChars: number;
  readonly savedChars: number;
  readonly strippedSlopTokens: readonly string[];
  readonly audioTaxBlocked: boolean;
  readonly durationClamped: boolean;
  readonly rtkHash: string;
}

export interface FalRtkCompiledPayload {
  readonly payload: Record<string, unknown>;
  readonly receipt: FalRtkSavingsReceipt;
}

export interface FalRtkCacheEntry {
  readonly mediaUrl: string;
  readonly modelId: string;
  readonly rtkHash: string;
  readonly cachedAtMs: number;
  readonly expiresAtMs: number;
}
