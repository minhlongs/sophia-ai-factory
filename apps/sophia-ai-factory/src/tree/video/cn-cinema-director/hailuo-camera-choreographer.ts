/**
 * Chinese Director [Bracket] Camera Choreographer & Audio Emotion Conditioning
 *
 * Clean-room MiniMax Hailuo-02 `[Push in, Pan right]` bracket grammar (1..3
 * simultaneous commands + optional `then [Cmd3]`), shot-scale (`景别`) framing,
 * and HunyuanVideo-Avatar-inspired decoupled audio emotion performance cues.
 *
 * Layer: tree (pure TypeScript, zero external imports)
 * @module tree/video/cn-cinema-director/hailuo-camera-choreographer
 */

export type CinemaShotScale = 'ECU' | 'CU' | 'MCU' | 'MS' | 'OTS' | 'WIDE';

export type HailuoCameraCommand =
  | 'Push in'
  | 'Pull out'
  | 'Pan left'
  | 'Pan right'
  | 'Tilt up'
  | 'Tilt down'
  | 'Truck left'
  | 'Truck right'
  | 'Pedestal up'
  | 'Pedestal down'
  | 'Tracking shot'
  | 'Static shot'
  | 'Zoom in'
  | 'Zoom out';

export type CinemaLensFocalLength = '35mm' | '50mm' | '85mm';

export type NarrativeBeatRole =
  | 'conflict_hook'
  | 'tension_escalation'
  | 'aha_rescue'
  | 'trust_payoff'
  | 'urgency_cta';

export interface AudioEmotionPerformanceCue {
  beatRole: NarrativeBeatRole;
  intensity: number;
  facialExpression: string;
  eyeGaze: string;
  postureMotion: string;
  pacingCue: string;
  promptFragment: string;
}

export interface HailuoBracketPromptParams {
  subjectAction: string;
  shotScale: CinemaShotScale;
  primaryCommands: readonly HailuoCameraCommand[];
  transitionCommands?: readonly HailuoCameraCommand[];
  lensFocalLength?: CinemaLensFocalLength;
  lightingMood?: string;
  emotionCue?: AudioEmotionPerformanceCue;
  forbidGarbledUiText?: boolean;
}

const MAX_COMMANDS_PER_BRACKET = 3;

const ALLOWED_HAILUO_COMMANDS: ReadonlySet<HailuoCameraCommand> = new Set([
  'Push in', 'Pull out', 'Pan left', 'Pan right', 'Tilt up', 'Tilt down',
  'Truck left', 'Truck right', 'Pedestal up', 'Pedestal down',
  'Tracking shot', 'Static shot', 'Zoom in', 'Zoom out',
]);

const SHOT_SCALE_LABELS: ReadonlyMap<CinemaShotScale, string> = new Map([
  ['ECU', 'Extreme close-up (ECU) on eyes and micro-expressions'],
  ['CU', 'Close-up (CU) head-and-shoulders framing'],
  ['MCU', 'Medium close-up (MCU) chest-up vertical cinema framing'],
  ['MS', 'Medium shot (MS) waist-up subject and workspace framing'],
  ['OTS', 'Over-the-shoulder (OTS) foreground shoulder depth framing'],
  ['WIDE', 'Wide establishing shot (WIDE) full environment depth'],
]);

const ANTI_GARBLED_UI_DIRECTIVE =
  'Negative constraints: zero garbled UI text, no unreadable screen letters, no distorted watermarks, no floating glyphs.';

function sanitizeBracketCommands(
  commands: readonly HailuoCameraCommand[],
  fallbackToStatic: boolean,
): HailuoCameraCommand[] {
  const unique: HailuoCameraCommand[] = [];
  for (const cmd of commands) {
    if (!ALLOWED_HAILUO_COMMANDS.has(cmd) || unique.includes(cmd)) continue;
    unique.push(cmd);
    if (unique.length >= MAX_COMMANDS_PER_BRACKET) break;
  }
  return unique.length === 0 && fallbackToStatic ? ['Static shot'] : unique;
}

