/**
 * Public barrel for Sophia Clean-Room Opus Smoothness Domain Engine (`Tree-14A`).
 *
 * @module tree/video/opus-smoothness
 */

export {
  evaluateOpusConversionScore99,
  type OpusAutoFixAction,
  type OpusConversionScoreAxes,
  type OpusConversionScoreInput,
  type OpusConversionScoreResult,
  type OpusScoreLocale,
  type OpusScoreTier,
} from './virality-conversion-score99';

export {
  trimDeadAirAndFillerWords,
  type DeadAirTrimResult,
  type DeadAirTrimmerOptions,
  type KeepWindow,
  type TimedSpeechToken,
} from './deadair-filler-trimmer';

export {
  compileOpusAnimatedCaptionPhrases,
  OPUS_CAPTION_PRESETS,
  type CaptionSalienceKind,
  type CompileCaptionOptions,
  type CompiledCaptionPhrase,
  type CompiledCaptionToken,
  type CompiledCaptionTrack,
  type OpusCaptionPresetId,
  type OpusCaptionPresetSpec,
} from './animated-caption-style-compiler';
