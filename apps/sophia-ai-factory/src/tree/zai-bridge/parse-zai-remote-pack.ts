/**
 * Parses both real `zai-edge-worker` JSON-RPC 2.0 `structuredContent` packs
 * and legacy direct `ZAiCompiledPack` responses into canonical `ZAiCompiledPack`.
 *
 * Layer: tree/zai-bridge
 * @module tree/zai-bridge/parse-zai-remote-pack
 */

import type {
  ZAiCompiledPack,
  ZAiEvScoreBand,
  ZAiStoryboardSegment,
} from './zai-intelligence-types';

const VALID_EV_BANDS: ReadonlySet<string> = new Set<ZAiEvScoreBand>([
  'UNSCORED_LOCAL_OSS', 'LOW', 'MEDIUM', 'HIGH', 'ELITE',
]);

const EDGE_SCORE_BAND_MAP: Readonly<Record<string, ZAiEvScoreBand>> = {
  PRIORITY: 'ELITE',
  TEST: 'HIGH',
  RESEARCH: 'MEDIUM',
  REJECT: 'LOW',
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidSegment(item: unknown): item is ZAiStoryboardSegment {
  if (!item || typeof item !== 'object') return false;
  const s = item as Record<string, unknown>;
  return (
    isNonEmptyString(s.id) &&
    typeof s.startSec === 'number' && Number.isFinite(s.startSec) && s.startSec >= 0 &&
    typeof s.endSec === 'number' && Number.isFinite(s.endSec) && s.endSec > s.startSec &&
    isNonEmptyString(s.visualRole) &&
    isNonEmptyString(s.narration) && isNonEmptyString(s.onScreenText)
  );
}

function parseStructuredEdgePack(
  sc: Record<string, unknown>,
  fallbackDurationSec: number,
): ZAiCompiledPack | null {
  const rawBeats = sc.compiledStoryboard;
  const rawHooks = sc.hookVariants;
  const mappedBand = typeof sc.evScoreBand === 'string' ? EDGE_SCORE_BAND_MAP[sc.evScoreBand] : undefined;
  if (
    !mappedBand ||
    !Array.isArray(rawHooks) || rawHooks.length === 0 || rawHooks.length > 7 ||
    !Array.isArray(rawBeats) || rawBeats.length === 0 || rawBeats.length > 20
  ) {
    return null;
  }

  const hooks: string[] = [];
  for (const h of rawHooks) {
    if (!h || typeof h !== 'object' || !isNonEmptyString((h as Record<string, unknown>).openingLine)) {
      return null;
    }
    hooks.push((h as Record<string, unknown>).openingLine as string);
  }

  const segments: ZAiStoryboardSegment[] = [];
  for (const b of rawBeats) {
    if (!b || typeof b !== 'object') return null;
    const beat = b as Record<string, unknown>;
    if (
      typeof beat.beatIndex !== 'number' || !Number.isFinite(beat.beatIndex) ||
      !isNonEmptyString(beat.phase) ||
      typeof beat.startSec !== 'number' || !Number.isFinite(beat.startSec) || beat.startSec < 0 ||
      typeof beat.endSec !== 'number' || !Number.isFinite(beat.endSec) || beat.endSec <= beat.startSec ||
      !isNonEmptyString(beat.narration) || !isNonEmptyString(beat.visualCue)
    ) {
      return null;
    }
    segments.push({
      id: `beat_${beat.beatIndex}_${beat.phase}`,
      startSec: beat.startSec,
      endSec: beat.endSec,
      visualRole: beat.phase,
      narration: beat.narration,
      onScreenText: beat.visualCue,
    });
  }

  const totalDurationSec = Math.max(...segments.map((s) => s.endSec)) || fallbackDurationSec;
  const traceDigest = typeof sc.traceDigest === 'string' && sc.traceDigest.length > 0 ? sc.traceDigest : undefined;
  return {
    providerMode: 'remote_zai_blackbox_mcp',
    aspectRatio: '9:16',
    resolution: '1080x1920',
    layout: 'split_screen_60_40',
    totalDurationSec,
    hookCount: hooks.length,
    hooks,
    segments,
    evScoreBand: mappedBand,
    ...(traceDigest ? { traceDigest } : {}),
    fallbackUsed: false,
  };
}

export function parseRemotePack(payload: unknown, requestedDurationSec: number): ZAiCompiledPack | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const result = root.result && typeof root.result === 'object' ? (root.result as Record<string, unknown>) : root;
  if (result.isError === true) return null;

  if (result.structuredContent && typeof result.structuredContent === 'object') {
    return parseStructuredEdgePack(result.structuredContent as Record<string, unknown>, requestedDurationSec);
  }

  if (
    result.aspectRatio !== '9:16' || result.resolution !== '1080x1920' ||
    result.layout !== 'split_screen_60_40' ||
    typeof result.totalDurationSec !== 'number' || !Number.isFinite(result.totalDurationSec) || result.totalDurationSec <= 0 ||
    !Array.isArray(result.hooks) || result.hooks.length === 0 || result.hooks.length > 7 ||
    !result.hooks.every(isNonEmptyString) ||
    !Array.isArray(result.segments) || result.segments.length === 0 || result.segments.length > 20 ||
    !result.segments.every(isValidSegment) ||
    typeof result.evScoreBand !== 'string' || !VALID_EV_BANDS.has(result.evScoreBand)
  ) {
    return null;
  }

  const cleanSegments: ZAiStoryboardSegment[] = result.segments.map((s) => ({
    id: s.id,
    startSec: s.startSec,
    endSec: s.endSec,
    visualRole: s.visualRole,
    narration: s.narration,
    onScreenText: s.onScreenText,
  }));
  const traceDigest = typeof result.traceDigest === 'string' && result.traceDigest.length > 0 ? result.traceDigest : undefined;
  return {
    providerMode: 'remote_zai_blackbox_mcp',
    aspectRatio: '9:16',
    resolution: '1080x1920',
    layout: 'split_screen_60_40',
    totalDurationSec: result.totalDurationSec,
    hookCount: result.hooks.length,
    hooks: result.hooks,
    segments: cleanSegments,
    evScoreBand: result.evScoreBand as ZAiEvScoreBand,
    ...(traceDigest ? { traceDigest } : {}),
    fallbackUsed: false,
  };
}
