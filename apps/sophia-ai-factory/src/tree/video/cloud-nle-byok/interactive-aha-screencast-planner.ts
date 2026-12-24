/**
 * Declarative, XSS/SSRF-safe Cloud BYOK Interactive Aha-Moment Screencast Planner.
 *
 * Compiles validated UI interaction steps into 1080p/30fps retina provider payloads
 * (ScreenshotOne & Urlbox) with 1000ms cold-boot trimming, popup/chat suppression,
 * and synchronized HyperFrames 60fps cursor-zoom callout keyframes.
 *
 * Layer: tree (imports seed + sibling module only)
 * @module tree/video/cloud-nle-byok/interactive-aha-screencast-planner
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { success, failure, type Result } from '@/seed/types/result';
import {
  clampNumber,
  type AhaScreencastPreset,
  type AhaScreencastResolution,
  type AhaUiInteractionAction,
  type AhaUiInteractionStep,
  type CloudNleError,
  type CompiledInteractiveAhaScreencastPlan,
  type HyperFramesCursorCalloutKeyframe,
  type InteractiveAhaScreencastInput,
} from './cloud-nle-types';

export const MIN_COLD_BOOT_TRIM_MS = 1000;
export const MAX_AHA_STEPS = 12;
export const MAX_HIDE_SELECTORS = 20;
export const MAX_TOTAL_RAW_DURATION_MS = 25_000;

const RESTRICTED_PATH_SEGMENTS: ReadonlySet<string> = new Set([
  'login',
  'signin',
  'sign-in',
  'auth',
  'oauth',
  'checkout',
  'billing',
  'admin',
  'captcha',
]);

const SAFE_SELECTOR_REGEX = /^[a-zA-Z0-9_\-#.\s:>+\[\]=*^$|~-]+$/;
const FORBIDDEN_SELECTOR_TOKENS = [
  'script',
  'javascript:',
  'vbscript:',
  'data:',
  'eval',
  'cookie',
  'localstorage',
  'sessionstorage',
  'document.',
  'window.',
  'password',
] as const;

const SELECTOR_REQUIRED_ACTIONS: ReadonlySet<AhaUiInteractionAction> = new Set([
  'click_selector',
  'hover_highlight',
  'tab_switch',
]);

/** Validates a declarative CSS selector fail-closed against XSS, DOM theft, and password targeting. */
export function validateSafeDeclarativeSelector(selector: string): Result<string, CloudNleError> {
  const trimmed = selector.trim();
  if (!trimmed || trimmed.length > 160) {
    return failure({
      code: 'UNSAFE_SELECTOR',
      message: 'Declarative CSS selector must be between 1 and 160 characters',
    });
  }

  if (/[;"'`<(){}\\]/.test(trimmed) || !SAFE_SELECTOR_REGEX.test(trimmed)) {
    return failure({
      code: 'UNSAFE_SELECTOR',
      message: 'Declarative CSS selector contains disallowed punctuation or script characters',
    });
  }

  const lower = trimmed.toLowerCase();
  for (const token of FORBIDDEN_SELECTOR_TOKENS) {
    if (lower.includes(token)) {
      return failure({
        code: 'UNSAFE_SELECTOR',
        message: `Declarative CSS selector rejected due to forbidden token "${token}"`,
      });
    }
  }

  return success(trimmed);
}

function validatePublicDemoPath(parsed: URL): Result<string, CloudNleError> {
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return failure({
      code: 'RESTRICTED_AUTH_OR_PAYWALL_PATH',
      message: 'Target URL contains malformed percent-encoding in path',
    });
  }
  const segments = decodedPath
    .toLowerCase()
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const segment of segments) {
    if (RESTRICTED_PATH_SEGMENTS.has(segment)) {
      return failure({
        code: 'RESTRICTED_AUTH_OR_PAYWALL_PATH',
        message: `Path segment "${segment}" is blocked: screencast captures public demo/pricing pages only`,
      });
    }
  }
  return success(parsed.toString());
}

function resolvePresetGeometry(preset: AhaScreencastPreset): {
  readonly resolution: AhaScreencastResolution;
  readonly cssViewportWidth: number;
  readonly cssViewportHeight: number;
} {
  if (preset === 'desktop_dashboard_1080p') {
    return {
      resolution: { width: 1920, height: 1080 },
      cssViewportWidth: 960,
      cssViewportHeight: 540,
    };
  }
  return {
    resolution: { width: 1080, height: 1920 },
    cssViewportWidth: 540,
    cssViewportHeight: 960,
  };
}

