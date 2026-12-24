/**
 * Sophia Flow SceneBuilder — Structural Types.
 *
 * Pure client-safe types for the 9:16 interactive NLE studio
 * (`$0.00` Sophia COGS, `0 bytes` Sophia R2).
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-types
 */

export type SceneBuilderLocale = 'vi' | 'en';

export type KolCompositeMode = 'pip_bottom_right' | 'split_bottom_40' | 'fullscreen_cutback';

export type KolDemoLayoutPreference = 'pip_bottom_right' | 'split_bottom_40';

export type FlowConversionArchetypeId =
  | 'saas_split_60_40'
  | 'three_tool_replacement'
  | 'calm_b2b_micro_feature'
  | 'coupon_flash_proof'
  | 'podcast_clip_split';

export type DemoPlaybackRateOption = 1 | 1.5 | 1.65 | 1.85;

export const DEMO_PLAYBACK_RATE_OPTIONS: readonly DemoPlaybackRateOption[] = [
  1, 1.5, 1.65, 1.85,
];

export const DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE: DemoPlaybackRateOption = 1.65;

export type SceneBuilderBeatPhase =
  | 'hook'
  | 'agitation'
  | 'micro_demo'
  | 'roi_proof'
  | 'cta_toast';

export type ScreenSourceKind = 'guided_saas_canvas' | 'live_tab_recording' | 'local_video_file';

export interface SceneBuilderFocalClick {
  readonly id: string;
  readonly timestampMs: number;
  readonly x: number;
  readonly y: number;
  readonly targetScale: number;
  readonly holdMs: number;
  readonly label: string;
}

export interface SceneBuilderCaptionWord {
  readonly word: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface SceneBuilderBeat {
  readonly id: string;
  readonly index: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly phase: SceneBuilderBeatPhase;
  readonly kolMode: KolCompositeMode;
  readonly stepTitle: string;
  readonly screenCaption: string;
  readonly scriptLine: string;
  readonly roiBadge?: string;
}

export interface SceneBuilderIngredients {
  readonly kolName: string;
  readonly kolRole: string;
  readonly kolIdentityLocked: boolean;
  readonly productName: string;
  readonly productDomain?: string;
  readonly screenSourceKind: ScreenSourceKind;
  readonly screenVideoUrl: string | null;
  readonly screenFileName: string | null;
  readonly voiceoverNote: string;
}

export interface SceneBuilderProject {
  readonly id: string;
  readonly locale: SceneBuilderLocale;
  readonly durationMs: number;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  readonly topHookBadge: string;
  readonly couponCode: string;
  readonly kolLayoutPreference: KolDemoLayoutPreference;
  readonly demoPlaybackRate: number;
  readonly archetypeId?: FlowConversionArchetypeId;
  readonly ingredients: SceneBuilderIngredients;
  readonly beats: readonly SceneBuilderBeat[];
  readonly focalClicks: readonly SceneBuilderFocalClick[];
  readonly captions: readonly SceneBuilderCaptionWord[];
}

export interface ExportSceneBuilderResult {
  readonly blob: Blob;
  readonly byteSize: number;
  readonly durationSec: number;
  readonly backend: 'webcodecs_gpu' | 'pure_js_fallback';
  readonly width: number;
  readonly height: number;
  readonly fps: number;
}

export {
  createStarterAffiliateFlowProject,
  rebuildProjectCaptions,
} from './scenebuilder-starter-project';
