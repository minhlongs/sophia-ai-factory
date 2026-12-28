/**
 * Same-Source Endpoint Trust Lock & Cross-Origin Credential-Stripping Redirect Guard
 *
 * Clean-room MIT port adapted from:
 * - mrgoonie/multix-cli@c3048e48 (v1.45.0, MIT License),
 *   `src/core/env-loader.ts` & `src/core/redirect-fetch.ts`
 *
 * Security invariants:
 * 1. An external env URL override (`ZAI_SOPHIA_MCP_URL`) is trusted ONLY if the active
 *    credential (`ZAI_SOPHIA_API_KEY`) came from that exact same env source — preventing
 *    a cloned repo's `.envrc` or shell env from exfiltrating `~/.zai/.env` credentials.
 * 2. Manual hop-by-hop redirect follower (Cloudflare Workers compatible: `redirect: 'manual'`)
 *    blocks `https: -> http:` downgrades and strips `Authorization`, `Cookie`,
 *    `Proxy-Authorization`, and custom `*api-key*`/`*token*`/`*secret*`/`*signature*` headers
 *    on every cross-origin redirect hop.
 *
 * Layer: seed/security (zero tree/forest/land imports)
 * @module seed/security/fetch-strip-cross-origin-credentials
 */

const PRIVATE_OR_LOOPBACK_HOST_RE =
  /^(localhost|0\.|10\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|\[(::|::1|::ffff:|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:))/i;

const EXPLICIT_CREDENTIAL_HEADER_RE =
  /^(authorization|cookie|proxy-authorization|x-api-key|x-goog-api-key|api-key|x-auth-token)$/i;

const FUZZY_CREDENTIAL_HEADER_RE = /(?:api[-_]?key|secret|token|signature)/i;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export type CredentialSource = 'env' | 'file' | 'none';

export interface ResolveTrustedEndpointInput {
  readonly envKey?: string;
  readonly fileKey?: string;
  readonly envUrl?: string;
  readonly fileUrl?: string;
  readonly defaultUrl: string;
  readonly allowLocalhostForTest?: boolean;
}

export interface ResolveTrustedEndpointResult {
  readonly url: string;
  readonly apiKeySource: CredentialSource;
  readonly urlSource: 'env' | 'file' | 'default';
  readonly overrideRejected: boolean;
  readonly reason?: 'CROSS_SOURCE_URL_OVERRIDE_BLOCKED' | 'UNTRUSTED_ENDPOINT_URL';
}

function isLocalhostHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]';
}

function parseValidatedEndpointUrl(rawUrl: string, allowLocalhostForTest: boolean): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (!host || host.startsWith('.') || host.endsWith('.')) return null;

  if (parsed.protocol === 'https:') {
    if (!allowLocalhostForTest && PRIVATE_OR_LOOPBACK_HOST_RE.test(host)) {
      return null;
    }
    return parsed;
  }

  if (parsed.protocol === 'http:' && allowLocalhostForTest && isLocalhostHost(host)) {
    return parsed;
  }

  return null;
}

function resolveEnvOverrideResult(params: {
  readonly cleanEnvUrl: string;
  readonly allowLocalhost: boolean;
  readonly apiKeySource: CredentialSource;
  readonly safeFallbackUrl: string;
  readonly fallbackSource: 'file' | 'default';
  readonly trustedOrigin: string | undefined;
}): ResolveTrustedEndpointResult {
  const parsedEnv = parseValidatedEndpointUrl(params.cleanEnvUrl, params.allowLocalhost);
  if (!parsedEnv) {
    return {
      url: params.safeFallbackUrl,
      apiKeySource: params.apiKeySource,
      urlSource: params.fallbackSource,
      overrideRejected: true,
      reason: 'UNTRUSTED_ENDPOINT_URL',
    };
  }

  if (params.apiKeySource === 'file' && parsedEnv.origin !== params.trustedOrigin) {
    return {
      url: params.safeFallbackUrl,
      apiKeySource: params.apiKeySource,
      urlSource: params.fallbackSource,
      overrideRejected: true,
      reason: 'CROSS_SOURCE_URL_OVERRIDE_BLOCKED',
    };
  }

  return {
    url: parsedEnv.toString(),
    apiKeySource: params.apiKeySource,
    urlSource: 'env',
    overrideRejected: false,
  };
}

