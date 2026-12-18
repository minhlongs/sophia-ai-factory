/**
 * HeyGen shared helpers — video creation + status polling
 * Used by both Inngest pipeline (video-visual) and onboarding flow.
 */

import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { assertProductionPersonaAvatar } from '@/tree/video/persona/persona-guard';

export const HEYGEN_API_URL = 'https://api.heygen.com/v3';
export const HEYGEN_STATUS_URL = 'https://api.heygen.com/v3/videos';
export const HEYGEN_LOOKS_URL = 'https://api.heygen.com/v3/avatars/looks?ownership=public&limit=5';

const DEFAULT_AVATAR_ID = 'e0e84faea390465896db75a83be45085';
const DEFAULT_VOICE_ID = '330290724a1b470fb63153f34d4c0183';
const LOOK_CACHE_TTL_MS = 10 * 60_000;

interface CachedDefaultLook {
  avatarId: string;
  voiceId?: string;
  engine?: string;
  expiresAt: number;
}

let cachedDefaultLook: CachedDefaultLook | null = null;

export function getCachedDefaultHeyGenLook(): { avatarId: string; voiceId?: string; engine?: string } | null {
  if (cachedDefaultLook && cachedDefaultLook.expiresAt > Date.now()) {
    return {
      avatarId: cachedDefaultLook.avatarId,
      voiceId: cachedDefaultLook.voiceId,
      engine: cachedDefaultLook.engine,
    };
  }
  return null;
}

export function resetDefaultHeyGenLookCache(): void {
  cachedDefaultLook = null;
}

/**
 * Resolve a live public HeyGen v3 avatar look ID (POST /v3/videos requires a look_id,
 * not an avatar group_id) and cache it per Worker isolate.
 */
