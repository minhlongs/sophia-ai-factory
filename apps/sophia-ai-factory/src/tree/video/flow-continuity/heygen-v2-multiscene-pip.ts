/**
 * HeyGen v2 Multi-Scene PiP Cloud Builder & SSRF-Safe Submitter.
 *
 * Composites 5 scenes in a single 9:16 (`1080x1920`, `caption: false`) cloud render
 * using the exact same `avatarId` across all scenes:
 * - Scene 1 (Hook, 0-3s): `avatar_style: 'normal'`, full-bleed 9:16
 * - Scenes 2-4 (Micro-Demo Beats, 3-18.5s): circular corner PiP avatar (`scale: 0.36`,
 *   `offset: { x: 0.28, y: 0.32 }`) over product demo `video` or `image` (`play_style: 'fit_to_scene'`)
 * - Scene 5 (Native CTA, 18.5-21.5s): `avatar_style: 'normal'`, full-screen point-down CTA
 *
 * Layer: tree (imports seed only)
 * @module tree/video/flow-continuity/heygen-v2-multiscene-pip
 */

import { success, failure, type Result } from '@/seed/types/result';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export const HEYGEN_V2_GENERATE_URL = 'https://api.heygen.com/v2/video/generate';
const HEYGEN_BREAKER_KEY = 'heygen';

export type HeyGenSceneVoiceInput =
  | { readonly type: 'audio'; readonly audioUrl: string }
  | { readonly type: 'text'; readonly inputText: string; readonly voiceId: string };

export interface HeyGenDemoSceneInput {
  readonly voice: HeyGenSceneVoiceInput;
  readonly backgroundType: 'video' | 'image';
  readonly backgroundUrl: string;
}

export interface HeyGenV2MultiScenePipInput {
  readonly avatarId: string;
  readonly hookVoice: HeyGenSceneVoiceInput;
  readonly demoScenes: readonly [HeyGenDemoSceneInput, HeyGenDemoSceneInput, HeyGenDemoSceneInput];
  readonly ctaVoice: HeyGenSceneVoiceInput;
  readonly title?: string;
}

export interface HeyGenV2CharacterNormal {
  readonly type: 'avatar';
  readonly avatar_id: string;
  readonly avatar_style: 'normal';
}

export interface HeyGenV2CharacterCirclePip {
  readonly type: 'avatar';
  readonly avatar_id: string;
  readonly avatar_style: 'circle';
  readonly scale: 0.36;
  readonly offset: { readonly x: 0.28; readonly y: 0.32 };
}

export type HeyGenV2VoicePayload =
  | { readonly type: 'audio'; readonly audio_url: string }
  | { readonly type: 'text'; readonly input_text: string; readonly voice_id: string };

export type HeyGenV2BackgroundPayload =
  | { readonly type: 'video'; readonly url: string; readonly play_style: 'fit_to_scene' }
  | { readonly type: 'image'; readonly url: string; readonly fit: 'cover' };

export interface HeyGenV2VideoInputScene {
  readonly character: HeyGenV2CharacterNormal | HeyGenV2CharacterCirclePip;
  readonly voice: HeyGenV2VoicePayload;
  readonly background?: HeyGenV2BackgroundPayload;
}

export interface HeyGenV2MultiScenePipPayload {
  readonly dimension: { readonly width: 1080; readonly height: 1920 };
  readonly caption: false;
  readonly title?: string;
  readonly video_inputs: readonly HeyGenV2VideoInputScene[];
}

export interface HeyGenPipError {
  readonly code: string;
  readonly message: string;
  readonly statusCode?: number;
}

function buildVoicePayload(voice: HeyGenSceneVoiceInput): HeyGenV2VoicePayload {
  if (voice.type === 'audio') {
    const safeAudioUrl = assertSafePublicHttpsUrl(voice.audioUrl).toString();
    return { type: 'audio', audio_url: safeAudioUrl };
  }
  const inputText = voice.inputText.trim();
  const voiceId = voice.voiceId.trim();
  if (!inputText || !voiceId) {
    throw new Error('INVALID_VOICE_INPUT: text voice requires non-empty inputText and voiceId');
  }
  return { type: 'text', input_text: inputText, voice_id: voiceId };
}

