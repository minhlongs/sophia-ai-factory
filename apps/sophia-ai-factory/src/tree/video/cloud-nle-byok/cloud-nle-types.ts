/**
 * Shared types, secret redaction, tenant breaker keys, and no-redirect fetch
 * for BYOK cloud scrolling-capture and multi-layer NLE clients.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/cloud-nle-byok/cloud-nle-types
 */

import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

export interface CloudNleError {
  readonly code: string;
  readonly message: string;
  readonly statusCode?: number;
}

export type ScrollCaptureProvider = 'screenshotone' | 'urlbox';

export interface ScrollCaptureViewportInput {
  readonly productUrl: string;
  readonly durationSec?: number;
  readonly viewportWidth?: number;
  readonly viewportHeight?: number;
  readonly darkMode?: boolean;
}

export interface ScreenshotOneScrollParams {
  readonly url: string;
  readonly format: 'mp4';
  readonly scenario: 'scroll';
  readonly viewport_width: number;
  readonly viewport_height: number;
  readonly device_scale_factor: 2;
  readonly duration: number;
  readonly scroll_delay: 350;
  readonly scroll_duration: 1400;
  readonly block_cookie_banners: true;
  readonly block_ads: true;
  readonly block_chats: true;
  readonly cache: true;
  readonly response_type: 'json';
  readonly dark_mode: boolean;
}

export interface UrlboxScrollParams {
  readonly url: string;
  readonly format: 'mp4';
  readonly width: number;
  readonly height: number;
  readonly retina: true;
  readonly video_scroll: true;
  readonly duration: number;
  readonly block_ads: true;
  readonly hide_cookie_banners: true;
  readonly dark_mode: boolean;
}

