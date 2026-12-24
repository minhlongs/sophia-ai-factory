/**
 * Scene Detector — Workers-native transcript pause/sentence scene boundary
 * detector with SSRF-hardened optional MoviePy Fly service integration.
 */

import { logger } from '@/seed/utils/logger-utility';
import {
  shouldAllowRequest,
  recordSuccess,
  recordFailure,
} from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

export interface SceneBoundary {
  /** Timestamp of scene transition in milliseconds */
  timestamp_ms: number;
}

export interface SceneDetectConfig {
  videoUrl: string;
  /** FFmpeg scdet threshold (0-100, lower = more sensitive) */
  threshold: number;
  /** FFmpeg filter graph string */
  filterGraph: string;
}

export interface TranscriptSceneSegment {
  start: number;
  end: number;
  text: string;
}

const SCENE_CIRCUIT_KEY = 'moviepy-scene-detect';
const SCENE_FETCH_TIMEOUT_MS = 15_000;
const MIN_SENTENCE_BOUNDARY_SPACING_MS = 2_500;
const SENTENCE_TERMINAL_RE = /[.!?…]["')]*$/;

/**
 * Build the FFmpeg scene detection filter configuration.
 * The Fly MoviePy service will execute this config against the video URL.
 */
export function buildSceneDetectConfig(
  videoUrl: string,
  threshold = 40,
): SceneDetectConfig {
  return {
    videoUrl,
    threshold,
    filterGraph: `select='gt(scene,${threshold / 100})',showinfo`,
  };
}

/**
 * Parse scene detection output from the MoviePy Fly service response.
 * The service returns newline-delimited timestamps in milliseconds.
 */
export function parseSceneDetectOutput(rawOutput: string): SceneBoundary[] {
  const boundaries: SceneBoundary[] = [{ timestamp_ms: 0 }]; // always include start

  for (const line of rawOutput.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const ms = parseInt(trimmed, 10);
    if (!isNaN(ms) && ms > 0) {
      boundaries.push({ timestamp_ms: ms });
    }
  }

  return boundaries.sort((a, b) => a.timestamp_ms - b.timestamp_ms);
}

/**
 * Workers-native pure scene/beat boundary detector using speech pause gaps
 * (>= minPauseGapMs) and terminal sentence punctuation spaced >= 2,500ms apart.
 */
export function detectScenesFromTranscript(
  segments: ReadonlyArray<TranscriptSceneSegment>,
  minPauseGapMs = 280,
): SceneBoundary[] {
  const boundaries: SceneBoundary[] = [{ timestamp_ms: 0 }];
  if (segments.length < 2) return boundaries;

  const sorted = [...segments].sort((a, b) => a.start - b.start);
  let lastBoundaryMs = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const pauseGapMs = curr.start - prev.end;
    const prevEndsSentence = SENTENCE_TERMINAL_RE.test(prev.text.trim());

    const isPauseCut = pauseGapMs >= minPauseGapMs;
    const isSentenceCut =
      prevEndsSentence && curr.start - lastBoundaryMs >= MIN_SENTENCE_BOUNDARY_SPACING_MS;

    if (!isPauseCut && !isSentenceCut) continue;

    const candidateMs = isPauseCut
      ? Math.round(prev.end + pauseGapMs / 2)
      : curr.start;

    if (candidateMs > lastBoundaryMs) {
      boundaries.push({ timestamp_ms: candidateMs });
      lastBoundaryMs = candidateMs;
    }
  }

  return boundaries.sort((a, b) => a.timestamp_ms - b.timestamp_ms);
}

function resolveTranscriptFallback(
  transcriptFallback?: ReadonlyArray<TranscriptSceneSegment>,
): SceneBoundary[] {
  if (transcriptFallback && transcriptFallback.length > 0) {
    return detectScenesFromTranscript(transcriptFallback);
  }
  return [];
}

/**
 * Detect scenes from a video URL via the optional SSRF-guarded MoviePy Fly
 * service, falling back cleanly to Workers-native transcript pause detection.
 */
export async function detectScenes(
  videoUrl: string,
  transcriptFallback?: ReadonlyArray<TranscriptSceneSegment>,
): Promise<SceneBoundary[]> {
  const flyServiceUrl = process.env.MOVIEPY_SERVICE_URL?.trim();

  if (!flyServiceUrl) {
    logger.warn('[scene-detector] MOVIEPY_SERVICE_URL not set — using transcript fallback');
    return resolveTranscriptFallback(transcriptFallback);
  }

  let endpointUrl: string;
  try {
    const parsedFlyUrl = assertSafePublicHttpsUrl(flyServiceUrl);
    assertSafePublicHttpsUrl(videoUrl);
    const basePath = parsedFlyUrl.pathname.replace(/\/+$/, '');
    endpointUrl = `${parsedFlyUrl.origin}${basePath}/scene-detect`;
    assertSafePublicHttpsUrl(endpointUrl);
  } catch (err) {
    logger.warn('[scene-detector] Blocked unsafe scene detection URL', {
      error: err instanceof Error ? err.message : String(err),
    });
    return resolveTranscriptFallback(transcriptFallback);
  }

  const config = buildSceneDetectConfig(videoUrl);

  if (!shouldAllowRequest(SCENE_CIRCUIT_KEY)) {
    logger.warn('[scene-detector] Circuit breaker open for moviepy-scene-detect');
    return resolveTranscriptFallback(transcriptFallback);
  }

  try {
    const response = await fetchRejectRedirects(endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoUrl: config.videoUrl, threshold: config.threshold }),
      signal: AbortSignal.timeout(SCENE_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      recordFailure(SCENE_CIRCUIT_KEY, classifyHttpStatus(response.status));
      logger.warn('[scene-detector] Fly service error', { status: response.status });
      return resolveTranscriptFallback(transcriptFallback);
    }

    recordSuccess(SCENE_CIRCUIT_KEY);
    const data = (await response.json()) as { timestamps?: string };
    const parsed = parseSceneDetectOutput(data.timestamps ?? '');
    if (parsed.length <= 1 && transcriptFallback && transcriptFallback.length > 0) {
      return detectScenesFromTranscript(transcriptFallback);
    }
    return parsed;
  } catch (err) {
    const kind = classifyError(err);
    recordFailure(SCENE_CIRCUIT_KEY, kind);
    const safeUrlForLog = (() => {
      try {
        const parsedUrl = new URL(videoUrl);
        return `${parsedUrl.origin}${parsedUrl.pathname}`;
      } catch {
        return '[invalid-url]';
      }
    })();
    logger.error('[scene-detector] Failed to detect scenes', { videoUrl: safeUrlForLog, err });
    return resolveTranscriptFallback(transcriptFallback);
  }
}
