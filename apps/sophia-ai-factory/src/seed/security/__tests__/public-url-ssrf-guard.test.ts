import { describe, it, expect } from 'vitest';
import {
  isPrivateOrReservedHost,
  isSafePublicHttpsUrl,
  validatePublicHttpsUrl,
  assertSafePublicHttpsUrl,
} from '../public-url-ssrf-guard';

describe('public-url-ssrf-guard', () => {
  describe('allows valid public HTTPS URLs', () => {
    const allowedUrls = [
      'https://hooks.example.com/sophia',
      'https://api.partner-service.io:8443/webhooks/v1?token=abc',
      'https://8.8.8.8/webhook',
      'https://1.1.1.1/callback',
      'https://100.63.255.255/hook',
      'https://100.128.0.1/hook',
      'https://172.15.255.255/hook',
      'https://172.32.0.1/hook',
      'https://192.167.1.1/hook',
      'https://[2606:4700:4700::1111]/hook',
      'https://[2001:4860:4860::8888]/hook',
    ];

    for (const url of allowedUrls) {
      it(`allows ${url}`, () => {
        expect(isSafePublicHttpsUrl(url)).toBe(true);
        const res = validatePublicHttpsUrl(url);
        expect(res.ok).toBe(true);
        expect(assertSafePublicHttpsUrl(url).protocol).toBe('https:');
      });
    }
  });

  describe('blocks non-HTTPS schemes and malformed URLs', () => {
    const blockedSchemeUrls = [
      '',
      'not-a-url',
      'http://hooks.example.com/sophia',
      'http://1.1.1.1/hook',
      'ftp://hooks.example.com/file',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:text/plain;base64,SGVsbG8=',
    ];

    for (const url of blockedSchemeUrls) {
      it(`blocks ${url || '<empty>'}`, () => {
        expect(isSafePublicHttpsUrl(url)).toBe(false);
        expect(() => assertSafePublicHttpsUrl(url)).toThrow(/SSRF_BLOCKED/);
      });
    }
  });

  describe('blocks trailing-dot FQDNs, localhost, *.local, and *.internal', () => {
    const blockedHostUrls = [
      'https://example.com./hook',
      'https://hooks.example.com./v1',
      'https://localhost/hook',
      'https://localhost./hook',
      'https://sub.localhost/hook',
      'https://service.local/hook',
      'https://service.local./hook',
      'https://db.internal/hook',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://metadata.google.internal./computeMetadata/v1/',
    ];

    for (const url of blockedHostUrls) {
      it(`blocks ${url}`, () => {
        expect(isSafePublicHttpsUrl(url)).toBe(false);
        expect(() => assertSafePublicHttpsUrl(url)).toThrow(/SSRF_BLOCKED/);
      });
    }
  });

  describe('blocks all private, loopback, link-local, CGNAT, multicast, and reserved IPv4 CIDRs', () => {
    const blockedIpv4Urls = [
      // 0.0.0.0/8
      'https://0.0.0.0/hook',
      'https://0.255.255.255/hook',
      // 10.0.0.0/8
      'https://10.0.0.1/hook',
      'https://10.255.255.254/hook',
      // 100.64.0.0/10
      'https://100.64.0.1/hook',
      'https://100.127.255.254/hook',
      // 127.0.0.0/8 (including encoded forms normalized by WHATWG URL)
      'https://127.0.0.1/hook',
      'https://127.255.255.254/hook',
      'https://0x7f000001/hook',
      'https://2130706433/hook',
      // 169.254.0.0/16
      'https://169.254.169.254/latest/meta-data/',
      'https://169.254.0.1/hook',
      // 172.16.0.0/12
      'https://172.16.0.1/hook',
      'https://172.31.255.254/hook',
      // 192.168.0.0/16
      'https://192.168.0.1/hook',
      'https://192.168.255.255/hook',
      // 224.0.0.0/4 (multicast)
      'https://224.0.0.1/hook',
      'https://239.255.255.255/hook',
      // 240.0.0.0/4 (reserved & broadcast)
      'https://240.0.0.1/hook',
      'https://255.255.255.255/hook',
    ];

    for (const url of blockedIpv4Urls) {
      it(`blocks ${url}`, () => {
        expect(isSafePublicHttpsUrl(url)).toBe(false);
        expect(() => assertSafePublicHttpsUrl(url)).toThrow(/SSRF_BLOCKED/);
      });
    }
  });

  describe('blocks private, loopback, IPv4-mapped, NAT64, ULA, link-local, and multicast IPv6 ranges', () => {
    const blockedIpv6Urls = [
      'https://[::]/hook',
      'https://[::1]/hook',
      'https://[0:0:0:0:0:0:0:0]/hook',
      'https://[0:0:0:0:0:0:0:1]/hook',
      'https://[::127.0.0.1]/hook',
      'https://[::169.254.169.254]/latest/meta-data/',
      'https://[0:0:0:0:0:0:127.0.0.1]/hook',
      'https://[::ffff:127.0.0.1]/hook',
      'https://[::ffff:169.254.169.254]/latest/meta-data/',
      'https://[::FFFF:10.0.0.1]/hook',
      'https://[64:ff9b::169.254.169.254]/hook',
      'https://[64:ff9b::127.0.0.1]/hook',
      'https://[100::1]/discard',
      'https://[2002:7f00:1::]/6to4-loopback',
      'https://[2002:a9fe:a9fe::]/6to4-metadata',
      'https://[fc00::1]/hook',
      'https://[fd12:3456:789a::1]/hook',
      'https://[fe80::1]/hook',
      'https://[febf::1]/hook',
      'https://[fec0::1]/site-local',
      'https://[ff00::1]/hook',
      'https://[ff02::1]/hook',
    ];

    for (const url of blockedIpv6Urls) {
      it(`blocks ${url}`, () => {
        expect(isSafePublicHttpsUrl(url)).toBe(false);
        expect(() => assertSafePublicHttpsUrl(url)).toThrow(/SSRF_BLOCKED/);
      });
    }

    it('blocks embedded credentials (userinfo) in URLs', () => {
      expect(isSafePublicHttpsUrl('https://user:pass@hooks.example.com/v1')).toBe(false);
      expect(isSafePublicHttpsUrl('https://token@hooks.example.com/v1')).toBe(false);
    });

    it('blocks expanded IPv6, zone IDs, and non-canonical IPv4 passed directly to isPrivateOrReservedHost', () => {
      expect(isPrivateOrReservedHost('0:0:0:0:0:0:0:1')).toBe(true);
      expect(isPrivateOrReservedHost('0000:0000:0000:0000:0000:ffff:127.0.0.1')).toBe(true);
      expect(isPrivateOrReservedHost('::1%lo0')).toBe(true);
      expect(isPrivateOrReservedHost('0:0:0:0:0:0:0:1%eth0')).toBe(true);
      expect(isPrivateOrReservedHost('0x7f000001')).toBe(true);
      expect(isPrivateOrReservedHost('2130706433')).toBe(true);
      expect(isPrivateOrReservedHost('127.1')).toBe(true);
      expect(isPrivateOrReservedHost('0177.0.0.1')).toBe(true);
      expect(isPrivateOrReservedHost('012.0.0.1')).toBe(true);
      expect(isPrivateOrReservedHost('example.com.')).toBe(true);
      expect(isPrivateOrReservedHost('hooks.example.com')).toBe(false);
    });
  });
});
