/**
 * 1-Click Auto-Run Browser WebCodecs 4-Layer Commercial Master Finisher.
 *
 * Public barrel export for Wave 2 mounting into `inline-handover-render-panel.tsx`.
 *
 * @module components/video-studio/auto-commercial-finisher
 */

export {
  buildExactTimedCaptionWords,
  buildSafeTimedCaptionWords,
  compileCommercialMasterFlowIR,
  sanitizeCommercialCopy,
  type AutoCommercialFinisherInput,
  type AutoCommercialLayout,
  type CommercialWordTiming,
} from './auto-commercial-finisher-compiler';

export {
  detectWebCodecsSupport,
  exportFlowProjectToWebCodecsMp4,
  type CommercialMasterExportOptions,
  type CommercialMasterExportResult,
} from './auto-commercial-webcodecs-runner';

export {
  useAutoCommercialWebCodecs,
  type AutoCommercialFinisherStatus,
  type CommercialMasterExporterFn,
  type UseAutoCommercialWebCodecsOptions,
  type UseAutoCommercialWebCodecsResult,
} from './use-auto-commercial-webcodecs';

export {
  getAutoCommercialFinisherCopy,
  type AutoCommercialFinisherCopy,
} from './auto-commercial-finisher-copy';

export {
  AutoCommercialFinisherCard,
  type AutoCommercialFinisherCardProps,
} from './auto-commercial-finisher-card';
