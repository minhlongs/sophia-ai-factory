import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  normalizeExactHostname,
  isValidExactHostname,
  getStaticAllowedHosts,
  onAllowedHostsUpdated,
  registerDynamicActiveHosts,
  isDynamicHostCacheFresh,
  getDynamicActiveHosts,
  invalidateDynamicHostCache,
  resetDynamicHostRegistryForTests,
  getEffectiveAllowedHosts,
  isHostAllowed,
} from '../host-allowlist';

describe('host-allowlist', () => {
  beforeEach(() => {
    resetDynamicHostRegistryForTests();
  });

  afterEach(() => {
    resetDynamicHostRegistryForTests();
  });

  it('normalizes exact hostnames and rejects malformed inputs', () => {
    expect(normalizeExactHostname('https://App.Example.COM:443')).toBe('app.example.com');
    expect(normalizeExactHostname('http://localhost:3000')).toBe('localhost');
    expect(normalizeExactHostname('')).toBe('');
    expect(normalizeExactHostname(null)).toBe('');
    expect(normalizeExactHostname('   ')).toBe('');
    expect(normalizeExactHostname('*.example.com')).toBe('');
    expect(normalizeExactHostname('user@example.com')).toBe('');
    expect(normalizeExactHostname('example.com/path')).toBe('');
    expect(normalizeExactHostname('example.com:abc')).toBe('');
    expect(normalizeExactHostname('example.com.')).toBe('');
    expect(normalizeExactHostname('.example.com')).toBe('');
    expect(normalizeExactHostname('a..example.com')).toBe('');
  });

  it('validates exact hostnames and blocks placeholder markers', () => {
    expect(isValidExactHostname('localhost')).toBe(true);
    expect(isValidExactHostname('127.0.0.1')).toBe(true);
    expect(isValidExactHostname('app.sophia.io')).toBe(true);
    expect(isValidExactHostname('')).toBe(false);
    expect(isValidExactHostname('a'.repeat(254))).toBe(false);
    expect(isValidExactHostname('replace_with_domain.com')).toBe(false);
    expect(isValidExactHostname('test.example.invalid')).toBe(false);
  });

  it('builds static allowed hosts from env vars and respects NODE_ENV for localhost', () => {
    const prodHosts = getStaticAllowedHosts({
      NODE_ENV: 'production',
      ALLOWED_HOSTS: 'brand.example.com, invalid..host',
      APP_URL: 'https://app.example.com/path',
      TRUSTED_ORIGINS: 'https://trusted.example.com, not-a-url, https://your-domain.com',
    });
    expect(prodHosts.has('brand.example.com')).toBe(true);
    expect(prodHosts.has('app.example.com')).toBe(true);
    expect(prodHosts.has('trusted.example.com')).toBe(true);
    expect(prodHosts.has('localhost')).toBe(false);

    const devHosts = getStaticAllowedHosts({ NODE_ENV: 'development' });
    expect(devHosts.has('localhost')).toBe(true);
    expect(devHosts.has('127.0.0.1')).toBe(true);
  });

  it('registers, notifies listeners, expires, and invalidates dynamic active hosts', () => {
    const listener = vi.fn();
    const unsubscribe = onAllowedHostsUpdated(listener);

    registerDynamicActiveHosts(['tenant.example.com', 'localhost', 'bad host'], 60_000);
    expect(isDynamicHostCacheFresh()).toBe(true);
    expect(getDynamicActiveHosts().has('tenant.example.com')).toBe(true);
    expect(getDynamicActiveHosts().has('localhost')).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getEffectiveAllowedHosts({ NODE_ENV: 'production' }).has('tenant.example.com')).toBe(true);
    expect(isHostAllowed('tenant.example.com', { NODE_ENV: 'production' })).toBe(true);
    expect(isHostAllowed('evil.example.com', { NODE_ENV: 'production' })).toBe(false);
    expect(isHostAllowed('bad host', { NODE_ENV: 'production' })).toBe(false);

    invalidateDynamicHostCache();
    expect(isDynamicHostCacheFresh()).toBe(false);
    expect(getDynamicActiveHosts().size).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    invalidateDynamicHostCache();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
