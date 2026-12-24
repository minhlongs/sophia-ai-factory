/**
 * MovieAgent + Jellyfish 4-Role Micro-Drama Affiliate Director (`微短剧带货`)
 *
 * Clean-room 4-Role Film Crew (`Screenwriter` -> `AssetContinuityLock` ->
 * `Cinematographer` -> `RhythmEditor`) compiling a `21.5s` (21,500ms) Douyin-style
 * micro-drama affiliate blueprint:
 * - Act 1 (0.0–3.0s): ECU -> MCU conflict hook (`[Push in]`)
 * - Act 2 (3.0–6.5s): OTS tension escalation (`[Truck right, Tilt down]`)
 * - Act 3 (6.5–15.5s): MACRO real UI rescue (`1.85x` cursor zoom + KOL PiP)
 * - Act 4 (15.5–21.5s): MCU payoff & native CTA (`[Static shot]` + coupon toast)
 *
 * Layer: tree (pure compiler — imports sibling modules only)
 * @module tree/video/cn-cinema-director/movie-agent-crew-planner
 */

import {
  deriveAudioEmotionPerformanceCue,
  formatHailuoBracketPrompt,
  type AudioEmotionPerformanceCue,
  type CinemaShotScale,
  type NarrativeBeatRole,
} from './hailuo-camera-choreographer';
import {
  resolveCnCinemaRoute,
  type CnCinemaJobIntent,
  type CnCinemaModelId,
} from './cn-cinema-model-router';

export interface MicroDramaCrewInput {
  productName: string;
  targetPainPoint: string;
  rescueFeatureSteps: readonly [string, string, string];
  kolIngredientUrl: string;
  studioIngredientUrl?: string;
  propIngredientUrl?: string;
  couponCode?: string;
  locale?: 'vi' | 'en';
  lightingMood?: string;
}

export interface MicroDramaUiOverlay {
  kind: 'real_ui_micro_demo' | 'coupon_toast';
  cursorZoomFactor?: number;
  pipReactionEnabled?: boolean;
  steps?: readonly [string, string, string];
  couponCode?: string;
  toastCopy?: string;
}

export interface MicroDramaActBlueprint {
  actIndex: 1 | 2 | 3 | 4;
  title: string;
  beatRole: NarrativeBeatRole;
  startMs: number;
  durationMs: number;
  shotScale: CinemaShotScale | 'MACRO';
  cinemaIntent: CnCinemaJobIntent;
  preferredModel: CnCinemaModelId;
  cameraBracketPrompt: string;
  emotionCue: AudioEmotionPerformanceCue;
  lockedReferenceUrls: string[];
  spokenHookCopy: string;
  uiOverlay?: MicroDramaUiOverlay;
}

export interface MicroDramaCrewStages {
  screenwriter: { premise: string; locale: 'vi' | 'en'; couponCode: string };
  assetContinuityLock: {
    kolIngredientUrl: string;
    referencePool: string[];
    identityLockMode: 'vidu_multi_ref' | 'single_kol_anchor';
  };
  cinematographer: { lightingMood: string; aspectRatio: '9:16'; antiGarbledUiEnforced: true };
  rhythmEditor: {
    totalDurationMs: 21500;
    fps: 30;
    actBoundariesMs: readonly [number, number, number, number, number];
  };
}

export interface MicroDramaBlueprint {
  totalDurationMs: 21500;
  aspectRatio: '9:16';
  width: 1080;
  height: 1920;
  fps: 30;
  crewStages: MicroDramaCrewStages;
  acts: readonly [
    MicroDramaActBlueprint,
    MicroDramaActBlueprint,
    MicroDramaActBlueprint,
    MicroDramaActBlueprint,
  ];
}

const DEFAULT_COUPON_CODE = 'SOPHIA30';
const DEFAULT_LIGHTING = 'dramatic high-contrast studio key light with warm practical rim';

function buildSpokenBeats(
  input: MicroDramaCrewInput,
  couponCode: string,
): readonly [string, string, string, string] {
  if (input.locale === 'vi') {
    return [
      `Vẫn đang mất hàng giờ vì ${input.targetPainPoint}?`,
      `Deadline sát nút mà quy trình cũ vẫn tắc nghẽn ngay trước mắt.`,
      `Chỉ 3 bước với ${input.productName}: ${input.rescueFeatureSteps.join(' -> ')}.`,
      `Gọn trong một lần bấm. Nhập mã ${couponCode} để nhận ưu đãi ngay hôm nay.`,
    ];
  }
  return [
    `Still losing hours every week to ${input.targetPainPoint}?`,
    `Deadlines are closing in while the legacy workflow stalls right on your desk.`,
    `Watch the 3-step ${input.productName} rescue: ${input.rescueFeatureSteps.join(' -> ')}.`,
    `Done in one pass. Use code ${couponCode} for your creator discount today.`,
  ];
}

