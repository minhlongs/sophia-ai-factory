/** Documented MuAPI video payloads and server-only, fail-closed spending gate. */
import type { MediaGenerationRequest, MuApiFunding } from './muapi-media-types';

/** Supplied by trusted server policy code, NEVER populated from an HTTP body.
 * Must reserve an authoritative upper-bound quote against an atomic spending cap
 * for this exact request/tenant/key before returning. No production issuer exists yet.
 */
export type MuApiSpendAuthorizer = (
  request: Readonly<MediaGenerationRequest>,
  funding: Readonly<MuApiFunding>,
) => Promise<{ estimatedUpperBoundUsd: number; reservedCapUsd: number; expiresAt: number } | null>;

export function buildVideoSubmission(request: MediaGenerationRequest): {
  endpoint: string; body: Record<string, unknown>;
} | null {
  if (request.type !== 'video' || !request.prompt?.trim() || request.prompt.length > 5000) return null;
  // Image-to-video requires a separate documented endpoint, not an image_url on T2V.
  if (request.imageUrl || request.negativePrompt || request.style) return null;
  const aspect = request.aspectRatio ?? '16:9';
  const body: Record<string, unknown> = { prompt: request.prompt, aspect_ratio: aspect };
  switch (request.model) {
    case 'kling-3.0': {
      const duration = request.duration ?? 5;
      if (!['1:1', '16:9', '9:16'].includes(aspect) || !Number.isInteger(duration) || duration < 3 || duration > 15) return null;
      return { endpoint: 'kling-v3.0-standard-text-to-video', body: { ...body, duration, generate_audio: true } };
    }
    case 'seedance-2.0': {
      const duration = request.duration ?? 5;
      if (request.prompt.length > 4000 || !['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspect)
        || !Number.isInteger(duration) || duration < 4 || duration > 15) return null;
      return { endpoint: 'seedance-2-text-to-video', body: { ...body, duration, resolution: '720p', high_bitrate: false } };
    }
    case 'veo3':
      if (!['16:9', '9:16'].includes(aspect) || request.duration !== undefined) return null;
      return { endpoint: 'veo3-text-to-video', body };
    case 'seedance': {
      const duration = request.duration ?? 5;
      if (!['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'].includes(aspect)
        || !Number.isInteger(duration) || duration < 3 || duration > 12) return null;
      return { endpoint: 'seedance-pro-t2v', body: { ...body, duration, resolution: '480p' } };
    }
    case 'kling': {
      const duration = request.duration ?? 5;
      if (!['1:1', '16:9', '9:16'].includes(aspect) || ![5, 10].includes(duration)) return null;
      return { endpoint: 'kling-v2.1-master-t2v', body: { ...body, duration } };
    }
    default: return null;
  }
}

export async function checkMuApiSpend(
  request: MediaGenerationRequest, funding: MuApiFunding, authorize?: MuApiSpendAuthorizer,
): Promise<'COST_AUTHORIZATION_REQUIRED' | 'COST_LIMIT_EXCEEDED' | null> {
  // Neither BYOK ownership, account balance, MCU quota nor a client price is a spend grant.
  if (!authorize) return 'COST_AUTHORIZATION_REQUIRED';
  try {
    const grant = await authorize(request, funding);
    if (!grant || !Number.isFinite(grant.estimatedUpperBoundUsd) || grant.estimatedUpperBoundUsd <= 0
      || !Number.isFinite(grant.reservedCapUsd) || grant.reservedCapUsd <= 0
      || !Number.isFinite(grant.expiresAt) || grant.expiresAt <= Date.now()) return 'COST_AUTHORIZATION_REQUIRED';
    return grant.estimatedUpperBoundUsd > grant.reservedCapUsd ? 'COST_LIMIT_EXCEEDED' : null;
  } catch {
    return 'COST_AUTHORIZATION_REQUIRED';
  }
}
