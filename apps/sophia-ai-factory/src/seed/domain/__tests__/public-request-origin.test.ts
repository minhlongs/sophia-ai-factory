import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  resolvePublicRequestOrigin,
  enforceAllowedRequestHost,
  getSafeOriginFromRequest,
} from '../public-request-origin';
import {
  registerDynamicActiveHosts,
  resetDynamicHostRegistryForTests,
} from '../host-allowlist';
import { getTechnicalRuntimeIdentity } from '../technical-identity';

describe('public-request-origin', () => {
  beforeEach(() => {
    resetDynamicHostRegistryForTests();
  });

  afterEach(() => {
    resetDynamicHostRegistryForTests();
  });

  it('resolves technical host, local-dev host, env-allowlist host, and brand-registry host', () => {
    const env = { NODE_ENV: 'development', ALLOWED_HOSTS: 'custom.example.com' };
    const techHost = getTechnicalRuntimeIdentity(env).technicalHostname;

    const techReq = new Request(`https://${techHost}/api/health`, {
      headers: { host: techHost },
    });
    expect(resolvePublicRequestOrigin(techReq, env)).toEqual({
      origin: `https://${techHost}`,
      hostname: techHost,
      protocol: 'https:',
      source: 'technical',
    });

    const localReq = new Request('http://localhost:3000/dashboard', {
      headers: { host: 'localhost:3000', 'x-forwarded-proto': 'http' },
    });
    expect(resolvePublicRequestOrigin(localReq, env)).toEqual({
      origin: 'http://localhost:3000',
      hostname: 'localhost',
      protocol: 'http:',
      source: 'local-dev',
    });

    const envReq = new Request('https://custom.example.com/', {
      headers: { host: 'custom.example.com' },
    });
    expect(resolvePublicRequestOrigin(envReq, env)?.source).toBe('env-allowlist');

    registerDynamicActiveHosts(['brand.example.com'], 60_000);
    const brandReq = new Request('https://brand.example.com/', {
      headers: { host: 'brand.example.com' },
    });
    expect(resolvePublicRequestOrigin(brandReq, { NODE_ENV: 'production' })?.source).toBe(
      'brand-registry',
    );
  });

  it('fails closed on malformed headers, Host/X-Forwarded-Host mismatch, unknown host, and prod non-443 port', () => {
    const prodEnv = { NODE_ENV: 'production', ALLOWED_HOSTS: 'app.example.com' };

    const badForwarded = new Request('https://app.example.com/', {
      headers: { host: 'app.example.com', 'x-forwarded-host': 'bad host, evil.com' },
    });
    expect(resolvePublicRequestOrigin(badForwarded, prodEnv)).toBeNull();

    const mismatch = new Request('https://app.example.com/', {
      headers: { host: 'app.example.com', 'x-forwarded-host': 'other.example.com' },
    });
    expect(resolvePublicRequestOrigin(mismatch, prodEnv)).toBeNull();

    const badPort = new Request('https://app.example.com:8443/', {
      headers: { host: 'app.example.com:8443' },
    });
    expect(resolvePublicRequestOrigin(badPort, prodEnv)).toBeNull();

    const invalidPort = new Request('https://app.example.com/', {
      headers: { host: 'app.example.com:99999' },
    });
    expect(resolvePublicRequestOrigin(invalidPort, prodEnv)).toBeNull();

    const unknownHost = new Request('https://evil.example.com/', {
      headers: { host: 'evil.example.com' },
    });
    expect(resolvePublicRequestOrigin(unknownHost, prodEnv)).toBeNull();
  });

  it('falls back to request URL host when headers are absent and supports https on localhost', () => {
    const req = new Request('https://localhost:443/test', {
      headers: { 'x-forwarded-proto': 'https' },
    });
    const resolved = resolvePublicRequestOrigin(req, { NODE_ENV: 'development' });
    expect(resolved).toEqual({
      origin: 'https://localhost',
      hostname: 'localhost',
      protocol: 'https:',
      source: 'local-dev',
    });
  });

  it('enforceAllowedRequestHost returns null on allowed host and 421 on disallowed host', async () => {
    const env = { NODE_ENV: 'production', ALLOWED_HOSTS: 'ok.example.com' };
    const okReq = new Request('https://ok.example.com/', { headers: { host: 'ok.example.com' } });
    expect(enforceAllowedRequestHost(okReq, env)).toBeNull();

    const badReq = new Request('https://bad.example.com/', { headers: { host: 'bad.example.com' } });
    const res = enforceAllowedRequestHost(badReq, env);
    expect(res?.status).toBe(421);
    expect(await res?.json()).toEqual({ error: 'Host not allowed', code: 'HOST_NOT_ALLOWED' });
  });

  it('getSafeOriginFromRequest returns validated origin or configured default origin', () => {
    const env = { NODE_ENV: 'production', ALLOWED_HOSTS: 'ok.example.com' };
    const okReq = new Request('https://ok.example.com/', { headers: { host: 'ok.example.com' } });
    expect(getSafeOriginFromRequest(okReq, env)).toBe('https://ok.example.com');

    const badReq = new Request('https://evil.example.com/', { headers: { host: 'evil.example.com' } });
    expect(getSafeOriginFromRequest(badReq, env)).toMatch(/^https:\/\//);
    expect(getSafeOriginFromRequest(null, env)).toMatch(/^https:\/\//);
  });
});