/** Compile a 4-Role MovieAgent micro-drama affiliate blueprint (`21.5s`, 9:16 1080x1920). */
export function compileMicroDramaBlueprint(input: MicroDramaCrewInput): MicroDramaBlueprint {
  const locale: 'vi' | 'en' = input.locale ?? 'en';
  const couponCode = input.couponCode?.trim() || DEFAULT_COUPON_CODE;
  const lightingMood = input.lightingMood?.trim() || DEFAULT_LIGHTING;
  const referencePool = [
    input.kolIngredientUrl,
    input.studioIngredientUrl,
    input.propIngredientUrl,
  ].filter((url): url is string => Boolean(url && url.trim()));
  const hasMultiRef = referencePool.length >= 2;
  const [beat1Copy, beat2Copy, beat3Copy, beat4Copy] = buildSpokenBeats(input, couponCode);

  const act1Emotion = deriveAudioEmotionPerformanceCue('conflict_hook', 0.9);
  const act2Emotion = deriveAudioEmotionPerformanceCue('tension_escalation', 0.82);
  const act3Emotion = deriveAudioEmotionPerformanceCue('aha_rescue', 0.72);
  const act4Emotion = deriveAudioEmotionPerformanceCue('trust_payoff', 0.85);
  const act2Intent: CnCinemaJobIntent = hasMultiRef ? 'multi_entity_consistency' : 'multi_shot_story';

  const act1: MicroDramaActBlueprint = {
    actIndex: 1, title: 'Act 1: 3s Micro-Drama Conflict Hook', beatRole: 'conflict_hook',
    startMs: 0, durationMs: 3000, shotScale: 'ECU', cinemaIntent: 'precision_camera_blocking',
    preferredModel: resolveCnCinemaRoute('precision_camera_blocking', true, false).primaryModel,
    cameraBracketPrompt: formatHailuoBracketPrompt({
      subjectAction: `Locked KOL protagonist reacts immediately to ${input.targetPainPoint}, transitioning from ECU eyes to MCU studio frame.`,
      shotScale: 'ECU', primaryCommands: ['Push in'], lensFocalLength: '85mm',
      lightingMood, emotionCue: act1Emotion, forbidGarbledUiText: true,
    }),
    emotionCue: act1Emotion, lockedReferenceUrls: [input.kolIngredientUrl], spokenHookCopy: beat1Copy,
  };

  const act2: MicroDramaActBlueprint = {
    actIndex: 2, title: 'Act 2: Over-the-Shoulder Tension Escalation', beatRole: 'tension_escalation',
    startMs: 3000, durationMs: 3500, shotScale: 'OTS', cinemaIntent: act2Intent,
    preferredModel: resolveCnCinemaRoute(act2Intent, true, hasMultiRef).primaryModel,
    cameraBracketPrompt: formatHailuoBracketPrompt({
      subjectAction: `Over-the-shoulder view of the exact same KOL at the locked studio desk facing ${input.targetPainPoint}, monitor softly out-of-focus with zero readable text.`,
      shotScale: 'OTS', primaryCommands: ['Truck right', 'Tilt down'], lensFocalLength: '35mm',
      lightingMood, emotionCue: act2Emotion, forbidGarbledUiText: true,
    }),
    emotionCue: act2Emotion, lockedReferenceUrls: referencePool, spokenHookCopy: beat2Copy,
  };

  const act3: MicroDramaActBlueprint = {
    actIndex: 3, title: 'Act 3: Real SaaS UI Rescue (1.85x Cursor Zoom + KOL PiP)', beatRole: 'aha_rescue',
    startMs: 6500, durationMs: 9000, shotScale: 'MACRO', cinemaIntent: 'human_physics_realism',
    preferredModel: resolveCnCinemaRoute('human_physics_realism', true, false).primaryModel,
    cameraBracketPrompt: formatHailuoBracketPrompt({
      subjectAction: `Picture-in-picture KOL reaction bubble watching ${input.productName} resolve the workflow smoothly in three guided clicks.`,
      shotScale: 'CU', primaryCommands: ['Static shot'], lensFocalLength: '50mm',
      lightingMood, emotionCue: act3Emotion, forbidGarbledUiText: true,
    }),
    emotionCue: act3Emotion, lockedReferenceUrls: [input.kolIngredientUrl], spokenHookCopy: beat3Copy,
    uiOverlay: { kind: 'real_ui_micro_demo', cursorZoomFactor: 1.85, pipReactionEnabled: true, steps: input.rescueFeatureSteps },
  };

  const act4: MicroDramaActBlueprint = {
    actIndex: 4, title: 'Act 4: High-Trust Payoff & Native Coupon CTA', beatRole: 'trust_payoff',
    startMs: 15500, durationMs: 6000, shotScale: 'MCU', cinemaIntent: 'precision_camera_blocking',
    preferredModel: resolveCnCinemaRoute('precision_camera_blocking', true, false).primaryModel,
    cameraBracketPrompt: formatHailuoBracketPrompt({
      subjectAction: `Relieved authoritative KOL delivers the final ${input.productName} endorsement in crisp studio clarity with clean lower-third space for native coupon toast.`,
      shotScale: 'MCU', primaryCommands: ['Static shot'], lensFocalLength: '50mm',
      lightingMood, emotionCue: act4Emotion, forbidGarbledUiText: true,
    }),
    emotionCue: act4Emotion, lockedReferenceUrls: [input.kolIngredientUrl], spokenHookCopy: beat4Copy,
    uiOverlay: {
      kind: 'coupon_toast', couponCode,
      toastCopy: locale === 'vi' ? `Nhập mã ${couponCode} - Giảm ngay 30%` : `Use code ${couponCode} - Save 30%`,
    },
  };

  return {
    totalDurationMs: 21500, aspectRatio: '9:16', width: 1080, height: 1920, fps: 30,
    crewStages: {
      screenwriter: { premise: `${input.productName} rescues ${input.targetPainPoint} in 21.5s micro-drama arc`, locale, couponCode },
      assetContinuityLock: { kolIngredientUrl: input.kolIngredientUrl, referencePool, identityLockMode: hasMultiRef ? 'vidu_multi_ref' : 'single_kol_anchor' },
      cinematographer: { lightingMood, aspectRatio: '9:16', antiGarbledUiEnforced: true },
      rhythmEditor: { totalDurationMs: 21500, fps: 30, actBoundariesMs: [0, 3000, 6500, 15500, 21500] },
    },
    acts: [act1, act2, act3, act4],
  };
}
