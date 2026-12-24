/**
 * HeyGen `limit=50` Modern Tech / SaaS UGC 9:16 Portrait Casting Scorer.
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-ugc-casting-scorer
 */

import { failure, success, type Result } from '@/seed/types/result';
import { createLogger } from '@/seed/utils/logger-utility';
import { requestHeyGenJson } from './heygen-agent-http';
import { HEYGEN_API_ORIGIN, type HeyGenAgentError } from './heygen-agent-types';

const log = createLogger('tree/video/heygen-agent/casting-scorer');

const DEFAULT_LOOKS_LIMIT = 50;
const MIN_LOOKS_LIMIT = 1;
const MAX_LOOKS_LIMIT = 100;
const BASE_SCORE = 35;

const MODERN_UGC_PATTERNS: readonly RegExp[] = [
  /\b(ugc|creator|influencer|vlogger|host|presenter)\b/i,
  /\b(studio|podcast|desk|home\s*office|workspace|ring\s*light)\b/i,
  /\b(tech|saas|startup|founder|developer|engineer|modern|minimal)\b/i,
  /\b(casual|hoodie|t-?shirt|sweater|smart\s*casual|streetwear|sofa|couch)\b/i,
];

const YOUNG_ADULT_PATTERNS: readonly RegExp[] = [
  /\b(young[_\s-]*adult|young|millennial|gen[_\s-]*z|20s|30s|twenty|thirty)\b/i,
  /\b(2[0-9]|3[0-8])\s*(yo|y\/o|years?\s*old)?\b/i,
];

const DIRECT_CAMERA_UGC_PATTERNS: readonly RegExp[] = [
  /\b(front[_\s-]*facing|front[_\s-]*camera|selfie|direct[_\s-]*camera|looking\s+at\s+camera|eye[_\s-]*contact)\b/i,
  /\b(close[_\s-]*up|mic|microphone)\b/i,
  /\b(vlog|reel|reels|shorts|tiktok)\b/i,
];

const HARD_PENALTY_RULES: ReadonlyArray<{ readonly pattern: RegExp; readonly penalty: number }> = [
  { pattern: /\b(cabin|log\s*cabin|rustic|cowboy|western|ranch|barn|farmhouse)\b/i, penalty: 80 },
  { pattern: /\b(elderly|senior|grandpa|grandma|grandparent|retired|6[0-9]|7[0-9]|8[0-9])\b/i, penalty: 80 },
  { pattern: /\b(hospital|doctor|scrubs|nurse|surgeon|clinic|medical|stethoscope)\b/i, penalty: 75 },
  { pattern: /\b(hard[_\s-]*hat|construction|builder|mechanic|warehouse|safety\s*vest)\b/i, penalty: 75 },
  { pattern: /\b(tuxedo|wedding|bridal|gown|medieval|costume|santa|pirate)\b/i, penalty: 70 },
  {
    pattern:
      /\b(classroom|whiteboard|chalkboard|lecture|teacher|professor|side[_\s-]*profile|side[_\s-]*view|side[_\s-]*angle|podium|boardroom)\b/i,
    penalty: 55,
  },
];

export interface HeyGenPublicLookCandidate {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly tags?: readonly string[] | null;
  readonly description?: string | null;
  readonly gender?: string | null;
  readonly age_group?: string | null;
  readonly default_voice_id?: string | null;
  readonly supported_api_engines?: readonly string[] | null;
  readonly preview_image_url?: string | null;
  readonly image_width?: number | null;
  readonly image_height?: number | null;
  readonly width?: number | null;
  readonly height?: number | null;
  readonly aspect_ratio?: string | null;
  readonly orientation?: string | null;
  readonly preferred_orientation?: string | null;
}

export interface RankedHeyGenLook {
  readonly avatarId: string;
  readonly voiceId?: string;
  readonly engine?: string;
  readonly previewImageUrl?: string;
  readonly name?: string;
  readonly score: number;
}

export interface FetchBestModernTechUgcLookParams {
  readonly apiKey: string;
  readonly userId?: string;
  readonly limit?: number;
  readonly fetchImpl?: typeof fetch;
}

function resolveDimensions(look: HeyGenPublicLookCandidate): { width: number; height: number } | null {
  const width = (typeof look.image_width === 'number' && look.image_width > 0 ? look.image_width : null)
    ?? (typeof look.width === 'number' && look.width > 0 ? look.width : null);
  const height = (typeof look.image_height === 'number' && look.image_height > 0 ? look.image_height : null)
    ?? (typeof look.height === 'number' && look.height > 0 ? look.height : null);
  return width !== null && height !== null ? { width, height } : null;
}

/** Returns `true` strictly for portrait looks (`height > width`, portrait/vertical, or 9:16/3:4/4:5). */
export function isTruePortrait9x16Look(look: HeyGenPublicLookCandidate): boolean {
  const dims = resolveDimensions(look);
  if (dims) return dims.height > dims.width;

  const orientation = (look.preferred_orientation ?? look.orientation ?? '').trim().toLowerCase();
  if (orientation === 'vertical' || orientation === 'portrait') return true;
  if (orientation === 'horizontal' || orientation === 'landscape') return false;

  const ratio = (look.aspect_ratio ?? '').trim().toLowerCase();
  return ratio === '9:16' || ratio === '3:4' || ratio === '4:5';
}

