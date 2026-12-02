import { describe, it, expect, beforeEach } from 'vitest';
import {
  PRODUCTION_TECHNICAL_HOSTNAME,
  PRODUCTION_TECHNICAL_ORIGIN,
  resetDynamicHostRegistryForTests,
  registerDynamicActiveHosts,
} from '@/seed/domain';
import {
  resolveAllowedAuthHosts,
  resolveTrustedOrigins,
  resolveBaseURL,
} from '@/seed/auth/server/d1-adapter-helpers';
import { handleCorsPrelight } from '@/middleware/cors';

describe('G5 — Better Auth multi-domain & CORS fail-closed checks', () => {
  beforeEach(() => {
    resetDynamicHostRegistryForTests();
  });

  it('resolves Better Auth baseURL to technical workers.dev in production when env URLs are unset', () => {
    const env = process.env as Record<string, string | undefined>;
    const prevNodeEnv = env.NODE_ENV;
    const prevBetter = env.BETTER_AUTH_URL;
    const prevApp = env.APP_URL;
    const prevPub = env.NEXT_PUBLIC_APP_URL;

    env.NODE_ENV = 'production';
    delete env.BETTER_AUTH_URL;
    delete env.APP_URL;
    delete env.NEXT_PUBLIC_APP_URL;

    try {
      expect(resolveBaseURL()).toBe(PRODUCTION_TECHNICAL_ORIGIN);
    } finally {
      if (prevNodeEnv !== undefined) env.NODE_ENV = prevNodeEnv;
      else delete env.NODE_ENV;
      if (prevBetter !== undefined) env.BETTER_AUTH_URL = prevBetter;
      if (prevApp !== undefined) env.APP_URL = prevApp;
      if (prevPub !== undefined) env.NEXT_PUBLIC_APP_URL = prevPub;
    }
  });

  it('includes dynamic D1 brand domains in allowed auth hosts and trusted origins without wildcards', () => {
    registerDynamicActiveHosts(['app.futurebrand.com']);

    const hosts = resolveAllowedAuthHosts();
    expect(hosts).toContain(PRODUCTION_TECHNICAL_HOSTNAME);
    expect(hosts).toContain('app.futurebrand.com');
    expect(hosts.some((h) => h.includes('*'))).toBe(false);

    const origins = resolveTrustedOrigins(PRODUCTION_TECHNICAL_ORIGIN);
    expect(origins).toContain(PRODUCTION_TECHNICAL_ORIGIN);
    expect(origins).toContain('https://app.futurebrand.com');
    expect(origins.some((o) => o === '*' || o.includes('*'))).toBe(false);
  });

  it('rejects wildcard and unapproved origins in middleware CORS preflight', () => {
    const prevCors = process.env.CORS_ALLOWED_ORIGINS;
    try {
      process.env.CORS_ALLOWED_ORIGINS = '*';
      const wildcardRes = handleCorsPrelight('https://evil.com');
      expect(wildcardRes.headers.get('Access-Control-Allow-Origin')).toBeNull();

      process.env.CORS_ALLOWED_ORIGINS = PRODUCTION_TECHNICAL_ORIGIN;
      const evilRes = handleCorsPrelight('https://evil.com');
      expect(evilRes.headers.get('Access-Control-Allow-Origin')).toBeNull();

      const okRes = handleCorsPrelight(PRODUCTION_TECHNICAL_ORIGIN);
      expect(okRes.headers.get('Access-Control-Allow-Origin')).toBe(
        PRODUCTION_TECHNICAL_ORIGIN,
      );
    } finally {
      if (prevCors !== undefined) process.env.CORS_ALLOWED_ORIGINS = prevCors;
      else delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });

  it('allows http://127.0.0.1:8787 in Better Auth ONLY under explicit local Wrangler preview, not Production or Pilot', () => {
    const env = process.env as Record<string, string | undefined>;
    const saved = {
      NODE_ENV: env.NODE_ENV,
      SOPHIA_LOCAL_WRANGLER_PREVIEW: env.SOPHIA_LOCAL_WRANGLER_PREVIEW,
      SOPHIA_PILOT_MODE: env.SOPHIA_PILOT_MODE,
      ALLOWED_HOSTS: env.ALLOWED_HOSTS,
      BETTER_AUTH_URL: env.BETTER_AUTH_URL,
      TRUSTED_ORIGINS: env.TRUSTED_ORIGINS,
    };

    try {
      env.NODE_ENV = 'production';
      env.ALLOWED_HOSTS = `127.0.0.1,localhost,${PRODUCTION_TECHNICAL_HOSTNAME}`;
      env.BETTER_AUTH_URL = 'http://127.0.0.1:8787';
      env.TRUSTED_ORIGINS = 'http://127.0.0.1:8787,http://localhost:8787';

      // Production without opt-in: rejects loopback HTTP
      delete env.SOPHIA_LOCAL_WRANGLER_PREVIEW;
      delete env.SOPHIA_PILOT_MODE;
      expect(resolveBaseURL()).toBe(PRODUCTION_TECHNICAL_ORIGIN);
      expect(resolveTrustedOrigins()).not.toContain('http://127.0.0.1:8787');

      // Explicit local Wrangler preview: accepts loopback HTTP
      env.SOPHIA_LOCAL_WRANGLER_PREVIEW = 'true';
      expect(resolveBaseURL()).toBe('http://127.0.0.1:8787');
      expect(resolveTrustedOrigins()).toContain('http://127.0.0.1:8787');
      expect(resolveTrustedOrigins()).toContain('http://localhost:8787');

      // Pilot overrides local preview: remains fail-closed
      env.SOPHIA_PILOT_MODE = 'true';
      expect(resolveBaseURL()).not.toContain('127.0.0.1');
      expect(resolveTrustedOrigins()).not.toContain('http://127.0.0.1:8787');
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v !== undefined) env[k] = v;
        else delete env[k];
      }
    }
  });
});