/**
 * Pure builder for HeyGen v2 multi-scene 9:16 PiP payload.
 * Validates every public HTTPS media URL against SSRF before returning.
 */
export function buildHeyGenV2MultiScenePipPayload(
  input: HeyGenV2MultiScenePipInput,
): HeyGenV2MultiScenePipPayload {
  const avatarId = input.avatarId.trim();
  if (!avatarId) {
    throw new Error('INVALID_AVATAR_ID: avatarId must be non-empty');
  }

  const hookScene: HeyGenV2VideoInputScene = {
    character: { type: 'avatar', avatar_id: avatarId, avatar_style: 'normal' },
    voice: buildVoicePayload(input.hookVoice),
  };

  const demoVideoInputs: HeyGenV2VideoInputScene[] = input.demoScenes.map((scene) => {
    const safeBackgroundUrl = assertSafePublicHttpsUrl(scene.backgroundUrl).toString();
    const background: HeyGenV2BackgroundPayload =
      scene.backgroundType === 'video'
        ? { type: 'video', url: safeBackgroundUrl, play_style: 'fit_to_scene' }
        : { type: 'image', url: safeBackgroundUrl, fit: 'cover' };
    return {
      character: {
        type: 'avatar',
        avatar_id: avatarId,
        avatar_style: 'circle',
        scale: 0.36,
        offset: { x: 0.28, y: 0.32 },
      },
      voice: buildVoicePayload(scene.voice),
      background,
    };
  });

  const ctaScene: HeyGenV2VideoInputScene = {
    character: { type: 'avatar', avatar_id: avatarId, avatar_style: 'normal' },
    voice: buildVoicePayload(input.ctaVoice),
  };

  return {
    dimension: { width: 1080, height: 1920 },
    caption: false,
    ...(input.title?.trim() ? { title: input.title.trim() } : {}),
    video_inputs: [hookScene, ...demoVideoInputs, ctaScene],
  };
}

/**
 * Submits a validated HeyGen v2 multi-scene PiP render with redirect rejection + circuit breaker.
 */
export async function submitHeyGenV2MultiScenePip(params: {
  readonly apiKey: string;
  readonly input: HeyGenV2MultiScenePipInput;
  readonly userId?: string;
  readonly timeoutMs?: number;
}): Promise<Result<{ videoId: string; raw: Record<string, unknown> }, HeyGenPipError>> {
  const cleanKey = params.apiKey.trim();
  if (!cleanKey) {
    return failure({ code: 'INVALID_API_KEY', message: 'HeyGen API key must be non-empty' });
  }

  let payload: HeyGenV2MultiScenePipPayload;
  try {
    payload = buildHeyGenV2MultiScenePipPayload(params.input);
  } catch (err) {
    return failure({
      code: 'INVALID_PIP_PAYLOAD',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const keyRef = params.userId?.trim() || undefined;
  if (!shouldAllowRequest(HEYGEN_BREAKER_KEY, keyRef)) {
    return failure({ code: 'CIRCUIT_BREAKER_OPEN', message: 'HeyGen circuit breaker open' });
  }

  try {
    const res = await fetchRejectRedirects(HEYGEN_V2_GENERATE_URL, {
      method: 'POST',
      headers: { 'X-Api-Key': cleanKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(params.timeoutMs ?? 30_000),
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
        recordFailure(HEYGEN_BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
      }
      return failure({
        code: `HTTP_${res.status}`,
        message: `HeyGen v2 generate failed with ${res.status}`,
        statusCode: res.status,
      });
    }

    const parsed: unknown = await res.json();
    recordSuccess(HEYGEN_BREAKER_KEY, keyRef);
    const raw = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    const videoId = (raw.data as { video_id?: string } | undefined)?.video_id;
    if (!videoId) {
      return failure({ code: 'MISSING_VIDEO_ID', message: 'HeyGen v2 response missing data.video_id' });
    }
    return success({ videoId, raw });
  } catch (err) {
    recordFailure(HEYGEN_BREAKER_KEY, classifyError(err), keyRef);
    return failure({ code: 'NETWORK_ERROR', message: err instanceof Error ? err.message : String(err) });
  }
}
