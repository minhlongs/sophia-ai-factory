/**
 * HeyGen v3 Public Look Resolver & Modern Tech UGC Casting Cache.
 *
 * Queries `GET /v3/avatars/looks?ownership=public&limit=50` and ranks candidates
 * with `@/tree/video/heygen-agent` (`scoreModernTechUgcLook` + `isTruePortrait9x16Look`)
 * so both 9:16 portrait and 16:9 landscape renders cast modern tech/UGC presenters.
 *
 * Layer: land/video/templates
 * @module land/video/templates/heygen-look-resolver
 */

import { logger } from '@/seed/utils/logger-utility';
import type { HeyGenPublicLookCandidate } from '@/tree/video/heygen-agent';

export const HEYGEN_LOOKS_URL = 'https://api.heygen.com/v3/avatars/looks?ownership=public&limit=50';
export const DEFAULT_HEYGEN_AVATAR_ID = 'e0e84faea390465896db75a83be45085';
const LOOK_CACHE_TTL_MS = 10 * 60_000;

export interface HeyGenPublicLookItem {
  id?: string;
  name?: string | null;
  tags?: readonly string[] | null;
  description?: string | null;
  gender?: string | null;
  age_group?: string | null;
  default_voice_id?: string | null;
  supported_api_engines?: string[] | null;
  image_width?: number | null;
  image_height?: number | null;
  width?: number | null;
  height?: number | null;
  preferred_orientation?: string | null;
  orientation?: string | null;
  aspect_ratio?: string | null;
  preview_image_url?: string | null;
}

export interface ResolvedHeyGenLook {
  avatarId: string;
  voiceId?: string;
  engine?: string;
  previewImageUrl?: string;
}

interface CachedDefaultLook extends ResolvedHeyGenLook {
  expiresAt: number;
}

let cachedDefaultLook: CachedDefaultLook | null = null;
let cachedPortraitLook: CachedDefaultLook | null = null;

export function isPortraitHeyGenLook(look: HeyGenPublicLookItem): boolean {
  const width =
    typeof look.image_width === 'number' && look.image_width > 0
      ? look.image_width
      : typeof look.width === 'number' && look.width > 0
        ? look.width
        : null;
  const height =
    typeof look.image_height === 'number' && look.image_height > 0
      ? look.image_height
      : typeof look.height === 'number' && look.height > 0
        ? look.height
        : null;
  if (width !== null && height !== null) return height > width;
  const orientation = (look.preferred_orientation ?? look.orientation ?? '').trim().toLowerCase();
  if (orientation === 'vertical' || orientation === 'portrait') return true;
  if (orientation === 'horizontal' || orientation === 'landscape') return false;
  const ratio = (look.aspect_ratio ?? '').trim().toLowerCase();
  return ratio === '9:16' || ratio === '3:4' || ratio === '4:5' || ratio === '2:3';
}

export function getCachedDefaultHeyGenLook(
  aspectRatio?: '9:16' | '16:9' | '1:1',
): ResolvedHeyGenLook | null {
  const entry = aspectRatio === '9:16' ? cachedPortraitLook : cachedDefaultLook;
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return {
    avatarId: entry.avatarId,
    voiceId: entry.voiceId,
    engine: entry.engine,
    previewImageUrl: entry.previewImageUrl,
  };
}

export function resetDefaultHeyGenLookCache(): void {
  cachedDefaultLook = null;
  cachedPortraitLook = null;
}

function pickPreferredHeyGenEngine(engines: readonly string[] | null | undefined): string | undefined {
  if (!Array.isArray(engines) || engines.length === 0) return undefined;
  const lower = engines.map((e) => e.trim().toLowerCase());
  const idx6 = lower.findIndex((e) => e.includes('heygen-avatar-6'));
  if (idx6 >= 0) return engines[idx6];
  const idxIv = lower.findIndex((e) => e.includes('avatar_iv') || e.includes('avatar-iv'));
  return idxIv >= 0 ? engines[idxIv] : engines[0];
}