/**
 * Resolves the trusted endpoint URL using same-source key-origin trust locking.
 * Rejects `envUrl` when `apiKey` came from `fileKey` (`~/.zai/.env`) and `envUrl`
 * points to a different origin than `fileUrl || defaultUrl`.
 */
export function resolveTrustedSameSourceEndpoint(
  input: ResolveTrustedEndpointInput,
): ResolveTrustedEndpointResult {
  const allowLocalhost = input.allowLocalhostForTest === true;
  const apiKeySource: CredentialSource = input.envKey?.trim()
    ? 'env'
    : input.fileKey?.trim()
      ? 'file'
      : 'none';

  const cleanEnvUrl = input.envUrl?.trim() || '';
  const cleanFileUrl = input.fileUrl?.trim() || '';
  const cleanDefaultUrl = input.defaultUrl.trim();

  const fileOrDefaultParsed = parseValidatedEndpointUrl(cleanFileUrl || cleanDefaultUrl, allowLocalhost);
  const safeFallbackUrl = fileOrDefaultParsed?.toString() ?? cleanDefaultUrl;
  const fallbackSource: 'file' | 'default' = cleanFileUrl && fileOrDefaultParsed ? 'file' : 'default';

  if (cleanEnvUrl) {
    return resolveEnvOverrideResult({
      cleanEnvUrl,
      allowLocalhost,
      apiKeySource,
      safeFallbackUrl,
      fallbackSource,
      trustedOrigin: fileOrDefaultParsed?.origin,
    });
  }

  if (cleanFileUrl) {
    const parsedFile = parseValidatedEndpointUrl(cleanFileUrl, allowLocalhost);
    if (!parsedFile) {
      return {
        url: cleanDefaultUrl,
        apiKeySource,
        urlSource: 'default',
        overrideRejected: true,
        reason: 'UNTRUSTED_ENDPOINT_URL',
      };
    }
    return { url: parsedFile.toString(), apiKeySource, urlSource: 'file', overrideRejected: false };
  }

  return { url: cleanDefaultUrl, apiKeySource, urlSource: 'default', overrideRejected: false };
}

/**
 * Strips `Authorization`, `Cookie`, `Proxy-Authorization`, and custom credential headers
 * (`X-Api-Key`, `X-Goog-Api-Key`, `*api-key*`, `*token*`, `*secret*`, `*signature*`)
 * whenever `toUrl` crosses an origin boundary relative to `fromUrl`.
 */
export function stripSensitiveHeadersForCrossOrigin(
  headers: HeadersInit | undefined,
  fromUrl: string,
  toUrl: string,
): Headers {
  const nextHeaders = new Headers(headers);
  let fromOrigin: string;
  let toOrigin: string;
  try {
    fromOrigin = new URL(fromUrl).origin;
    toOrigin = new URL(toUrl).origin;
  } catch {
    fromOrigin = '';
    toOrigin = 'invalid';
  }

  if (fromOrigin !== toOrigin) {
    for (const key of [...nextHeaders.keys()]) {
      if (EXPLICIT_CREDENTIAL_HEADER_RE.test(key) || FUZZY_CREDENTIAL_HEADER_RE.test(key)) {
        nextHeaders.delete(key);
      }
    }
  }

  return nextHeaders;
}

export interface FetchFollowingRedirectsSafeOptions {
  readonly maxHops?: number;
  readonly allowCrossOrigin?: boolean;
  readonly validateHopUrl?: (nextUrl: string, currentUrl: string) => void;
  readonly fetchImpl?: typeof fetch;
}

