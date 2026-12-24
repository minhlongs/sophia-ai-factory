/**
 * Barrel exports for BYOK Live SaaS Scrolling Capture & Shotstack Cloud Multi-Layer NLE.
 *
 * Layer: tree (imports seed + relative modules only)
 * @module tree/video/cloud-nle-byok
 */

export {
  computeKeyFingerprint,
  resolveTenantBreakerRef,
  redactSecret,
  type CloudNleError,
  type ScrollCaptureProvider,
  type ScrollCaptureViewportInput,
  type ScreenshotOneScrollParams,
  type UrlboxScrollParams,
  type CaptureLiveSaasScrollingMp4Params,
  type LiveSaasScrollCaptureResult,
  type ShotstackCaptionCue,
  type ShotstackCommercialAdInput,
  type ShotstackAsset,
  type ShotstackClip,
  type ShotstackTrack,
  type ShotstackEditPayload,
} from './cloud-nle-types';

export {
  SCREENSHOTONE_ANIMATE_ENDPOINT,
  URLBOX_RENDER_ENDPOINT,
  buildScreenshotOneScrollingVideoParams,
  buildUrlboxScrollingVideoParams,
  captureLiveSaasScrollingMp4,
} from './live-saas-scroll-capture-client';

export {
  escapeHtmlEntities,
  sanitizeCommercialCopy,
  compileShotstackCommercialAdPayload,
} from './shotstack-timeline-compiler';

export {
  SHOTSTACK_PROD_RENDER_ENDPOINT,
  SHOTSTACK_STAGE_RENDER_ENDPOINT,
  submitShotstackRenderJob,
  pollShotstackRenderOnce,
  type SubmitShotstackRenderParams,
  type ShotstackSubmitResult,
  type PollShotstackRenderParams,
  type ShotstackNormalizedStatus,
  type ShotstackPollResult,
} from './shotstack-multilayer-client';

export {
  MAX_AHA_STEPS,
  MAX_HIDE_SELECTORS,
  MAX_TOTAL_RAW_DURATION_MS,
  MIN_COLD_BOOT_TRIM_MS,
  compileInteractiveAhaScreencastPlan,
  validateSafeDeclarativeSelector,
} from './interactive-aha-screencast-planner';