function toNeutralCandidate(look: HeyGenPublicLookItem): HeyGenPublicLookCandidate {
  return {
    id: look.id,
    name: look.name,
    tags: look.tags,
    description: look.description,
    gender: look.gender,
    age_group: look.age_group,
    default_voice_id: look.default_voice_id,
    supported_api_engines: look.supported_api_engines,
    preview_image_url: look.preview_image_url,
  };
}

function extractPublicLookArray(payload: unknown): HeyGenPublicLookItem[] {
  if (Array.isArray(payload)) return payload as HeyGenPublicLookItem[];
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  for (const candidate of [obj.data, obj.looks, obj.items]) {
    if (Array.isArray(candidate)) return candidate as HeyGenPublicLookItem[];
    if (candidate && typeof candidate === 'object') {
      const nested = candidate as Record<string, unknown>;
      for (const key of ['looks', 'items', 'avatars'] as const) {
        if (Array.isArray(nested[key])) return nested[key] as HeyGenPublicLookItem[];
      }
    }
  }
  return [];
}

async function selectHeyGenLookFromList(
  rawData: HeyGenPublicLookItem[] | undefined,
  requirePortrait: boolean,
): Promise<ResolvedHeyGenLook | null | 'NO_PORTRAIT_LOOK'> {
  const { isTruePortrait9x16Look, scoreModernTechUgcLook } = await import('@/tree/video/heygen-agent');
  const rawLooks = Array.isArray(rawData)
    ? rawData.filter(
        (l): l is HeyGenPublicLookItem & { id: string } =>
          typeof l.id === 'string' && l.id.trim().length > 0 && l.id !== DEFAULT_HEYGEN_AVATAR_ID,
      )
    : [];
  const looks = requirePortrait
    ? rawLooks.filter((l) => isTruePortrait9x16Look(l) || isPortraitHeyGenLook(l))
    : rawLooks;
  if (requirePortrait && looks.length === 0) {
    logger.warn('[HeyGenHelpers] Zero verified 9:16 portrait public looks returned by HeyGen', {
      totalLooks: rawLooks.length,
    });
    return 'NO_PORTRAIT_LOOK';
  }
  if (looks.length === 0) return null;

  const ranked = looks
    .map((look) => ({
      look,
      score: scoreModernTechUgcLook(requirePortrait ? look : toNeutralCandidate(look)),
      hasVoice: typeof look.default_voice_id === 'string' && look.default_voice_id.trim().length > 0 ? 1 : 0,
    }))
    .sort((a, b) => b.score - a.score || b.hasVoice - a.hasVoice || a.look.id.localeCompare(b.look.id));

  const picked = ranked[0]?.look;
  if (!picked?.id) return null;
  return {
    avatarId: picked.id.trim(),
    voiceId: picked.default_voice_id?.trim() || undefined,
    engine: pickPreferredHeyGenEngine(picked.supported_api_engines),
    previewImageUrl: picked.preview_image_url?.trim() || undefined,
  };
}

/**
 * Resolve a live public HeyGen v3 avatar look ID across `limit=50` public looks
 * using the modern tech UGC casting scorer, cached per Worker isolate.
 */
export async function resolveDefaultHeyGenLook(
  apiKey: string,
  aspectRatio?: '9:16' | '16:9' | '1:1',
): Promise<ResolvedHeyGenLook | null> {
  const requirePortrait = aspectRatio === '9:16';
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const res = await fetch(HEYGEN_LOOKS_URL, {
        method: 'GET',
        headers: { 'X-Api-Key': apiKey },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        logger.warn('[HeyGenHelpers] resolveDefaultHeyGenLook non-OK response', { status: res.status, attempt });
        continue;
      }
      const selected = await selectHeyGenLookFromList(extractPublicLookArray(await res.json()), requirePortrait);
      if (selected === 'NO_PORTRAIT_LOOK') return null;
      if (!selected) continue;
      const entry: CachedDefaultLook = { ...selected, expiresAt: Date.now() + LOOK_CACHE_TTL_MS };
      if (requirePortrait) cachedPortraitLook = entry;
      else cachedDefaultLook = entry;
      return selected;
    } catch (err) {
      logger.warn('[HeyGenHelpers] resolveDefaultHeyGenLook attempt failed', {
        attempt,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return null;
}
