import {
  getDefaultPublicOrigin,
  getEffectiveAllowedHosts,
  getTechnicalRuntimeIdentity,
  isExplicitLocalPreviewRuntime,
  isValidExactHostname,
  normalizeExactHostname,
} from '@/seed/domain';
import { LOCAL_DEV_TRUSTED_ORIGINS } from './types';

export {
  sanitizeAndResolveUserName,
  handleUserCreateBefore,
  provisionNewUser,
} from './user-provisioning';

function getMergedRuntimeEnv(): Record<string, string | undefined> {
  const globalEnv = (
    globalThis as unknown as { __env__?: Record<string, unknown> }
  )?.__env__;
  const merged: Record<string, string | undefined> = { ...process.env };
  if (globalEnv) {
    for (const key of [
      'BETTER_AUTH_URL',
      'APP_URL',
      'NEXT_PUBLIC_APP_URL',
      'WORKER_TECHNICAL_URL',
      'ALLOWED_HOSTS',
      'TRUSTED_ORIGINS',
      'BETTER_AUTH_TRUSTED_ORIGINS',
      'CF_WORKER_NAME',
      'SOPHIA_PILOT_MODE',
      'PILOT_INVITE_ONLY',
      'SOPHIA_LOCAL_WRANGLER_PREVIEW',
    ]) {
      const value = globalEnv[key];
      if (typeof value === 'string' && value.trim()) {
        merged[key] = value;
      }
    }
  }
  return merged;
}

export function resolveBaseURL(): string {
  const env = getMergedRuntimeEnv();
  const isProduction = env.NODE_ENV === 'production';
  const allowLocalHttp = !isProduction || isExplicitLocalPreviewRuntime(env);
  const envAuthUrl = env.BETTER_AUTH_URL || env.APP_URL || env.NEXT_PUBLIC_APP_URL;
  const isLocalEnvUrl = Boolean(
    envAuthUrl &&
      (envAuthUrl.includes('localhost') || envAuthUrl.includes('127.0.0.1')),
  );

  if (!allowLocalHttp) {
    if (envAuthUrl && !isLocalEnvUrl && !envAuthUrl.includes('REPLACE_WITH_')) {
      return envAuthUrl.replace(/\/+$/, '');
    }
    return getDefaultPublicOrigin(env);
  }

  return (envAuthUrl || 'http://localhost:3000').replace(/\/+$/, '');
}

/**
 * Resolves the exact list of allowed hostnames for Better Auth dynamic baseURL.
 * Never includes wildcards; combines technical workers.dev, Env ALLOWED_HOSTS,
 * and active runtime brand domains.
 */
export function resolveAllowedAuthHosts(): string[] {
  const env = getMergedRuntimeEnv();
  const hosts = getEffectiveAllowedHosts(env);
  const identity = getTechnicalRuntimeIdentity(env);
  hosts.add(identity.technicalHostname);
  return Array.from(hosts);
}

function addAllowedHostOrigins(originsSet: Set<string>, allowLocalHttp: boolean): void {
  for (const host of resolveAllowedAuthHosts()) {
    if (host === 'localhost' || host === '127.0.0.1') {
      if (allowLocalHttp) {
        originsSet.add(`http://${host}:3000`);
        originsSet.add(`http://${host}:8787`);
      }
      continue;
    }
    originsSet.add(`https://${host}`);
  }
}

function parseTrustedOriginCandidate(candidate: string | undefined, allowLocalHttp: boolean): string | null {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed.includes('*') || trimmed.includes('REPLACE_WITH_')) return null;

  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isAllowedDevHttp =
      allowLocalHttp &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isAllowedDevHttp) return null;

    const normalized = normalizeExactHostname(parsed.hostname);
    return normalized && isValidExactHostname(normalized) ? parsed.origin : null;
  } catch {
    // Ignore malformed origin entries (fail-closed)
    return null;
  }
}

/**
 * Resolves exact trusted origins for Better Auth CSRF & Origin validation.
 * Rejects wildcards (`*`) and malformed entries; only emits exact origins.
 */
export function resolveTrustedOrigins(customBaseURL?: string): string[] {
  const env = getMergedRuntimeEnv();
  const base = customBaseURL || resolveBaseURL();
  const isProduction = env.NODE_ENV === 'production';
  const allowLocalHttp = !isProduction || isExplicitLocalPreviewRuntime(env);
  const originsSet = new Set<string>();

  // Every exact allowed host is a trusted HTTPS origin
  addAllowedHostOrigins(originsSet, allowLocalHttp);

  if (allowLocalHttp) {
    for (const localOrigin of LOCAL_DEV_TRUSTED_ORIGINS) {
      originsSet.add(localOrigin);
    }
  }

  const explicitCandidates = [
    base,
    env.BETTER_AUTH_URL,
    env.APP_URL,
    env.NEXT_PUBLIC_APP_URL,
    env.WORKER_TECHNICAL_URL,
    ...(env.TRUSTED_ORIGINS ? env.TRUSTED_ORIGINS.split(',') : []),
    ...(env.BETTER_AUTH_TRUSTED_ORIGINS ? env.BETTER_AUTH_TRUSTED_ORIGINS.split(',') : []),
  ];

  for (const candidate of explicitCandidates) {
    const origin = parseTrustedOriginCandidate(candidate, allowLocalHttp);
    if (origin) originsSet.add(origin);
  }

  return Array.from(originsSet);
}