function validateHideSelectors(
  hideSelectors: readonly string[] | undefined,
): Result<readonly string[], CloudNleError> {
  if ((hideSelectors?.length ?? 0) > MAX_HIDE_SELECTORS) {
    return failure({
      code: 'UNSAFE_SELECTOR',
      message: `At most ${MAX_HIDE_SELECTORS} custom hideSelectors are allowed`,
    });
  }
  const validated: string[] = [];
  for (const rawHide of hideSelectors ?? []) {
    const check = validateSafeDeclarativeSelector(rawHide);
    if (!check.ok) return check;
    validated.push(check.value);
  }
  return success(validated);
}

function normalizeAhaStep(
  step: AhaUiInteractionStep,
  index: number,
  cursorMs: number,
): Result<
  { readonly step: AhaUiInteractionStep; readonly keyframe: HyperFramesCursorCalloutKeyframe; readonly nextCursorMs: number },
  CloudNleError
> {
  const label = step.label.trim().slice(0, 80);
  if (!label) {
    return failure({ code: 'INVALID_AHA_STEPS', message: `Step ${index} requires a non-empty label` });
  }

  let safeSelector: string | undefined;
  if (SELECTOR_REQUIRED_ACTIONS.has(step.action) || step.selector !== undefined) {
    const check = validateSafeDeclarativeSelector(step.selector ?? '');
    if (!check.ok) return check;
    safeSelector = check.value;
  }

  const waitBeforeMs = Math.round(clampNumber(step.waitBeforeMs ?? 350, 0, 3000));
  const holdMs = Math.round(clampNumber(step.holdMs ?? 1400, 300, 5000));
  const startMs = cursorMs + waitBeforeMs;
  const endMs = startMs + holdMs;
  const spotlightX = clampNumber(step.spotlightX ?? 0.5, 0.05, 0.95);
  const spotlightY = clampNumber(step.spotlightY ?? 0.5, 0.05, 0.95);
  const defaultZoom = step.action === 'click_selector' || step.action === 'tab_switch' ? 1.35 : 1.15;
  const zoomScale = clampNumber(step.zoomScale ?? defaultZoom, 1.0, 1.8);

  return success({
    step: {
      action: step.action,
      selector: safeSelector,
      label,
      waitBeforeMs,
      holdMs,
      scrollY: step.scrollY !== undefined ? Math.round(clampNumber(step.scrollY, 0, 6000)) : undefined,
      spotlightX,
      spotlightY,
      zoomScale,
    },
    keyframe: {
      stepIndex: index,
      action: step.action,
      label,
      startMs,
      endMs,
      startFrame60fps: Math.round((startMs / 1000) * 60),
      endFrame60fps: Math.round((endMs / 1000) * 60),
      spotlightX,
      spotlightY,
      zoomScale,
      springEasing: 'spring(1, 180, 22)',
      selector: safeSelector,
    },
    nextCursorMs: endMs,
  });
}

function buildProviderPayloads(args: {
  readonly safeUrl: string;
  readonly cssViewportWidth: number;
  readonly cssViewportHeight: number;
  readonly effectiveDurationSec: number;
  readonly trimInitialColdBootMs: number;
  readonly darkMode: boolean;
  readonly hideSelectors: readonly string[];
  readonly steps: readonly AhaUiInteractionStep[];
}): {
  readonly screenshotOnePayload: Record<string, unknown>;
  readonly urlboxPayload: Record<string, unknown>;
} {
  const firstClickSelector = args.steps.find(
    (s) => (s.action === 'click_selector' || s.action === 'tab_switch') && s.selector,
  )?.selector;
  const firstScrollSelector = args.steps.find(
    (s) => s.action === 'smooth_scroll_to' && s.selector,
  )?.selector;
  const hasScrollStep = args.steps.some((s) => s.action === 'smooth_scroll_to');

  const screenshotOnePayload: Record<string, unknown> = {
    url: args.safeUrl,
    format: 'mp4',
    scenario: hasScrollStep ? 'scroll' : 'default',
    viewport_width: args.cssViewportWidth,
    viewport_height: args.cssViewportHeight,
    device_scale_factor: 2,
    duration: args.effectiveDurationSec,
    delay: Math.ceil(args.trimInitialColdBootMs / 1000),
    block_cookie_banners: true,
    block_ads: true,
    block_chats: true,
    cache: true,
    response_type: 'json',
    dark_mode: args.darkMode,
    ...(args.hideSelectors.length > 0 ? { hide_selectors: args.hideSelectors } : {}),
    ...(firstClickSelector ? { click: firstClickSelector } : {}),
    ...(firstScrollSelector ? { scroll_into_view: firstScrollSelector } : {}),
  };

  const urlboxPayload: Record<string, unknown> = {
    url: args.safeUrl,
    format: 'mp4',
    width: args.cssViewportWidth,
    height: args.cssViewportHeight,
    retina: true,
    video_scroll: hasScrollStep,
    duration: args.effectiveDurationSec,
    delay: args.trimInitialColdBootMs,
    block_ads: true,
    hide_cookie_banners: true,
    dark_mode: args.darkMode,
    ...(args.hideSelectors.length > 0 ? { hide_selector: args.hideSelectors.join(', ') } : {}),
    ...(firstClickSelector ? { click: firstClickSelector } : {}),
  };

  return { screenshotOnePayload, urlboxPayload };
}

