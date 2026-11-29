/**
 * Secure Fixture-Only Provider Egress Resolver for YouTube & Facebook.
 *
 * Enforces fail-closed loopback-only fixture routing with a multi-lock
 * production kill-gate so production Workers never redirect uploads or
 * credentials to non-canonical hosts.
 *
 * @module tree/publishing/provider-fixture-egress
 */

import { NonRetriableError } from 'inngest';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export type FixtureEgressProvider = 'youtube' | 'facebook';

export interface YouTubeProviderEgress {
  readonly mode: 'production' | 'fixture';
  readonly provider: 'youtube';
  readonly fixtureOrigin?: string;
  readonly videosUrl: string;
  readonly uploadInitUrl: string;
  readonly tokenUrl: string;
}

export interface FacebookProviderEgress {
  readonly mode: 'production' | 'fixture';
  readonly provider: 'facebook';
  readonly fixtureOrigin?: string;
  readonly graphBaseUrl: string;
  readonly reelsGraphBaseUrl: string;
  readonly tokenUrl: string;
}

export type ProviderEgress = YouTubeProviderEgress | FacebookProviderEgress;

const BLOCKED_ENVIRONMENTS = new Set(['production', 'staging', 'pilot']);
const LOOPBACK_APP_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);
const PROD_YOUTUBE_UPLOAD_HOSTS = new Set(['www.googleapis.com', 'upload.youtube.com', 'upload.googleapis.com']);
const PROD_FACEBOOK_UPLOAD_HOSTS = new Set([
  'rupload.facebook.com',
  'graph-video.facebook.com',
  'graph.facebook.com',
]);

function extractStringEntries(source: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!source || typeof source !== 'object') return out;
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (typeof value === 'string') {
      out[key] = value;
    }
  }
  return out;
}

function readMergedRuntimeEnv(): Record<string, string> {
  const merged: Record<string, string> = {};

  if (typeof process !== 'undefined' && process.env) {
    Object.assign(merged, extractStringEntries(process.env));
  }

  try {
    const g = globalThis as unknown as Record<string, unknown>;
    Object.assign(merged, extractStringEntries(g.__env));
    Object.assign(merged, extractStringEntries(g.__env__));

    const symCtx = (globalThis as Record<symbol, { env?: unknown }>)[
      Symbol.for('__cloudflare-context__')
    ];
    if (symCtx?.env) {
      Object.assign(merged, extractStringEntries(symCtx.env));
    }
  } catch {
    // Ignore global runtime inspection errors
  }

  try {
    const cfCtx = getCloudflareContext();
    if (cfCtx?.env) {
      Object.assign(merged, extractStringEntries(cfCtx.env));
    }
  } catch {
    // Outside Cloudflare Workers / OpenNext request context
  }

  return merged;
}

function isLoopbackAppUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return LOOPBACK_APP_HOSTNAMES.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function assertNotProductionEnvironment(env: Record<string, string>): void {
  const environment = (env.ENVIRONMENT ?? '').trim().toLowerCase();
  if (BLOCKED_ENVIRONMENTS.has(environment)) {
    throw new NonRetriableError(
      `PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: ENVIRONMENT=${environment}`,
    );
  }

  if (
    Boolean(env.COMMIT_SHA?.trim()) ||
    Boolean(env.DEPLOYED_AT?.trim()) ||
    env.OPEN_NEXT_DEPLOY === 'true' ||
    env.CF_PAGES === '1'
  ) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: deployment metadata detected',
    );
  }

  const isVitest =
    (typeof process !== 'undefined' && process.env?.VITEST === 'true') ||
    (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test');

  const appUrl = env.APP_URL?.trim() ?? '';
  const betterAuthUrl = env.BETTER_AUTH_URL?.trim() ?? '';

  if (appUrl && !isLoopbackAppUrl(appUrl)) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: APP_URL is not loopback',
    );
  }
  if (betterAuthUrl && !isLoopbackAppUrl(betterAuthUrl)) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: BETTER_AUTH_URL is not loopback',
    );
  }

  if (!isVitest) {
    if (!appUrl || !betterAuthUrl) {
      throw new NonRetriableError(
        'PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: APP_URL and BETTER_AUTH_URL must be loopback outside tests',
      );
    }
  }
}

/**
 * Validates and normalizes a loopback-only HTTP fixture origin.
 * Only `http://127.0.0.1:<port>` and `http://[::1]:<port>` with
 * explicit port 1024..65535 and no credentials/query/hash are allowed.
 */
