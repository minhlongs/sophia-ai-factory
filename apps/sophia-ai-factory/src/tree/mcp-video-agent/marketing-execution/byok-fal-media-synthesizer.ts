/**
 * Worker-RAM BYOK fal.ai Media Synthesizer
 *
 * Decrypts the authenticated owner's D1-vaulted `fal-ai` BYOK key strictly in
 * Cloudflare Worker RAM, calls fal.ai Global English Studio Neural TTS (Kokoro
 * with automatic Minimax Speech-02 Turbo failover) and 9:16 Cinema SaaS Visual
 * Backdrop (Flux Schnell `portrait_16_9`) concurrently, validates all returned
 * asset URLs via `isSafePublicHttpsUrl`, and never logs or returns raw key bytes.
 *
 * Layer: tree (imports seed + tree/byok + sibling marketing-execution schemas only)
 * @module tree/mcp-video-agent/marketing-execution/byok-fal-media-synthesizer
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { maskApiKey } from '@/tree/byok/provider-health-checker';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import type { SynthesizeByokFalMediaInput } from './marketing-execution-schemas';
import {
  pollViralPackInWorkerRam,
  submitViralPackInWorkerRam,
  type ViralPackJobDescriptor,
  type ViralPackTtsSegments,
} from './byok-fal-viral-pack-queue';
import {
  autoStageCompletedViralPackInD1,
  commitMcpMediaSyncToWebUiD1,
  initiateMcpMediaSyncUpload,
  stageLocalPackMetadataInD1,
  type McpMediaSyncResult,
} from './mcp-web-ui-video-sync';

const FAL_KOKORO_EN_URL = 'https://fal.run/fal-ai/kokoro/american-english';
const FAL_MINIMAX_TURBO_URL = 'https://fal.run/fal-ai/minimax/speech-02-turbo';
const FAL_FLUX_SCHNELL_URL = 'https://fal.run/fal-ai/flux/schnell';

export interface ByokFalMediaTtsResult {
  readonly ok: boolean;
  readonly provider: 'fal-ai';
  readonly model: 'fal-ai/kokoro/american-english' | 'fal-ai/minimax/speech-02-turbo';
  readonly failoverUsed: boolean;
  readonly voiceId: string;
  readonly speed: number;
  readonly audioUrl: string | null;
  readonly httpStatus?: number;
  readonly error?: string;
}

export interface ByokFalMediaBrollResult {
  readonly ok: boolean;
  readonly provider: 'fal-ai';
  readonly model: 'fal-ai/flux/schnell';
  readonly imageSize: 'portrait_16_9';
  readonly imageUrl: string | null;
  readonly httpStatus?: number;
  readonly error?: string;
}

export type ByokFalMediaSynthesisStatus =
  | 'SYNTHESIZED'
  | 'NOT_CONFIGURED'
  | 'VAULT_UNAVAILABLE'
  | 'UPSTREAM_ERROR'
  | 'VIRAL_PACK_QUEUED'
  | 'VIRAL_PACK_PENDING'
  | 'VIRAL_PACK_COMPLETED'
  | 'MEDIA_SYNC_UPLOAD_INITIATED'
  | 'MEDIA_SYNC_COMMITTED'
  | 'MEDIA_SYNC_METADATA_STAGED';

export interface ByokFalMediaSynthesisResult {
  readonly status: ByokFalMediaSynthesisStatus;
  readonly maskedKey: string | null;
  readonly tts: ByokFalMediaTtsResult | null;
  readonly broll: ByokFalMediaBrollResult | null;
  readonly portraitUrl?: string | null;
  readonly portraitModel?: string | null;
  readonly ttsSegments?: ViralPackTtsSegments;
  readonly jobs?: readonly ViralPackJobDescriptor[];
  readonly mediaSync?: McpMediaSyncResult;
  readonly message?: string;
}

export interface ByokFalMediaSynthesizerInput {
  readonly ownerId: string;
  readonly brandName: string;
  readonly defaultVoiceoverText: string;
  readonly campaignId?: string;
  readonly productUrl?: string;
  readonly locale?: string;
  readonly db?: D1Database | null;
  readonly request: SynthesizeByokFalMediaInput;
}

export interface ByokFalMediaSynthesizerDeps {
  readonly lookupKey?: typeof lookupUserApiKey;
  readonly fetchImpl?: typeof fetch;
}

type FalPostOutcome =
  | {
      readonly ok: true;
      readonly status: number;
      readonly json: Record<string, unknown> | null;
    }
  | { readonly ok: false; readonly timedOut: boolean };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseJsonRecord(text: string): Record<string, unknown> | null {
  if (!text) return null;
  try {
    return asRecord(JSON.parse(text));
  } catch {
    return null;
  }
}

function extractSafeAudioUrl(json: Record<string, unknown> | null): string | null {
  if (!json) return null;
  const audioObj = asRecord(json.audio);
  const audioUrlObj = asRecord(json.audio_url);
  const candidate =
    (typeof audioObj?.url === 'string' ? audioObj.url : null) ??
    (typeof audioUrlObj?.url === 'string' ? audioUrlObj.url : null) ??
    (typeof json.audio_url === 'string' ? json.audio_url : null);
  return candidate && isSafePublicHttpsUrl(candidate) ? candidate : null;
}

function extractSafeBrollUrl(json: Record<string, unknown> | null): string | null {
  if (!json || !Array.isArray(json.images) || json.images.length === 0) return null;
  const firstImage = asRecord(json.images[0]);
  const candidate = typeof firstImage?.url === 'string' ? firstImage.url : null;
  return candidate && isSafePublicHttpsUrl(candidate) ? candidate : null;
}

async function postFalJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  falKey: string,
  payload: Record<string, unknown>,
  timeoutMs: number,
): Promise<FalPostOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await res.text();
    return { ok: true, status: res.status, json: parseJsonRecord(text) };
  } catch (err) {
    const timedOut =
      controller.signal.aborted || (err instanceof Error && err.name === 'AbortError');
    return { ok: false, timedOut };
  } finally {
    clearTimeout(timer);
  }
}

function formatUpstreamError(
  outcome: FalPostOutcome,
  kind: 'TTS' | 'B-roll',
  assetLabel: 'audio' | 'image',
): string {
  if (!outcome.ok) {
    return outcome.timedOut
      ? `${kind} upstream request timed out.`
      : `${kind} upstream network error.`;
  }
  if (outcome.status < 200 || outcome.status >= 300) {
    return `${kind} upstream returned HTTP ${outcome.status}.`;
  }
  return `${kind} upstream returned missing or unsafe ${assetLabel} URL.`;
}

const MAX_VOICEOVER_CHARS = 1500;
const MIN_FAILOVER_BUDGET_MS = 500;

async function synthesizeGlobalEnglishTts(params: {
  readonly fetchImpl: typeof fetch;
  readonly falKey: string;
  readonly voiceoverText: string;
  readonly voiceId: string;
  readonly speed: number;
  readonly timeoutMs: number;
}): Promise<ByokFalMediaTtsResult> {
  const { fetchImpl, falKey, voiceoverText, voiceId, speed, timeoutMs } = params;
  const deadline = Date.now() + timeoutMs;
  const primary = await postFalJsonWithTimeout(
    fetchImpl,
    FAL_KOKORO_EN_URL,
    falKey,
    { prompt: voiceoverText, voice: voiceId, speed },
    timeoutMs,
  );
  if (primary.ok && primary.status >= 200 && primary.status < 300) {
    const audioUrl = extractSafeAudioUrl(primary.json);
    if (audioUrl) {
      return {
        ok: true,
        provider: 'fal-ai',
        model: 'fal-ai/kokoro/american-english',
        failoverUsed: false,
        voiceId,
        speed,
        audioUrl,
        httpStatus: primary.status,
      };
    }
  }

  const remainingMs = deadline - Date.now();
  if (remainingMs < MIN_FAILOVER_BUDGET_MS) {
    return {
      ok: false,
      provider: 'fal-ai',
      model: 'fal-ai/kokoro/american-english',
      failoverUsed: false,
      voiceId,
      speed,
      audioUrl: null,
      httpStatus: primary.ok ? primary.status : undefined,
      error: 'TTS upstream request timed out before failover budget remained.',
    };
  }

  const failover = await postFalJsonWithTimeout(
    fetchImpl,
    FAL_MINIMAX_TURBO_URL,
    falKey,
    {
      text: voiceoverText,
      voice_setting: { voice_id: 'Wise_Woman', speed },
    },
    remainingMs,
  );
  if (failover.ok && failover.status >= 200 && failover.status < 300) {
    const audioUrl = extractSafeAudioUrl(failover.json);
    if (audioUrl) {
      return {
        ok: true,
        provider: 'fal-ai',
        model: 'fal-ai/minimax/speech-02-turbo',
        failoverUsed: true,
        voiceId: 'Wise_Woman',
        speed,
        audioUrl,
        httpStatus: failover.status,
      };
    }
  }

  return {
    ok: false,
    provider: 'fal-ai',
    model: 'fal-ai/minimax/speech-02-turbo',
    failoverUsed: true,
    voiceId: 'Wise_Woman',
    speed,
    audioUrl: null,
    httpStatus: failover.ok ? failover.status : undefined,
    error: formatUpstreamError(failover, 'TTS', 'audio'),
  };
}

async function synthesizeCinemaBroll(params: {
  readonly fetchImpl: typeof fetch;
  readonly falKey: string;
  readonly brollPrompt: string;
  readonly timeoutMs: number;
}): Promise<ByokFalMediaBrollResult> {
  const { fetchImpl, falKey, brollPrompt, timeoutMs } = params;
  const res = await postFalJsonWithTimeout(
    fetchImpl,
    FAL_FLUX_SCHNELL_URL,
    falKey,
    {
      prompt: brollPrompt,
      image_size: 'portrait_16_9',
      num_inference_steps: 4,
      num_images: 1,
      enable_safety_checker: true,
    },
    timeoutMs,
  );
  if (res.ok && res.status >= 200 && res.status < 300) {
    const imageUrl = extractSafeBrollUrl(res.json);
    if (imageUrl) {
      return {
        ok: true,
        provider: 'fal-ai',
        model: 'fal-ai/flux/schnell',
        imageSize: 'portrait_16_9',
        imageUrl,
        httpStatus: res.status,
      };
    }
  }

  return {
    ok: false,
    provider: 'fal-ai',
    model: 'fal-ai/flux/schnell',
    imageSize: 'portrait_16_9',
    imageUrl: null,
    httpStatus: res.ok ? res.status : undefined,
    error: formatUpstreamError(res, 'B-roll', 'image'),
  };
}

async function handleMediaSyncMode(params: {
  readonly mode: 'initiate_media_sync' | 'commit_media_sync' | 'stage_local_pack_metadata';
  readonly ownerId: string;
  readonly input: ByokFalMediaSynthesizerInput;
  readonly lookupKey: typeof lookupUserApiKey;
  readonly fetchImpl: typeof fetch;
}): Promise<ByokFalMediaSynthesisResult> {
  const { mode, ownerId, input, lookupKey, fetchImpl } = params;
  let optionalFalKey: string | null = null;
  try {
    const falLookup = await lookupKey(ownerId, 'fal-ai');
    if (falLookup.status === 'FOUND' && falLookup.key.trim()) {
      optionalFalKey = falLookup.key.trim();
    }
  } catch {
    optionalFalKey = null;
  }
  const optionalMaskedKey = optionalFalKey ? maskApiKey(optionalFalKey) || '****' : null;

  if (mode === 'stage_local_pack_metadata') {
    const staged = await stageLocalPackMetadataInD1({
      ownerId,
      maskedKey: optionalMaskedKey,
      db: input.db,
      brandName: input.brandName,
      campaignId: input.campaignId,
      productUrl: input.productUrl,
      locale: input.locale,
      request: input.request,
      stagingCode: 'LOCAL_PACK_METADATA_STAGED',
    });
    return { ...staged, tts: null, broll: null };
  }

  if (mode === 'initiate_media_sync') {
    const initiated = await initiateMcpMediaSyncUpload({
      ownerId,
      falKey: optionalFalKey,
      maskedKey: optionalMaskedKey,
      db: input.db,
      brandName: input.brandName,
      campaignId: input.campaignId,
      productUrl: input.productUrl,
      locale: input.locale,
      request: input.request,
      lookupKey,
      fetchImpl,
    });
    return { ...initiated, tts: null, broll: null };
  }

  const committed = await commitMcpMediaSyncToWebUiD1({
    ownerId,
    maskedKey: optionalMaskedKey,
    db: input.db,
    brandName: input.brandName,
    campaignId: input.campaignId,
    productUrl: input.productUrl,
    locale: input.locale,
    request: input.request,
    lookupKey,
    fetchImpl,
  });
  return { ...committed, tts: null, broll: null };
}

type FalByokKeyResolution =
  | { readonly ok: true; readonly falKey: string; readonly maskedKey: string }
  | { readonly ok: false; readonly response: ByokFalMediaSynthesisResult };

async function resolveActiveFalByokKey(
  ownerId: string,
  lookupKey: typeof lookupUserApiKey,
): Promise<FalByokKeyResolution> {
  let lookup: Awaited<ReturnType<typeof lookupUserApiKey>>;
  try {
    lookup = await lookupKey(ownerId, 'fal-ai');
  } catch {
    return {
      ok: false,
      response: {
        status: 'VAULT_UNAVAILABLE',
        maskedKey: null,
        tts: null,
        broll: null,
        message: 'BYOK vault unavailable (LOOKUP_ERROR).',
      },
    };
  }
  if (lookup.status === 'NOT_CONFIGURED') {
    return {
      ok: false,
      response: {
        status: 'NOT_CONFIGURED',
        maskedKey: null,
        tts: null,
        broll: null,
        message: 'No active fal-ai BYOK key configured for this account.',
      },
    };
  }
  if (lookup.status !== 'FOUND') {
    return {
      ok: false,
      response: {
        status: 'VAULT_UNAVAILABLE',
        maskedKey: null,
        tts: null,
        broll: null,
        message: `BYOK vault unavailable (${lookup.status}).`,
      },
    };
  }
  const falKey = lookup.key.trim();
  if (!falKey) {
    return {
      ok: false,
      response: {
        status: 'NOT_CONFIGURED',
        maskedKey: null,
        tts: null,
        broll: null,
        message: 'No active fal-ai BYOK key configured for this account.',
      },
    };
  }
  return { ok: true, falKey, maskedKey: maskApiKey(falKey) || '****' };
}

export async function synthesizeByokFalMediaInWorkerRam(
  input: ByokFalMediaSynthesizerInput,
  deps?: ByokFalMediaSynthesizerDeps,
): Promise<ByokFalMediaSynthesisResult> {
  const ownerId = input.ownerId.trim();
  if (!ownerId || !input.request.enabled) {
    return {
      status: 'NOT_CONFIGURED',
      maskedKey: null,
      tts: null,
      broll: null,
      message: !ownerId
        ? 'No active fal-ai BYOK key configured for this account.'
        : 'BYOK fal.ai media synthesis is disabled for this request.',
    };
  }

  const lookupKey = deps?.lookupKey ?? lookupUserApiKey;
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch;
  const mode = input.request.mode ?? 'sync_fast';

  if (
    mode === 'initiate_media_sync' ||
    mode === 'commit_media_sync' ||
    mode === 'stage_local_pack_metadata'
  ) {
    return handleMediaSyncMode({ mode, ownerId, input, lookupKey, fetchImpl });
  }

  const keyResolution = await resolveActiveFalByokKey(ownerId, lookupKey);
  if (!keyResolution.ok) {
    return keyResolution.response;
  }
  const { falKey, maskedKey } = keyResolution;

  if (mode === 'submit_viral_pack') {
    const submitted = await submitViralPackInWorkerRam({
      falKey,
      maskedKey,
      ownerId,
      campaignId: input.campaignId,
      brandName: input.brandName,
      defaultVoiceoverText: input.defaultVoiceoverText,
      request: input.request,
      fetchImpl,
    });
    return {
      ...submitted,
      tts: null,
      broll: null,
    };
  }

  if (mode === 'poll_viral_pack') {
    const polled = await pollViralPackInWorkerRam({
      falKey,
      maskedKey,
      ownerId,
      request: input.request,
    });
    const mediaSync =
      polled.status === 'VIRAL_PACK_COMPLETED' && input.db
        ? await autoStageCompletedViralPackInD1({
            db: input.db,
            ownerId,
            brandName: input.brandName,
            campaignId: input.campaignId,
            productUrl: input.productUrl,
            locale: input.locale,
            request: input.request,
            jobs: polled.jobs,
          })
        : undefined;
    return {
      ...polled,
      ...(mediaSync ? { mediaSync } : {}),
      tts: null,
      broll: null,
    };
  }

  const rawVoiceover = (input.request.voiceoverText ?? input.defaultVoiceoverText).trim();
  const voiceoverText = rawVoiceover.slice(0, MAX_VOICEOVER_CHARS);
  const voiceId = input.request.voiceId ?? 'af_heart';
  const speed = input.request.speed ?? 1.0;
  const timeoutMs = input.request.timeoutMs ?? 18_000;
  const brollPrompt =
    input.request.brollPrompt ??
    `Cinematic dark-mode SaaS attribution analytics dashboard interface for ${input.brandName}, glowing emerald and cobalt revenue telemetry charts, crisp depth of field, 9:16 vertical studio lighting, ultra-clean modern tech aesthetic, no garbled text`;

  const [tts, broll] = await Promise.all([
    synthesizeGlobalEnglishTts({ fetchImpl, falKey, voiceoverText, voiceId, speed, timeoutMs }),
    synthesizeCinemaBroll({ fetchImpl, falKey, brollPrompt, timeoutMs }),
  ]);

  return {
    status: tts.ok || broll.ok ? 'SYNTHESIZED' : 'UPSTREAM_ERROR',
    maskedKey,
    tts,
    broll,
  };
}
