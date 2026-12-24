/**
 * BYOK Social Relay Adapter (Upload-Post, Late API, Postiz, Custom HMAC Webhook).
 * No-Tech BYOK Doctrine: uses customer-supplied credentials only; never falls back to operator keys.
 * Zero-Bandwidth: passes `videoUrl` as a ~2 KB JSON reference so external relays fetch media directly.
 * Layer: tree/publishing (imports seed only).
 * @module tree/publishing/social-relay-adapter
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export type SocialRelayProvider = 'upload_post' | 'late' | 'postiz' | 'custom_webhook';
export type SocialRelayPlatform = 'youtube' | 'tiktok' | 'instagram';

export const SOCIAL_RELAY_PROVIDER_KEY = 'social_relay' as const;
export const SOCIAL_RELAY_TIMEOUT_MS = 30_000;
export const DEFAULT_POSTIZ_ENDPOINT = 'https://api.postiz.com/public/v1/posts';

export const SOCIAL_RELAY_ENDPOINTS: Readonly<Record<'upload_post' | 'late' | 'postiz', string>> = {
  upload_post: 'https://api.upload-post.com/api/upload_videos',
  late: 'https://getlate.dev/api/v1/posts',
  postiz: DEFAULT_POSTIZ_ENDPOINT,
};

export interface SocialRelayConfig {
  readonly provider: SocialRelayProvider;
  readonly apiKey: string;
  readonly profileId?: string;
  readonly endpointBaseUrl?: string;
  readonly webhookUrl?: string;
  readonly signingSecret?: string;
}

export interface SocialRelayPublishInput {
  readonly config: SocialRelayConfig;
  readonly platform: SocialRelayPlatform;
  readonly videoUrl: string;
  readonly title: string;
  readonly caption: string;
  readonly scheduledAt?: string;
  readonly isAigc?: boolean;
  readonly shareToFeed?: boolean;
  readonly hashtags?: readonly string[];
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

const textEncoder = new TextEncoder();

export function isSocialRelayProvider(value: unknown): value is SocialRelayProvider {
  return (
    value === 'upload_post' ||
    value === 'late' ||
    value === 'postiz' ||
    value === 'custom_webhook'
  );
}

function readOptionalTrimmed(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

export function serializeSocialRelayConfig(config: SocialRelayConfig): string {
  return JSON.stringify({
    provider: config.provider,
    apiKey: config.apiKey.trim(),
    ...(config.profileId?.trim() ? { profileId: config.profileId.trim() } : {}),
    ...(config.endpointBaseUrl?.trim() ? { endpointBaseUrl: config.endpointBaseUrl.trim() } : {}),
    ...(config.webhookUrl?.trim() ? { webhookUrl: config.webhookUrl.trim() } : {}),
    ...(config.signingSecret?.trim() ? { signingSecret: config.signingSecret.trim() } : {}),
  });
}

export function parseSocialRelayConfig(raw: string): SocialRelayConfig | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!isSocialRelayProvider(parsed.provider)) return null;
    const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    const profileId = readOptionalTrimmed(parsed.profileId);
    const endpointBaseUrl = readOptionalTrimmed(parsed.endpointBaseUrl);
    const webhookUrl = readOptionalTrimmed(parsed.webhookUrl);
    const signingSecret = readOptionalTrimmed(parsed.signingSecret);

    if (parsed.provider === 'custom_webhook') {
      if (!webhookUrl) return null;
      assertSafePublicHttpsUrl(webhookUrl);
      return {
        provider: 'custom_webhook',
        apiKey,
        webhookUrl,
        ...(signingSecret ? { signingSecret } : {}),
        ...(profileId ? { profileId } : {}),
      };
    }

    if (!apiKey) return null;
    if (parsed.provider === 'postiz' && endpointBaseUrl) {
      assertSafePublicHttpsUrl(endpointBaseUrl);
    }

    return {
      provider: parsed.provider,
      apiKey,
      ...(profileId ? { profileId } : {}),
      ...(endpointBaseUrl ? { endpointBaseUrl } : {}),
    };
  } catch {
    return null;
  }
}

export async function signWebhookPayloadHmacSha256(
  secret: string,
  payload: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  const bytes = new Uint8Array(sig);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i]!.toString(16).padStart(2, '0');
  }
  return `sha256=${hex}`;
}

type RelayHttpRequest = {
  endpoint: string;
  headers: Record<string, string>;
  body: string;
};

function buildSnakeCaseViralFlags(input: SocialRelayPublishInput): Record<string, unknown> {
  return {
    ...(typeof input.isAigc === 'boolean' ? { is_aigc: input.isAigc } : {}),
    ...(typeof input.shareToFeed === 'boolean' ? { share_to_feed: input.shareToFeed } : {}),
    ...(input.hashtags && input.hashtags.length > 0 ? { hashtags: [...input.hashtags] } : {}),
  };
}

function buildPostizRequest(input: SocialRelayPublishInput): RelayHttpRequest {
  const { apiKey, profileId, endpointBaseUrl } = input.config;
  const endpoint = endpointBaseUrl
    ? assertSafePublicHttpsUrl(endpointBaseUrl).toString()
    : DEFAULT_POSTIZ_ENDPOINT;
  return {
    endpoint,
    headers: { Authorization: apiKey.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: input.scheduledAt ? 'schedule' : 'now',
      ...(input.scheduledAt ? { date: input.scheduledAt } : {}),
      posts: [
        {
          ...(profileId ? { integration: { id: profileId } } : {}),
          value: [
            {
              content: input.caption,
              title: input.title,
              image: [{ path: input.videoUrl, type: 'video' }],
            },
          ],
          settings: {
            __type: input.platform,
            title: input.title,
            ...buildSnakeCaseViralFlags(input),
          },
        },
      ],
    }),
  };
}

function buildUploadPostRequest(input: SocialRelayPublishInput): RelayHttpRequest {
  const { apiKey, profileId } = input.config;
  return {
    endpoint: SOCIAL_RELAY_ENDPOINTS.upload_post,
    headers: { Authorization: `Apikey ${apiKey.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      video: input.videoUrl,
      title: input.title,
      description: input.caption,
      platform: [input.platform],
      ...(profileId ? { user: profileId } : {}),
      ...(input.scheduledAt ? { scheduled_date: input.scheduledAt } : {}),
      ...buildSnakeCaseViralFlags(input),
    }),
  };
}

function buildLateRequest(input: SocialRelayPublishInput): RelayHttpRequest {
  const { apiKey, profileId } = input.config;
  const platformSpecificData = {
    ...(typeof input.isAigc === 'boolean' ? { isAigc: input.isAigc } : {}),
    ...(typeof input.shareToFeed === 'boolean' ? { shareToFeed: input.shareToFeed } : {}),
  };
  const hasPlatformFlags = Object.keys(platformSpecificData).length > 0;
  return {
    endpoint: SOCIAL_RELAY_ENDPOINTS.late,
    headers: { Authorization: `Bearer ${apiKey.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: input.caption,
      title: input.title,
      mediaItems: [{ type: 'video', url: input.videoUrl }],
      platforms: [
        {
          platform: input.platform,
          ...(profileId ? { accountId: profileId } : {}),
          ...(hasPlatformFlags ? { platformSpecificData } : {}),
        },
      ],
      ...(input.scheduledAt ? { scheduledFor: input.scheduledAt } : {}),
      ...(input.hashtags && input.hashtags.length > 0 ? { tags: [...input.hashtags] } : {}),
    }),
  };
}

async function buildCustomWebhookRequest(input: SocialRelayPublishInput): Promise<RelayHttpRequest> {
  const { apiKey, webhookUrl, signingSecret } = input.config;
  if (!webhookUrl) {
    throw new Error('SOCIAL_RELAY_WEBHOOK_URL_MISSING');
  }
  const endpoint = assertSafePublicHttpsUrl(webhookUrl).toString();
  const body = JSON.stringify({
    event: 'video.ready_to_publish',
    videoUrl: input.videoUrl,
    title: input.title,
    caption: input.caption,
    platform: input.platform,
    ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
    ...(typeof input.isAigc === 'boolean' ? { isAigc: input.isAigc } : {}),
    ...(typeof input.shareToFeed === 'boolean' ? { shareToFeed: input.shareToFeed } : {}),
    ...(input.hashtags && input.hashtags.length > 0 ? { hashtags: [...input.hashtags] } : {}),
  });
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  if (signingSecret?.trim()) {
    headers['X-Sophia-Signature'] = await signWebhookPayloadHmacSha256(signingSecret.trim(), body);
  }
  return { endpoint, headers, body };
}

async function buildRelayRequest(input: SocialRelayPublishInput): Promise<RelayHttpRequest> {
  const { provider } = input.config;
  if (provider === 'upload_post') return buildUploadPostRequest(input);
  if (provider === 'postiz') return buildPostizRequest(input);
  if (provider === 'custom_webhook') return buildCustomWebhookRequest(input);
  return buildLateRequest(input);
}

function validateRelayConfigInput(input: SocialRelayPublishInput): string | null {
  const { provider, apiKey, webhookUrl } = input.config;
  if (provider === 'custom_webhook') {
    return webhookUrl?.trim()
      ? null
      : 'SOCIAL_RELAY_WEBHOOK_URL_MISSING: Configure a public HTTPS webhookUrl in Setup Wizard.';
  }
  return apiKey?.trim()
    ? null
    : 'SOCIAL_RELAY_KEY_MISSING: Configure your own Upload-Post, Late, or Postiz API key in Setup Wizard.';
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

async function executeRelayHttpRequest(
  provider: SocialRelayProvider,
  platform: SocialRelayPlatform,
  req: RelayHttpRequest,
): Promise<SocialRelayPublishResult> {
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
        platform,
        `Social relay (${provider}) failed: HTTP ${res.status}${errText ? ` ${errText.slice(0, 200)}` : ''}`,
      );
    }

    const payload = (await res.json().catch(() => ({}))) as UpstreamRelayJson;
    const { postId, postUrl } = extractRelayMetadata(payload);
    recordSuccess(SOCIAL_RELAY_PROVIDER_KEY);
    return {
      success: true,
      ...(postId ? { postId } : {}),
      ...(postUrl ? { postUrl } : {}),
      provider,
      platform,
    };
  } catch (err) {
    recordFailure(SOCIAL_RELAY_PROVIDER_KEY, classifyError(err));
    return failResult(provider, platform, err instanceof Error ? err.message : 'Social relay request failed');
  }
}

export async function publishViaSocialRelay(
  input: SocialRelayPublishInput,
): Promise<SocialRelayPublishResult> {
  const { provider } = input.config;
  const configError = validateRelayConfigInput(input);
  if (configError) {
    return failResult(provider, input.platform, configError);
  }

  try {
    assertSafePublicHttpsUrl(input.videoUrl);
  } catch (err) {
    return failResult(provider, input.platform, err instanceof Error ? err.message : 'Invalid video URL');
  }

  if (!shouldAllowRequest(SOCIAL_RELAY_PROVIDER_KEY)) {
    return failResult(provider, input.platform, 'Circuit breaker open for social_relay');
  }

  let req: RelayHttpRequest;
  try {
    req = await buildRelayRequest(input);
  } catch (err) {
    return failResult(provider, input.platform, err instanceof Error ? err.message : 'Invalid relay endpoint');
  }

  return executeRelayHttpRequest(provider, input.platform, req);
}
