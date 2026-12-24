/**
 * @module tree/video/vlm-qa-critic/vlm-5pass-critic-types
 * Type contracts for the 5-Pass Independent Post-Render VLM Visual QA Critic.
 */

import type { PresenterMode } from '@/seed/config/compliance-lexical-rules';
import type { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

export type VlmCriticPassId =
  | 'lipsync_and_tail_drift'
  | 'hand_and_face_anatomy'
  | 'saas_ui_and_logo_legibility'
  | 'caption_safe_zone_clearance'
  | 'ad_and_ftc465_compliance';

export const VLM_CRITIC_PASS_ORDER: readonly VlmCriticPassId[] = [
  'lipsync_and_tail_drift',
  'hand_and_face_anatomy',
  'saas_ui_and_logo_legibility',
  'caption_safe_zone_clearance',
  'ad_and_ftc465_compliance',
] as const;

export type VlmCriticMode = 'byok_openrouter' | 'byok_gemini' | 'deterministic_telemetry';

export type VlmTargetPlatform = 'tiktok' | 'instagram_reels' | 'youtube_shorts' | 'linkedin';

export interface VlmSceneFrameInput {
  sceneId: string;
  frameUrls: readonly string[];
  startMs: number;
  endMs: number;
  scriptExcerpt?: string;
  presenterMode?: PresenterMode;
  hasBrandLogo?: boolean;
  /** Measured audio-to-mouth desync in milliseconds (threshold <= 80ms). */
  audioLipSyncDeltaMs?: number;
  /** Hand/face anatomy anomaly score in [0, 1] (>= 0.35 hard blocker). */
  handAnomalyScore?: number;
  /** SaaS UI / logo text legibility score in [0, 100] (< 80 fails). */
  uiTextLegibilityScore?: number;
  /** Caption bottom clearance as percentage of frame height (TikTok/Reels HUD needs >= 22%, hard floor 15%). */
  captionBottomMarginPct?: number;
  /** Caption right-edge clearance as percentage of frame width (action buttons need >= 12%). */
  captionRightMarginPct?: number;
  /** Whether a visible or audible ad/affiliate disclosure is present in the scene. */
  hasAdDisclosure?: boolean;
}

export interface VlmPassFinding {
  sceneId: string;
  severity: 'hard_blocker' | 'warning' | 'info';
  code: string;
  message: string;
  timestampMs?: number;
}

export interface VlmPassResult {
  passId: VlmCriticPassId;
  score: number;
  passed: boolean;
  hardBlockers: VlmPassFinding[];
  warnings: VlmPassFinding[];
  failedSceneIds: string[];
  latencyMs: number;
  estimatedCostUsd: number;
  providerUsed: VlmCriticMode;
}

export interface VlmByokConfig {
  provider: 'openrouter' | 'gemini';
  apiKey: string;
  model?: string;
  endpointUrl?: string;
  timeoutMs?: number;
}

export interface FivePassVlmCriticInput {
  videoUrl?: string;
  scenes: readonly VlmSceneFrameInput[];
  fullScriptText?: string;
  presenterMode?: PresenterMode;
  targetPlatform?: VlmTargetPlatform;
  /** Minimum score required per pass (default: 80). */
  passThreshold?: number;
  /** Optional BYOK VLM provider configuration. Omit for deterministic offline telemetry mode. */
  byokConfig?: VlmByokConfig;
  /** Optional fetch implementation (defaults to SSRF/redirect-hardened fetchRejectRedirects). */
  fetchImpl?: typeof fetchRejectRedirects;
}

export interface FivePassVlmCriticReport {
  passed: boolean;
  overallScore: number;
  passThreshold: number;
  passes: Record<VlmCriticPassId, VlmPassResult>;
  hardBlockerCount: number;
  /** Scene IDs that failed one or more passes and require targeted reroll (healthy scenes excluded). */
  targetedRerollSceneIds: string[];
  /** Scene IDs that passed all 5 passes and must NOT be re-billed. */
  healthySceneIds: string[];
  estimatedInspectionCostUsd: number;
  mode: VlmCriticMode;
  isolatedPromptCount: 5;
}