export function parseLoopbackFixtureOrigin(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture base URL is not a valid URL',
    );
  }

  if (parsed.protocol !== 'http:') {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture base URL must use http:',
    );
  }

  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== '[::1]') {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture hostname must be 127.0.0.1 or [::1]',
    );
  }

  if (!parsed.port || !/^\d+$/.test(parsed.port)) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture base URL must specify an explicit port',
    );
  }

  const portNum = Number.parseInt(parsed.port, 10);
  if (!Number.isFinite(portNum) || portNum < 1024 || portNum > 65535) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture port must be between 1024 and 65535',
    );
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture base URL must not contain credentials',
    );
  }

  if (parsed.search !== '' || parsed.hash !== '') {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: fixture base URL must not contain query or hash',
    );
  }

  return parsed.origin;
}

export function resolveProviderEgress(provider: 'youtube'): YouTubeProviderEgress;
export function resolveProviderEgress(provider: 'facebook'): FacebookProviderEgress;
export function resolveProviderEgress(provider: FixtureEgressProvider): ProviderEgress;
export function resolveProviderEgress(provider: FixtureEgressProvider): ProviderEgress {
  const env = readMergedRuntimeEnv();
  const modeRaw = (env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE ?? '').trim();
  const ytBaseRaw = (env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL ?? '').trim();
  const fbBaseRaw = (env.SOPHIA_FACEBOOK_FIXTURE_BASE_URL ?? '').trim();

  // Zero production impact when all 3 fixture env vars are unset/empty
  if (!modeRaw && !ytBaseRaw && !fbBaseRaw) {
    if (provider === 'youtube') {
      return {
        mode: 'production',
        provider: 'youtube',
        videosUrl: 'https://www.googleapis.com/youtube/v3/videos',
        uploadInitUrl:
          'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        tokenUrl: 'https://oauth2.googleapis.com/token',
      };
    }
    return {
      mode: 'production',
      provider: 'facebook',
      graphBaseUrl: 'https://graph.facebook.com/v21.0',
      reelsGraphBaseUrl: 'https://graph.facebook.com/v19.0',
      tokenUrl: 'https://graph.facebook.com/v19.0/oauth/access_token',
    };
  }

  // Fail-closed on partial or invalid fixture config
  if (modeRaw !== 'loopback_only') {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_CONFIG_INVALID: SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE must equal loopback_only',
    );
  }

  const targetBaseRaw = provider === 'youtube' ? ytBaseRaw : fbBaseRaw;
  if (!targetBaseRaw) {
    throw new NonRetriableError(
      `PROVIDER_FIXTURE_CONFIG_INVALID: missing fixture base URL for ${provider}`,
    );
  }

  // Multi-lock production kill-gate
  assertNotProductionEnvironment(env);

  const fixtureOrigin = parseLoopbackFixtureOrigin(targetBaseRaw);

  if (provider === 'youtube') {
    return {
      mode: 'fixture',
      provider: 'youtube',
      fixtureOrigin,
      videosUrl: `${fixtureOrigin}/youtube/v3/videos`,
      uploadInitUrl: `${fixtureOrigin}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`,
      tokenUrl: `${fixtureOrigin}/oauth2/token`,
    };
  }

  return {
    mode: 'fixture',
    provider: 'facebook',
    fixtureOrigin,
    graphBaseUrl: `${fixtureOrigin}/v21.0`,
    reelsGraphBaseUrl: `${fixtureOrigin}/v19.0`,
    tokenUrl: `${fixtureOrigin}/v19.0/oauth/access_token`,
  };
}

/**
 * Validates resumable upload session URLs (`Location` / `upload_url`) before
 * sending private media bytes or bearer tokens.
 */
export function assertValidUploadSessionUrl(
  sessionUrl: string,
  provider: FixtureEgressProvider,
  egress: ProviderEgress,
): string {
  let parsed: URL;
  try {
    parsed = new URL(sessionUrl);
  } catch {
    throw new NonRetriableError('UPLOAD_SESSION_ORIGIN_MISMATCH: invalid upload session URL');
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new NonRetriableError(
      'UPLOAD_SESSION_ORIGIN_MISMATCH: upload session URL must not contain credentials',
    );
  }

  if (egress.mode === 'fixture') {
    if (!egress.fixtureOrigin || parsed.origin !== egress.fixtureOrigin) {
      throw new NonRetriableError(
        `UPLOAD_SESSION_ORIGIN_MISMATCH: expected fixture origin ${egress.fixtureOrigin ?? 'unset'}, got ${parsed.origin}`,
      );
    }
    return parsed.toString();
  }

  if (parsed.protocol !== 'https:') {
    throw new NonRetriableError(
      'UPLOAD_SESSION_ORIGIN_MISMATCH: production upload session URL must use https:',
    );
  }

  const allowedHosts =
    provider === 'youtube' ? PROD_YOUTUBE_UPLOAD_HOSTS : PROD_FACEBOOK_UPLOAD_HOSTS;
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    throw new NonRetriableError(
      `UPLOAD_SESSION_ORIGIN_MISMATCH: untrusted ${provider} upload host ${parsed.hostname}`,
    );
  }

  return parsed.toString();
}