function resolveValidatedRedirectHop(params: {
  readonly currentUrl: string;
  readonly location: string;
  readonly allowCrossOrigin: boolean;
  readonly validateHopUrl?: (nextUrl: string, currentUrl: string) => void;
}): string {
  const currentParsed = new URL(params.currentUrl);
  const nextParsed = new URL(params.location, currentParsed);

  if (currentParsed.protocol === 'https:' && nextParsed.protocol === 'http:') {
    throw new Error(
      `PROTOCOL_DOWNGRADE_BLOCKED: refused https -> http redirect to ${nextParsed.origin}`,
    );
  }
  if (nextParsed.protocol !== 'https:' && nextParsed.protocol !== 'http:') {
    throw new Error(`UNSUPPORTED_REDIRECT_PROTOCOL: refused redirect to ${nextParsed.protocol}`);
  }
  if (!params.allowCrossOrigin && nextParsed.origin !== currentParsed.origin) {
    throw new Error(
      `CROSS_ORIGIN_REDIRECT_BLOCKED: refused redirect from ${currentParsed.origin} to ${nextParsed.origin}`,
    );
  }
  params.validateHopUrl?.(nextParsed.toString(), params.currentUrl);
  return nextParsed.toString();
}

function buildNextHopInit(
  currentInit: RequestInit,
  status: number,
  currentUrl: string,
  nextUrl: string,
): RequestInit {
  const strippedHeaders = stripSensitiveHeadersForCrossOrigin(
    currentInit.headers,
    currentUrl,
    nextUrl,
  );
  const upperMethod = (currentInit.method ?? 'GET').toUpperCase();
  const shouldSwitchToGet =
    status === 303 || ((status === 301 || status === 302) && upperMethod === 'POST');

  if (shouldSwitchToGet) {
    strippedHeaders.delete('content-type');
    strippedHeaders.delete('content-length');
  }

  return {
    ...currentInit,
    method: shouldSwitchToGet ? 'GET' : currentInit.method,
    body: shouldSwitchToGet ? undefined : currentInit.body,
    headers: strippedHeaders,
  };
}

/**
 * Cloudflare Workers-compatible hop-by-hop redirect follower (`redirect: 'manual'`).
 * Blocks `https: -> http:` downgrades and strips standard + custom credential headers
 * on every cross-origin hop.
 */
export async function fetchFollowingRedirectsSafe(
  url: string,
  init: RequestInit = {},
  options: FetchFollowingRedirectsSafeOptions = {},
): Promise<Response> {
  const maxHops = options.maxHops ?? 3;
  const allowCrossOrigin = options.allowCrossOrigin ?? true;
  const fetchFn = options.fetchImpl ?? fetch;

  let currentUrl = new URL(url).toString();
  let currentInit: RequestInit = { ...init, headers: new Headers(init.headers) };

  for (let hop = 0; hop <= maxHops; hop += 1) {
    const res = await fetchFn(currentUrl, { ...currentInit, redirect: 'manual' });
    const location = REDIRECT_STATUSES.has(res.status) ? res.headers.get('location') : null;
    if (!location) return res;

    await res.body?.cancel().catch(() => undefined);
    if (hop === maxHops) {
      throw new Error(`MAX_REDIRECTS_EXCEEDED: exceeded ${maxHops} redirect hops`);
    }

    const nextUrl = resolveValidatedRedirectHop({
      currentUrl,
      location,
      allowCrossOrigin,
      validateHopUrl: options.validateHopUrl,
    });
    currentInit = buildNextHopInit(currentInit, res.status, currentUrl, nextUrl);
    currentUrl = nextUrl;
  }

  throw new Error(`MAX_REDIRECTS_EXCEEDED: exceeded ${maxHops} redirect hops`);
}
