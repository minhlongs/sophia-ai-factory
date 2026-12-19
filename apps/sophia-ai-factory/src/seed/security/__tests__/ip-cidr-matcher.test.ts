import { describe, it, expect } from 'vitest';
import {
  parseIpv4,
  parseIpv6,
  extractIpv4FromMapped,
  isValidIpOrCidr,
  isIpInCidr,
  isIpInAllowlist,
} from '../ip-cidr-matcher';

describe('ip-cidr-matcher', () => {
  describe('parseIpv4', () => {
    it('parses valid IPv4 addresses into unsigned 32-bit integers', () => {
      expect(parseIpv4('0.0.0.0')).toBe(0);
      expect(parseIpv4('127.0.0.1')).toBe(0x7f000001);
      expect(parseIpv4('255.255.255.255')).toBe(0xffffffff);
      expect(parseIpv4(' 192.168.1.42 ')).toBe(0xc0a8012a);
    });

    it('rejects invalid IPv4 addresses', () => {
      expect(parseIpv4('')).toBeNull();
      expect(parseIpv4('256.0.0.1')).toBeNull();
      expect(parseIpv4('01.2.3.4')).toBeNull();
      expect(parseIpv4('1.2.3')).toBeNull();
      expect(parseIpv4('1.2.3.4.5')).toBeNull();
      expect(parseIpv4('1.2.3.a')).toBeNull();
      expect(parseIpv4('1.2.-1.4')).toBeNull();
    });
  });

  describe('parseIpv6', () => {
    it('parses full, compressed, and IPv4-mapped IPv6 addresses', () => {
      expect(parseIpv6('::')).toBe(0n);
      expect(parseIpv6('::1')).toBe(1n);
      expect(parseIpv6('2001:db8::1')).toBe((0x20010db8n << 96n) | 1n);
      expect(parseIpv6('2001:0db8:0000:0000:0000:0000:0000:0001')).toBe(parseIpv6('2001:db8::1'));

      const mapped = parseIpv6('::ffff:192.168.1.10');
      expect(mapped).not.toBeNull();
      expect(extractIpv4FromMapped(mapped!)).toBe(parseIpv4('192.168.1.10'));
      expect(parseIpv6('2001:db8::1.2.3.4')).not.toBeNull();
    });

    it('rejects malformed IPv6 addresses including IPv4-embedded notation before ::', () => {
      expect(parseIpv6('')).toBeNull();
      expect(parseIpv6('1.2.3.4::')).toBeNull();
      expect(parseIpv6('2001:db8:1.2.3.4::1')).toBeNull();
      expect(parseIpv6('2001::db8::1')).toBeNull();
      expect(parseIpv6('2001:db8:1:2:3:4:5:6:7')).toBeNull();
      expect(parseIpv6('2001:db8:zzzz::1')).toBeNull();
      expect(parseIpv6('fe80::1%eth0')).toBeNull();
      expect(parseIpv6('1:2:3')).toBeNull();
    });
  });

  describe('isValidIpOrCidr', () => {
    it('accepts valid single IPs and CIDRs', () => {
      expect(isValidIpOrCidr('14.161.22.10')).toBe(true);
      expect(isValidIpOrCidr('14.161.22.0/24')).toBe(true);
      expect(isValidIpOrCidr('0.0.0.0/0')).toBe(true);
      expect(isValidIpOrCidr('2001:db8::1')).toBe(true);
      expect(isValidIpOrCidr('2001:db8::/32')).toBe(true);
      expect(isValidIpOrCidr('::ffff:14.161.22.10/128')).toBe(true);
    });

    it('rejects invalid IPs and out-of-range CIDR masks', () => {
      expect(isValidIpOrCidr('')).toBe(false);
      expect(isValidIpOrCidr('14.161.22.10/33')).toBe(false);
      expect(isValidIpOrCidr('14.161.22.10/-1')).toBe(false);
      expect(isValidIpOrCidr('14.161.22.10/08')).toBe(false);
      expect(isValidIpOrCidr('14.161.22.10/24/16')).toBe(false);
      expect(isValidIpOrCidr('2001:db8::/129')).toBe(false);
      expect(isValidIpOrCidr('not-an-ip')).toBe(false);
    });
  });

  describe('isIpInCidr and isIpInAllowlist', () => {
    it('matches IPv4 single IPs and CIDR ranges accurately', () => {
      expect(isIpInCidr('14.161.22.10', '14.161.22.10')).toBe(true);
      expect(isIpInCidr('14.161.22.11', '14.161.22.10')).toBe(false);
      expect(isIpInCidr('14.161.22.99', '14.161.22.0/24')).toBe(true);
      expect(isIpInCidr('14.161.23.1', '14.161.22.0/24')).toBe(false);
      expect(isIpInCidr('10.20.30.40', '0.0.0.0/0')).toBe(true);
    });

    it('matches IPv6 single IPs and CIDR ranges accurately', () => {
      expect(isIpInCidr('2402:800:6300::1234', '2402:800:6300::/48')).toBe(true);
      expect(isIpInCidr('2402:800:6301::1', '2402:800:6300::/48')).toBe(false);
      expect(isIpInCidr('2001:db8::1', '::/0')).toBe(true);
    });

    it('matches IPv4-mapped IPv6 addresses across IPv4 and IPv6 CIDRs', () => {
      expect(isIpInCidr('::ffff:14.161.22.55', '14.161.22.0/24')).toBe(true);
      expect(isIpInCidr('::ffff:14.161.23.55', '14.161.22.0/24')).toBe(false);
      expect(isIpInCidr('14.161.22.55', '::ffff:14.161.22.0/120')).toBe(true);
    });

    it('evaluates allowlist of strings and objects safely', () => {
      expect(isIpInAllowlist(null, ['14.161.22.0/24'])).toBe(false);
      expect(isIpInAllowlist('', ['14.161.22.0/24'])).toBe(false);
      expect(isIpInAllowlist('14.161.22.5', [])).toBe(false);
      expect(isIpInAllowlist('14.161.22.5', [{ cidr: '14.161.22.0/24' }])).toBe(true);
      expect(isIpInAllowlist('113.190.1.5', [{ cidr: '14.161.22.0/24' }, '113.190.0.0/16'])).toBe(true);
      expect(isIpInAllowlist('1.1.1.1', [{ cidr: '14.161.22.0/24' }])).toBe(false);
    });
  });
});