export async function resolveDefaultHeyGenLook(
  apiKey: string,
): Promise<{ avatarId: string; voiceId?: string; engine?: string } | null> {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(HEYGEN_LOOKS_URL, {
        method: 'GET',
        headers: { 'X-Api-Key': apiKey },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        logger.warn('[HeyGenHelpers] resolveDefaultHeyGenLook non-OK response', {
          status: res.status,
          attempt,
        });
        continue;
      }
      const json = (await res.json()) as {
        data?: Array<{ id?: string; default_voice_id?: string | null; supported_api_engines?: string[] | null }>;
      };
      const looks = Array.isArray(json.data)
        ? json.data.filter((l) => Boolean(l.id) && l.id !== DEFAULT_AVATAR_ID)
        : [];
      const picked = looks.find((l) => l.id && l.default_voice_id) ?? looks.find((l) => Boolean(l.id));
      if (!picked?.id) continue;
      const engine = Array.isArray(picked.supported_api_engines) ? picked.supported_api_engines[0] : undefined;
      cachedDefaultLook = {
        avatarId: picked.id,
        voiceId: picked.default_voice_id ?? undefined,
        engine,
        expiresAt: Date.now() + LOOK_CACHE_TTL_MS,
      };
      return {
        avatarId: cachedDefaultLook.avatarId,
        voiceId: cachedDefaultLook.voiceId,
        engine: cachedDefaultLook.engine,
      };
    } catch (err) {
      logger.warn('[HeyGenHelpers] resolveDefaultHeyGenLook attempt failed', {
        attempt,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return null;
}

/**
 * Deterministic, edge-safe 16-hex-char fingerprint for scoping BYOK circuit breakers
 * when a caller omits `userId`, so distinct API keys never share a global breaker.
 */
function shortKeyHash(apiKey: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < apiKey.length; i += 1) {
    const c = apiKey.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Resolve per-customer circuit breaker keyRef matching `pilot-heygen-byok-client.ts`.
 * `breakerKey('heygen', ref)` produces `heygen:byok:${userId}` or `heygen:byok:key_${hash}`.
 */
export function resolveHeyGenBreakerRef(userId: string | undefined, apiKey: string): string {
  const cleanUserId = userId?.trim();
  if (cleanUserId) {
    return `byok:${cleanUserId}`;
  }
  return `byok:key_${shortKeyHash(apiKey)}`;
}

/**
 * Customer HTTP 401/402/403 (invalid key, insufficient credit, forbidden) and other 4xx
 * client errors belong to that customer, not a HeyGen outage. Trip only on 429 or 5xx.
 */
export function shouldRecordHeyGenHttpFailure(status: number): boolean {
  return status === 429 || status >= 500;
}

function classifyNetworkFailure(err: unknown): FailureKind {
  const kind = classifyError(err);
  return kind === FailureKind.UNKNOWN ? FailureKind.NETWORK : kind;
}

export async function postHeyGenVideoWithLookRetry(params: {
  url: string;
  apiKey: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
  allowLookFallback: boolean;
  allowVoiceFallback: boolean;
  signal?: AbortSignal;
}): Promise<Response> {
  if (params.allowLookFallback && !params.payload.engine) {
    const cached = getCachedDefaultHeyGenLook();
    if (cached?.engine) params.payload.engine = { type: cached.engine };
  }

  const send = () =>
    fetch(params.url, {
      method: 'POST',
      headers: params.headers,
      body: JSON.stringify(params.payload),
      ...(params.signal ? { signal: params.signal } : {}),
    });

  const res = await send();
  if (res.status !== 404 || !params.allowLookFallback) return res;

  const resolved = await resolveDefaultHeyGenLook(params.apiKey);
  if (!resolved) {
    if (params.payload.avatar_id === DEFAULT_AVATAR_ID) {
      throw new Error('HeyGen public look_id lookup temporarily unavailable (503)');
    }
    return res;
  }
  if (resolved.avatarId === params.payload.avatar_id) return res;

  params.payload.avatar_id = resolved.avatarId;
  if (params.allowVoiceFallback && resolved.voiceId) {
    params.payload.voice_id = resolved.voiceId;
  }
  if (resolved.engine) {
    params.payload.engine = { type: resolved.engine };
  }
  return send();
}

export interface HeyGenCreateResult {
  videoId: string;
}

function assertHeyGenAudioUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase().startsWith('data:')) {
    throw new Error('HEYGEN_AUDIO_URL_INVALID: data: URIs are not allowed; provide an https:// URL');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('HEYGEN_AUDIO_URL_INVALID: not a valid URL');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('HEYGEN_AUDIO_URL_INVALID: https:// protocol required');
  }
  return parsed.toString();
}

function resolveHeyGenAvatarAndVoice(params: {
  strictCustomAvatar?: boolean;
  personaId?: string;
  avatarId?: string;
  voiceId?: string;
}): { resolvedAvatarId: string; fallbackVoiceId: string; enforceStrictAvatar: boolean } {
  const enforceStrictAvatar =
    params.strictCustomAvatar ?? Boolean(params.personaId?.trim());
  if (enforceStrictAvatar) {
    const guard = assertProductionPersonaAvatar({
      productionMode: true,
      avatarLookId: params.avatarId,
      personaId: params.personaId,
    });
    if (!guard.ok) {
      throw new Error(`${guard.error.code}: ${guard.error.message}`);
    }
    return {
      resolvedAvatarId: guard.value.avatarLookId,
      fallbackVoiceId: params.voiceId ?? DEFAULT_VOICE_ID,
      enforceStrictAvatar: true,
    };
  }
  const cached = !params.avatarId ? getCachedDefaultHeyGenLook() : null;
  return {
    resolvedAvatarId: params.avatarId ?? cached?.avatarId ?? DEFAULT_AVATAR_ID,
    fallbackVoiceId: params.voiceId ?? cached?.voiceId ?? DEFAULT_VOICE_ID,
    enforceStrictAvatar: false,
  };
}

export async function createHeyGenVideo(params: {
  script: string;
  title?: string;
  apiKey: string;
  userId?: string;
  avatarId?: string;
  voiceId?: string;
  /** Optional external HTTPS audio URL (e.g. ElevenLabs voiceover) for audio-driven lip-sync. */
  audioUrl?: string;
  /** Optional webhook callback URL. HeyGen will POST status events here. */
  callbackUrl?: string;
  /** When true (or when personaId is set), reject missing/public-stock avatars with zero fallback. */
  strictCustomAvatar?: boolean;
  /** Optional KOL persona ID bound to this render; enforces strict custom avatar lock. */
  personaId?: string;
  /** Output aspect ratio. Defaults to '16:9' for backward compatibility. */
  aspectRatio?: '9:16' | '16:9' | '1:1';
}): Promise<HeyGenCreateResult> {
  const {
    script,
    title,
    apiKey,
    userId,
    avatarId,
    voiceId,
    audioUrl,
    callbackUrl,
    strictCustomAvatar,
    personaId,
    aspectRatio,
  } = params;

  const validatedAudioUrl =
    audioUrl !== undefined && audioUrl.trim().length > 0
      ? assertHeyGenAudioUrl(audioUrl)
      : undefined;

  const { resolvedAvatarId, fallbackVoiceId, enforceStrictAvatar } = resolveHeyGenAvatarAndVoice({
    strictCustomAvatar,
    personaId,
    avatarId,
    voiceId,
  });

  const bodyPayload: Record<string, unknown> = {
    type: 'avatar',
    avatar_id: resolvedAvatarId,
    ...(validatedAudioUrl
      ? {
          audio_url: validatedAudioUrl,
        }
      : {
          voice_id: fallbackVoiceId,
          script,
        }),
    resolution: '1080p',
    aspect_ratio: aspectRatio ?? '16:9',
    ...(title ? { title } : {}),
  };

  if (callbackUrl) {
    bodyPayload.callback_url = callbackUrl;
  }

  const breakerRef = resolveHeyGenBreakerRef(userId, apiKey);
  if (!shouldAllowRequest('heygen', breakerRef)) {
    throw new Error('Circuit breaker open for HeyGen — too many failures');
  }

  let res: Response;
  try {
    res = await postHeyGenVideoWithLookRetry({
      url: `${HEYGEN_API_URL}/videos`,
      apiKey,
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey },
      payload: bodyPayload,
      allowLookFallback: enforceStrictAvatar ? false : !avatarId,
      allowVoiceFallback: validatedAudioUrl ? false : !voiceId,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    recordFailure('heygen', classifyNetworkFailure(err), breakerRef);
    throw err;
  }

  if (!res.ok) {
    if (shouldRecordHeyGenHttpFailure(res.status)) {
      recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
    }
    const errText = await res.text().catch((err) => {
      logger.warn('Failed to read HeyGen error response', { error: String(err), context: 'createHeyGenVideo' });
      return '';
    });
    throw new Error(`HeyGen createVideo ${res.status}: ${errText.slice(0, 200)}`);
  }

  recordSuccess('heygen', breakerRef);
  const data = await res.json() as { data?: { video_id?: string } };
  const videoId = data.data?.video_id;
  if (!videoId) throw new Error('HeyGen: missing video_id in response');

  logger.info('[HeyGenHelpers] Video created', { videoId });
  return { videoId };
}

export async function pollHeyGenStatus(params: {
  videoId: string;
  apiKey: string;
  userId?: string;
  maxWaitMs?: number;
}): Promise<string> {
  const { videoId, apiKey, userId, maxWaitMs = 15 * 60_000 } = params;
  const breakerRef = resolveHeyGenBreakerRef(userId, apiKey);
  const statusUrl = `${HEYGEN_STATUS_URL}/${encodeURIComponent(videoId)}`;
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    if (!shouldAllowRequest('heygen', breakerRef)) {
      throw new Error('Circuit breaker open for HeyGen — too many failures');
    }

    let res: Response;
    try {
      res = await fetch(statusUrl, {
        headers: { Accept: 'application/json', 'X-Api-Key': apiKey },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      recordFailure('heygen', classifyNetworkFailure(err), breakerRef);
      throw err;
    }

    if (!res.ok) {
      if (shouldRecordHeyGenHttpFailure(res.status)) {
        recordFailure('heygen', classifyHttpStatus(res.status), breakerRef);
      }
      throw new Error(`HeyGen status ${res.status}`);
    }

    recordSuccess('heygen', breakerRef);
    const json = await res.json() as { data?: { status?: string; video_url?: string; error?: { message?: string } } };
    const status = json.data?.status;

    if (status === 'completed' && json.data?.video_url) {
      return json.data.video_url;
    }
    if (status === 'failed') {
      const errorMsg = json.data?.error?.message ?? 'unknown';
      throw new Error(`HeyGen video failed: ${errorMsg}`);
    }

    await new Promise((r) => setTimeout(r, 10_000));
  }

  throw new Error(`HeyGen video timed out after ${maxWaitMs}ms`);
}
