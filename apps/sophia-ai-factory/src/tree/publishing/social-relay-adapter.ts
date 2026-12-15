/**
 * BYOK Social Relay Adapter (Upload-Post & Late API).
 * No-Tech BYOK Doctrine: uses customer-supplied API key only; never falls back to operator keys.
 * Layer: tree/publishing (imports seed only).
 * @module tree/publishing/social-relay-adapter
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export type SocialRelayProvider = 'upload_post' | 'late';
export type SocialRelayPlatform = 'youtube' | 'tiktok' | 'instagram';

export const SOCIAL_RELAY_PROVIDER_KEY = 'social_relay' as const;
export const SOCIAL_RELAY_TIMEOUT_MS = 30_000;

export const SOCIAL_RELAY_ENDPOINTS: Readonly<Record<SocialRelayProvider, string>> = {
  upload_post: 'https://api.upload-post.com/api/upload_videos',
  late: 'https://getlate.dev/api/v1/posts',
};

export interface SocialRelayConfig {
  readonly provider: SocialRelayProvider;
  readonly apiKey: string;
  readonly profileId?: string;
}

export interface SocialRelayPublishInput {
  readonly config: SocialRelayConfig;
  readonly platform: SocialRelayPlatform;
  readonly videoUrl: string;
  readonly title: string;
  readonly caption: string;
  readonly scheduledAt?: string;
}

export interface SocialRelayPublishResult {
  readonly success: boolean;
  readonly postId?: string;
  readonly postUrl?: string;
  readonly provider: SocialRelayProvider;
  readonly platform: SocialRelayPlatform;
  readonly error?: string;
}

interface UpstreamRelayJson {
  readonly id?: string;
  readonly post_id?: string;
  readonly request_id?: string;
  readonly url?: string;
  readonly post_url?: string;
  readonly post?: { readonly _id?: string; readonly id?: string; readonly url?: string };
}

export function isSocialRelayProvider(value: unknown): value is SocialRelayProvider {
  return value === 'upload_post' || value === 'late';
}

export function serializeSocialRelayConfig(config: SocialRelayConfig): string {
  return JSON.stringify({
    provider: config.provider,
    apiKey: config.apiKey.trim(),
    ...(config.profileId?.trim() ? { profileId: config.profileId.trim() } : {}),
  });
}

export function parseSocialRelayConfig(raw: string): SocialRelayConfig | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!isSocialRelayProvider(parsed.provider)) return null;
    if (typeof parsed.apiKey !== 'string' || !parsed.apiKey.trim()) return null;
    const profileId =
      typeof parsed.profileId === 'string' && parsed.profileId.trim()
        ? parsed.profileId.trim()
        : undefined;
    return { provider: parsed.provider, apiKey: parsed.apiKey.trim(), ...(profileId ? { profileId } : {}) };
  } catch {
    return null;
  }
}

function buildRelayRequest(input: SocialRelayPublishInput): {
  endpoint: string;
  headers: Record<string, string>;
  body: string;
} {
  const { provider, apiKey, profileId } = input.config;
  const trimmedKey = apiKey.trim();
  const endpoint = SOCIAL_RELAY_ENDPOINTS[provider];

  if (provider === 'upload_post') {
    return {
      endpoint,
      headers: { Authorization: `Apikey ${trimmedKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        video: input.videoUrl,
        title: input.title,
        description: input.caption,
        platform: [input.platform],
        ...(profileId ? { user: profileId } : {}),
        ...(input.scheduledAt ? { scheduled_date: input.scheduledAt } : {}),
      }),
    };
  }

  return {
    endpoint,
    headers: { Authorization: `Bearer ${trimmedKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: input.caption,
      title: input.title,
      mediaItems: [{ type: 'video', url: input.videoUrl }],
      platforms: [{ platform: input.platform, ...(profileId ? { accountId: profileId } : {}) }],
      ...(input.scheduledAt ? { scheduledFor: input.scheduledAt } : {}),
    }),
  };
}

function extractRelayMetadata(data: UpstreamRelayJson): { postId?: string; postUrl?: string } {
  const postId = data.id ?? data.post_id ?? data.request_id ?? data.post?._id ?? data.post?.id;
  const postUrl = data.url ?? data.post_url ?? data.post?.url;
  return { ...(postId ? { postId } : {}), ...(postUrl ? { postUrl } : {}) };
}

function failResult(
  provider: SocialRelayProvider,
  platform: SocialRelayPlatform,
  error: string,
): SocialRelayPublishResult {
  return { success: false, provider, platform, error };
}

export async function publishViaSocialRelay(
  input: SocialRelayPublishInput,
): Promise<SocialRelayPublishResult> {
  const { provider, apiKey } = input.config;
  if (!apiKey || !apiKey.trim()) {
    return failResult(
      provider,
      input.platform,
      'SOCIAL_RELAY_KEY_MISSING: Configure your own Upload-Post or Late API key in Setup Wizard.',
    );
  }

  try {
    assertSafePublicHttpsUrl(input.videoUrl);
  } catch (err) {
    return failResult(provider, input.platform, err instanceof Error ? err.message : 'Invalid video URL');
  }

  if (!shouldAllowRequest(SOCIAL_RELAY_PROVIDER_KEY)) {
    return failResult(provider, input.platform, 'Circuit breaker open for social_relay');
  }

  const req = buildRelayRequest(input);
  try {
    const res = await fetchRejectRedirects(req.endpoint, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      signal: AbortSignal.timeout(SOCIAL_RELAY_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      recordFailure(SOCIAL_RELAY_PROVIDER_KEY, classifyHttpStatus(res.status));
      return failResult(
        provider,
        input.platform,
        `Social relay (${provider}) failed: HTTP ${res.status}${errText ? ` ${errText.slice(0, 200)}` : ''}`,
      );
    }

    const payload = (await res.json().catch(() => ({}))) as UpstreamRelayJson;
    const { postId, postUrl } = extractRelayMetadata(payload);
    recordSuccess(SOCIAL_RELAY_PROVIDER_KEY);
    return { success: true, ...(postId ? { postId } : {}), ...(postUrl ? { postUrl } : {}), provider, platform: input.platform };
  } catch (err) {
    recordFailure(SOCIAL_RELAY_PROVIDER_KEY, classifyError(err));
    return failResult(provider, input.platform, err instanceof Error ? err.message : 'Social relay request failed');
  }
}