/** Format a MiniMax Hailuo-02 camera-blocked prompt (1..3 commands per bracket, optional `then [...]`). */
export function formatHailuoBracketPrompt(params: HailuoBracketPromptParams): string {
  const primary = sanitizeBracketCommands(params.primaryCommands, true);
  const transition = params.transitionCommands
    ? sanitizeBracketCommands(params.transitionCommands, false)
    : [];
  const bracketClause =
    transition.length > 0
      ? `[${primary.join(', ')}] then [${transition.join(', ')}]`
      : `[${primary.join(', ')}]`;
  const shotLabel = SHOT_SCALE_LABELS.get(params.shotScale) ?? SHOT_SCALE_LABELS.get('MCU')!;
  const focalLength = params.lensFocalLength ?? '50mm';
  const lighting = params.lightingMood?.trim() || 'cinematic key light with soft rim separation';

  const segments: string[] = [
    bracketClause,
    `${shotLabel}, ${focalLength} cinema anamorphic lens, ${lighting}.`,
    params.subjectAction.trim(),
  ];
  if (params.emotionCue) segments.push(params.emotionCue.promptFragment);
  if (params.forbidGarbledUiText !== false) segments.push(ANTI_GARBLED_UI_DIRECTIVE);
  return segments.filter(Boolean).join(' ');
}

interface EmotionBandSpec {
  facialExpression: string;
  eyeGaze: string;
  postureMotion: string;
  pacingCue: string;
}

const EMOTION_SPECS: ReadonlyMap<NarrativeBeatRole, { low: EmotionBandSpec; high: EmotionBandSpec }> =
  new Map([
    ['conflict_hook', {
      low: { facialExpression: 'furrowed brow with restrained frustration', eyeGaze: 'sharp direct lens lock', postureMotion: 'slight forward shoulder shift', pacingCue: 'measured tense inhale' },
      high: { facialExpression: 'tense furrowed brow, widened eyes, urgent disbelief', eyeGaze: 'piercing direct-to-camera lock', postureMotion: 'urgent lean-in with decisive hand punctuation', pacingCue: 'rapid high-stakes micro-drama beat' },
    }],
    ['tension_escalation', {
      low: { facialExpression: 'skeptical squint and tight jaw', eyeGaze: 'glancing between desk workspace and lens', postureMotion: 'restless subtle head tilt', pacingCue: 'building suspense tempo' },
      high: { facialExpression: 'visibly stressed brow, compressed lips, deadline pressure', eyeGaze: 'rapid focal shift across blurred out-of-focus monitor glow', postureMotion: 'abrupt posture stiffen and exasperated exhale', pacingCue: 'accelerating conflict crescendo' },
    }],
    ['aha_rescue', {
      low: { facialExpression: 'subtle eyebrow lift and quiet relief', eyeGaze: 'focused attentive gaze on product workflow', postureMotion: 'relaxed shoulder drop and slight nod', pacingCue: 'clear instructional cadence' },
      high: { facialExpression: 'relieved micro-smile, bright eyes, unmistakable clarity', eyeGaze: 'engaged alternating focus between screen result and viewer', postureMotion: 'confident nod with open palm confirmation', pacingCue: 'crisp breakthrough rhythm' },
    }],
    ['trust_payoff', {
      low: { facialExpression: 'calm composed half-smile', eyeGaze: 'steady trustworthy eye contact', postureMotion: 'grounded upright studio posture', pacingCue: 'assured conversational finish' },
      high: { facialExpression: 'warm authoritative smile, relaxed cheeks, earned confidence', eyeGaze: 'unwavering direct-to-lens authority', postureMotion: 'poised open-shoulder stance with subtle affirmative nod', pacingCue: 'high-trust creator endorsement cadence' },
    }],
    ['urgency_cta', {
      low: { facialExpression: 'friendly encouraging smile', eyeGaze: 'direct welcoming lens contact', postureMotion: 'gentle directional gesture toward lower-third offer', pacingCue: 'clean actionable close' },
      high: { facialExpression: 'energetic confident grin with raised brow emphasis', eyeGaze: 'locked high-conviction lens contact', postureMotion: 'decisive lean-in with crisp finger-point cue', pacingCue: 'punchy final conversion beat' },
    }],
  ]);

/** Derive decoupled facial & posture performance cues from narrative beat role and vocal intensity (`0..1`). */
export function deriveAudioEmotionPerformanceCue(
  beatRole: NarrativeBeatRole,
  voiceIntensity0to1: number,
): AudioEmotionPerformanceCue {
  const safeIntensity = Number.isFinite(voiceIntensity0to1)
    ? Math.min(1, Math.max(0, voiceIntensity0to1))
    : 0.5;
  const entry = EMOTION_SPECS.get(beatRole) ?? EMOTION_SPECS.get('trust_payoff')!;
  const spec = safeIntensity >= 0.6 ? entry.high : entry.low;
  const promptFragment = `Performance cue (${beatRole}, intensity ${safeIntensity.toFixed(2)}): ${spec.facialExpression}; ${spec.eyeGaze}; ${spec.postureMotion}; ${spec.pacingCue}.`;
  return { beatRole, intensity: safeIntensity, ...spec, promptFragment };
}