function isLandscapeOnlyLook(look: HeyGenPublicLookCandidate): boolean {
  const dims = resolveDimensions(look);
  if (dims) return dims.width >= dims.height;
  const orientation = (look.preferred_orientation ?? look.orientation ?? '').trim().toLowerCase();
  if (orientation === 'horizontal' || orientation === 'landscape') return true;
  const ratio = (look.aspect_ratio ?? '').trim().toLowerCase();
  return ratio === '16:9' || ratio === '4:3' || ratio === '21:9';
}

function pickPreferredEngine(engines: readonly string[] | null | undefined): string | undefined {
  if (!Array.isArray(engines) || engines.length === 0) return undefined;
  const lower = engines.map((e) => e.trim().toLowerCase());
  const idx6 = lower.findIndex((e) => e.includes('heygen-avatar-6'));
  if (idx6 >= 0) return engines[idx6];
  const idxIv = lower.findIndex((e) => e.includes('avatar_iv') || e.includes('avatar-iv'));
  return idxIv >= 0 ? engines[idxIv] : engines[0];
}

/** Deterministic `0..100` commercial SaaS / tech UGC creator casting score. */
export function scoreModernTechUgcLook(look: HeyGenPublicLookCandidate): number {
  let score = BASE_SCORE;
  const engines = (look.supported_api_engines ?? []).map((e) => e.trim().toLowerCase());
  if (engines.some((e) => e.includes('heygen-avatar-6'))) score += 30;
  else if (engines.some((e) => e.includes('avatar_iv') || e.includes('avatar-iv'))) score += 25;

  if (typeof look.default_voice_id === 'string' && look.default_voice_id.trim().length > 0) score += 15;

  const text = [look.name, look.description, look.age_group, ...(look.tags ?? [])]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' ');

  const ugcCueHits = MODERN_UGC_PATTERNS.filter((p) => p.test(text)).length;
  if (ugcCueHits > 0) score += Math.min(30, 15 + (ugcCueHits - 1) * 5);
  const directCameraHits = DIRECT_CAMERA_UGC_PATTERNS.filter((p) => p.test(text)).length;
  if (directCameraHits > 0) score += Math.min(15, 8 + (directCameraHits - 1) * 4);
  if (YOUNG_ADULT_PATTERNS.some((p) => p.test(text))) score += 15;

  for (const rule of HARD_PENALTY_RULES) {
    if (rule.pattern.test(text)) score -= rule.penalty;
  }
  if (isLandscapeOnlyLook(look)) score -= 90;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function extractNestedLookArray(entry: unknown): HeyGenPublicLookCandidate[] | null {
  if (Array.isArray(entry)) return entry as HeyGenPublicLookCandidate[];
  if (!entry || typeof entry !== 'object') return null;
  const nested = entry as Record<string, unknown>;
  for (const key of ['looks', 'items', 'avatars'] as const) {
    if (Array.isArray(nested[key])) return nested[key] as HeyGenPublicLookCandidate[];
  }
  return null;
}

function extractLookList(payload: unknown): HeyGenPublicLookCandidate[] {
  if (Array.isArray(payload)) return payload as HeyGenPublicLookCandidate[];
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  for (const entry of [obj.data, obj.looks, obj.items]) {
    const found = extractNestedLookArray(entry);
    if (found) return found;
  }
  return [];
}

/** Fetches public HeyGen v3 looks (`limit=50`) and returns the highest-scoring 9:16 portrait UGC look. */
export async function fetchBestModernTechUgcLook(
  params: FetchBestModernTechUgcLookParams,
): Promise<Result<RankedHeyGenLook, HeyGenAgentError>> {
  const rawLimit = params.limit ?? DEFAULT_LOOKS_LIMIT;
  const limit = Math.max(MIN_LOOKS_LIMIT, Math.min(MAX_LOOKS_LIMIT, Math.trunc(rawLimit)));
  const url = `${HEYGEN_API_ORIGIN}/v3/avatars/looks?ownership=public&limit=${limit}`;

  const res = await requestHeyGenJson({
    url,
    method: 'GET',
    apiKey: params.apiKey,
    userId: params.userId,
    fetchImpl: params.fetchImpl,
    contextLabel: 'HeyGen looks request',
  });
  if (!res.ok) return res;

  const portraitLooks = extractLookList(res.value).filter(
    (look): look is HeyGenPublicLookCandidate & { id: string } =>
      typeof look.id === 'string' && look.id.trim().length > 0 && isTruePortrait9x16Look(look),
  );
  if (portraitLooks.length === 0) {
    log.warn('No portrait 9:16 HeyGen public looks matched casting filter', { limit });
    return failure({ code: 'NO_PORTRAIT_LOOK', message: 'No 9:16 portrait public looks available from HeyGen' });
  }

  const ranked = portraitLooks
    .map((look): RankedHeyGenLook => ({
      avatarId: look.id.trim(),
      voiceId: look.default_voice_id?.trim() || undefined,
      engine: pickPreferredEngine(look.supported_api_engines),
      previewImageUrl: look.preview_image_url?.trim() || undefined,
      name: look.name?.trim() || undefined,
      score: scoreModernTechUgcLook(look),
    }))
    .sort((a, b) => b.score - a.score || a.avatarId.localeCompare(b.avatarId));

  return success(ranked[0]);
}