/** Compiles declarative Aha-Moment UI steps into provider-safe payloads and HyperFrames 60fps keyframes. */
export function compileInteractiveAhaScreencastPlan(
  input: InteractiveAhaScreencastInput,
): Result<CompiledInteractiveAhaScreencastPlan, CloudNleError> {
  let parsedSafeUrl: URL;
  try {
    parsedSafeUrl = assertSafePublicHttpsUrl(input.productUrl);
  } catch (err) {
    return failure({
      code: 'SSRF_BLOCKED',
      message: err instanceof Error ? err.message : String(err),
    });
  }
  const pathCheck = validatePublicDemoPath(parsedSafeUrl);
  if (!pathCheck.ok) return pathCheck;
  const safeUrl = pathCheck.value;

  if (!Array.isArray(input.steps) || input.steps.length === 0 || input.steps.length > MAX_AHA_STEPS) {
    return failure({
      code: 'INVALID_AHA_STEPS',
      message: `Interactive Aha screencast requires between 1 and ${MAX_AHA_STEPS} steps`,
    });
  }

  const hideCheck = validateHideSelectors(input.hideSelectors);
  if (!hideCheck.ok) return hideCheck;

  const normalizedSteps: AhaUiInteractionStep[] = [];
  const hyperFramesKeyframes: HyperFramesCursorCalloutKeyframe[] = [];
  let cursorMs = 0;

  for (let i = 0; i < input.steps.length; i += 1) {
    const stepResult = normalizeAhaStep(input.steps[i]!, i, cursorMs);
    if (!stepResult.ok) return stepResult;
    normalizedSteps.push(stepResult.value.step);
    hyperFramesKeyframes.push(stepResult.value.keyframe);
    cursorMs = stepResult.value.nextCursorMs;
  }

  const preset: AhaScreencastPreset = input.preset ?? 'mobile_split_top_1080p';
  const { resolution, cssViewportWidth, cssViewportHeight } = resolvePresetGeometry(preset);
  const trimInitialColdBootMs = Math.max(
    MIN_COLD_BOOT_TRIM_MS,
    Math.round(clampNumber(input.trimInitialColdBootMs ?? MIN_COLD_BOOT_TRIM_MS, MIN_COLD_BOOT_TRIM_MS, 3000)),
  );
  const totalRawDurationMs = trimInitialColdBootMs + cursorMs;
  if (totalRawDurationMs > MAX_TOTAL_RAW_DURATION_MS) {
    return failure({
      code: 'INVALID_AHA_STEPS',
      message: `Total screencast duration (${totalRawDurationMs}ms) exceeds ${MAX_TOTAL_RAW_DURATION_MS}ms cap`,
    });
  }
  const effectiveDurationSec = clampNumber(Math.ceil(totalRawDurationMs / 1000), 3, 25);
  const darkMode = input.darkMode ?? false;

  const { screenshotOnePayload, urlboxPayload } = buildProviderPayloads({
    safeUrl,
    cssViewportWidth,
    cssViewportHeight,
    effectiveDurationSec,
    trimInitialColdBootMs,
    darkMode,
    hideSelectors: hideCheck.value,
    steps: normalizedSteps,
  });

  return success({
    safeUrl,
    preset,
    resolution,
    fps: 30,
    deviceScaleFactor: 2,
    trimInitialColdBootMs,
    totalRawDurationMs,
    effectiveDurationSec,
    darkMode,
    hideSelectors: hideCheck.value,
    steps: normalizedSteps,
    hyperFramesKeyframes,
    screenshotOnePayload,
    urlboxPayload,
  });
}
