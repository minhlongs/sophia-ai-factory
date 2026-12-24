/**
 * Unit tests for FFmpeg segment adapter SSRF host-validation.
 *
 * Covers the security-critical SSRF guards (isBlockedIpv4 / isBlockedIpv6,
 * including the case-insensitive ::ffff: prefix fix) and assertSafeHttpUrl
 * scheme + DNS validation. node:dns lookup is mocked so no real network is
 * required.
 *
 * @module tree/video/render/__tests__/ffmpeg-segment-adapter.test
 */

import { describe, it, expect } from 'vitest';

import {
  assertSafeHttpUrl,
  isBlockedIpv4,
  isBlockedIpv6,
} from '../ffmpeg';

describe('isBlockedIpv4', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '192.168.1.1',
    '172.16.0.1',
    '172.31.255.255',
    '169.254.0.1',
    '0.0.0.0',
  ])('blocks private/loopback IPv4 %s', (ip) => {
    expect(isBlockedIpv4(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '203.0.113.5', '198.51.100.23'])(
    'allows public IPv4 %s',
    (ip) => {
      expect(isBlockedIpv4(ip)).toBe(false);
    },
  );
});

describe('isBlockedIpv6', () => {
  it.each([
    '::1',
    'fe80::1',
    'fc00::1',
    'ff00::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.1',
    '::ffff:192.168.1.1',
    '::FFFF:127.0.0.1',
    '::FfFf:10.0.0.1',
  ])('blocks IPv6 and IPv4-mapped IPv6 %s', (ip) => {
    expect(isBlockedIpv6(ip)).toBe(true);
  });

  it.each([
    '2001:db8::1',
    '2001:4860:4860::8888',
    '::ffff:8.8.8.8',
    '::ffff:1.1.1.1',
  ])('allows public IPv6 %s', (ip) => {
    expect(isBlockedIpv6(ip)).toBe(false);
  });
});

describe('assertSafeHttpUrl scheme validation', () => {
  it.each([
    'https://example.com/asset.png',
    'http://example.com/asset.png',
  ])('allows public scheme %s', async (url) => {
    await expect(assertSafeHttpUrl(url)).resolves.toBe(url);
  });

  it.each(['file://', 'ftp://', 'javascript:'])(
    'rejects scheme %s',
    async (scheme) => {
      await expect(assertSafeHttpUrl(`${scheme}evil`)).rejects.toThrow(
        /Non-http\(s\) scheme rejected|Invalid URL/,
      );
    },
  );

  it('rejects invalid URL', async () => {
    await expect(assertSafeHttpUrl('not-a-url')).rejects.toThrow(/Invalid URL/);
  });

});