export interface CaptureLiveSaasScrollingMp4Params extends ScrollCaptureViewportInput {
  readonly provider: ScrollCaptureProvider;
  readonly apiKey: string;
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

export interface LiveSaasScrollCaptureResult {
  readonly videoUrl: string;
  readonly provider: ScrollCaptureProvider;
  readonly durationSec: number;
}

export type AhaUiInteractionAction =
  | 'click_selector'
  | 'hover_highlight'
  | 'smooth_scroll_to'
  | 'tab_switch'
  | 'pause_focus';

export type AhaScreencastPreset = 'mobile_split_top_1080p' | 'desktop_dashboard_1080p';

export interface AhaUiInteractionStep {
  readonly action: AhaUiInteractionAction;
  readonly selector?: string;
  readonly label: string;
  readonly waitBeforeMs?: number;
  readonly holdMs?: number;
  readonly scrollY?: number;
  readonly spotlightX?: number;
  readonly spotlightY?: number;
  readonly zoomScale?: number;
}

export interface HyperFramesCursorCalloutKeyframe {
  readonly stepIndex: number;
  readonly action: AhaUiInteractionAction;
  readonly label: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly startFrame60fps: number;
  readonly endFrame60fps: number;
  readonly spotlightX: number;
  readonly spotlightY: number;
  readonly zoomScale: number;
  readonly springEasing: 'spring(1, 180, 22)';
  readonly selector?: string;
}

export interface InteractiveAhaScreencastInput {
  readonly productUrl: string;
  readonly preset?: AhaScreencastPreset;
  readonly steps: readonly AhaUiInteractionStep[];
  readonly darkMode?: boolean;
  readonly trimInitialColdBootMs?: number;
  readonly hideSelectors?: readonly string[];
}

export type AhaScreencastResolution =
  | { readonly width: 1080; readonly height: 1920 }
  | { readonly width: 1920; readonly height: 1080 };

export interface CompiledInteractiveAhaScreencastPlan {
  readonly safeUrl: string;
  readonly preset: AhaScreencastPreset;
  readonly resolution: AhaScreencastResolution;
  readonly fps: 30;
  readonly deviceScaleFactor: 2;
  readonly trimInitialColdBootMs: number;
  readonly totalRawDurationMs: number;
  readonly effectiveDurationSec: number;
  readonly darkMode: boolean;
  readonly hideSelectors: readonly string[];
  readonly steps: readonly AhaUiInteractionStep[];
  readonly hyperFramesKeyframes: readonly HyperFramesCursorCalloutKeyframe[];
  readonly screenshotOnePayload: Record<string, unknown>;
  readonly urlboxPayload: Record<string, unknown>;
}

export interface CaptureInteractiveSaasAhaMp4Params extends InteractiveAhaScreencastInput {
  readonly provider: ScrollCaptureProvider;
  readonly apiKey: string;
  readonly userId?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

export interface InteractiveSaasAhaCaptureResult {
  readonly videoUrl: string;
  readonly provider: ScrollCaptureProvider;
  readonly durationSec: number;
  readonly trimInitialColdBootMs: number;
  readonly resolution: AhaScreencastResolution;
  readonly fps: 30;
  readonly hyperFramesKeyframes: readonly HyperFramesCursorCalloutKeyframe[];
}

export interface ShotstackCaptionCue {
  readonly text: string;
  readonly startSec: number;
  readonly lengthSec: number;
}

export interface ShotstackCommercialAdInput {
  readonly durationSec: number;
  readonly hookArollUrl: string;
  readonly hookDurationSec: number;
  readonly midDemoVideoUrl: string;
  readonly midPipKolVideoUrl?: string;
  readonly ctaArollUrl: string;
  readonly ctaDurationSec: number;
  readonly voiceoverUrl?: string;
  readonly bgmUrl?: string;
  readonly bgmVolume?: number;
  readonly productName: string;
  readonly vanityCoupon?: string | null;
  readonly captionCues?: readonly ShotstackCaptionCue[];
  readonly locale: 'en' | 'vi';
}

export interface ShotstackAsset {
  readonly type: 'video' | 'html' | 'audio';
  readonly src?: string;
  readonly html?: string;
  readonly css?: string;
  readonly width?: number;
  readonly height?: number;
  readonly volume?: number;
}

export interface ShotstackClip {
  readonly asset: ShotstackAsset;
  readonly start: number;
  readonly length: number;
  readonly fit?: 'cover' | 'contain' | 'crop' | 'none';
  readonly scale?: number;
  readonly position?: 'center' | 'top' | 'bottom';
  readonly offset?: { readonly x: number; readonly y: number };
  readonly effect?: 'zoomIn' | 'zoomOut' | 'slideLeft' | 'slideRight';
  readonly transition?: { readonly in?: string; readonly out?: string };
}

export interface ShotstackTrack {
  readonly clips: readonly ShotstackClip[];
}

export interface ShotstackEditPayload {
  readonly timeline: {
    readonly background: string;
    readonly soundtrack?: {
      readonly src: string;
      readonly effect: 'fadeInFadeOut';
      readonly volume: number;
    };
    readonly tracks: readonly ShotstackTrack[];
  };
  readonly output: {
    readonly format: 'mp4';
    readonly size: { readonly width: 1080; readonly height: 1920 };
    readonly fps: 30;
  };
}

/** Deterministic 32-bit FNV-1a hex fingerprint for keying per-tenant breakers. */
export function computeKeyFingerprint(apiKey: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < apiKey.length; i += 1) {
    hash ^= apiKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Builds a tenant-scoped circuit breaker reference (`${prefix}:${userId || keyHash}`). */
export function resolveTenantBreakerRef(
  prefix: string,
  userId: string | undefined,
  apiKey: string,
): string {
  const normalizedUser = userId?.trim();
  return `${prefix}:${normalizedUser || computeKeyFingerprint(apiKey)}`;
}

/** Scrubs raw and URL-encoded occurrences of a secret from error messages. */
export function redactSecret(text: string, secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return text;
  const encoded = encodeURIComponent(trimmed);
  let sanitized = text.split(trimmed).join('[REDACTED]');
  if (encoded !== trimmed) {
    sanitized = sanitized.split(encoded).join('[REDACTED]');
  }
  return sanitized;
}

/** Clamps a numeric value to `[min, max]`, falling back to `min` for non-finite inputs. */
export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Executes an HTTP request while rejecting all HTTP 3xx redirects. */
export async function executeNoRedirectFetch(
  url: string,
  init: RequestInit,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  if (!fetchImpl) return fetchRejectRedirects(url, init);
  const res = await fetchImpl(url, { ...init, redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`HTTP redirect rejected: ${res.status}`);
  }
  return res;
}
