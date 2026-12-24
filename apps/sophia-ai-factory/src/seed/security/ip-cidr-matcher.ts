/**
 * Pure, zero-ReDoS IPv4 / IPv6 single-IP and CIDR matcher.
 * Layer: seed/security
 *
 * Uses deterministic character-code parsing (no regex backtracking),
 * 32-bit unsigned arithmetic for IPv4, and 128-bit BigInt for IPv6.
 */

const IPV4_MAPPED_PREFIX = 0xffffn;
const IPV4_MASK_32 = 0xffffffffn;
const IPV6_MASK_128 = (1n << 128n) - 1n;

const isAsciiDigit = (c: number): boolean => c >= 48 && c <= 57;
const isAsciiHex = (c: number): boolean =>
  (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);

function parseStrictDecimal(raw: string, maxVal: number): number | null {
  if (raw.length === 0 || raw.length > 3) return null;
  if (raw.length > 1 && raw.charCodeAt(0) === 48) return null;
  let value = 0;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (!isAsciiDigit(code)) return null;
    value = value * 10 + (code - 48);
  }
  return value <= maxVal ? value : null;
}

function parseHexHextet(raw: string): number | null {
  if (raw.length === 0 || raw.length > 4) return null;
  let value = 0;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (!isAsciiHex(code)) return null;
    const nibble = code <= 57 ? code - 48 : (code | 32) - 87;
    value = (value << 4) | nibble;
  }
  return value;
}

export function parseIpv4(raw: string): number | null {
  const ip = raw.trim();
  if (ip.length < 7 || ip.length > 15) return null;
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (let i = 0; i < 4; i++) {
    const octet = parseStrictDecimal(parts[i], 255);
    if (octet === null) return null;
    result = ((result << 8) | octet) >>> 0;
  }
  return result;
}

function expandIpv6Part(segment: string, allowIpv4: boolean): number[] | null {
  if (segment === '') return [];
  const tokens = segment.split(':');
  const hextets: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (allowIpv4 && i === tokens.length - 1 && token.includes('.')) {
      const v4 = parseIpv4(token);
      if (v4 === null) return null;
      hextets.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
    } else {
      const hex = parseHexHextet(token);
      if (hex === null) return null;
      hextets.push(hex);
    }
  }
  return hextets;
}

export function parseIpv6(raw: string): bigint | null {
  const ip = raw.trim();
  if (ip.length < 2 || ip.length > 45 || !ip.includes(':')) return null;
  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;
  const left = expandIpv6Part(doubleColonParts[0], doubleColonParts.length === 1);
  if (left === null) return null;

  let groups: number[];
  if (doubleColonParts.length === 1) {
    if (left.length !== 8) return null;
    groups = left;
  } else {
    const right = expandIpv6Part(doubleColonParts[1], true);
    if (right === null) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...new Array<number>(missing).fill(0), ...right];
  }
  let acc = 0n;
  for (let i = 0; i < 8; i++) acc = (acc << 16n) | BigInt(groups[i]);
  return acc;
}

export function extractIpv4FromMapped(v6: bigint): number | null {
  return (v6 >> 32n) === IPV4_MAPPED_PREFIX ? Number(v6 & IPV4_MASK_32) : null;
}

interface ParsedCidr {
  family: 4 | 6;
  value: number | bigint;
  prefix: number;
}

function parseCidr(raw: string): ParsedCidr | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const slashIdx = trimmed.indexOf('/');
  const hasSlash = slashIdx !== -1;
  if (hasSlash && trimmed.indexOf('/', slashIdx + 1) !== -1) return null;

  const ipPart = hasSlash ? trimmed.slice(0, slashIdx) : trimmed;
  const prefixPart = hasSlash ? trimmed.slice(slashIdx + 1) : null;

  const v4 = parseIpv4(ipPart);
  if (v4 !== null) {
    const prefix = prefixPart === null ? 32 : parseStrictDecimal(prefixPart, 32);
    return prefix === null ? null : { family: 4, value: v4, prefix };
  }
  const v6 = parseIpv6(ipPart);
  if (v6 !== null) {
    const prefix = prefixPart === null ? 128 : parseStrictDecimal(prefixPart, 128);
    return prefix === null ? null : { family: 6, value: v6, prefix };
  }
  return null;
}

function matchIpv4Prefix(ip: number, network: number, prefix: number): boolean {
  if (prefix === 0) return true;
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ip & mask) >>> 0 === (network & mask) >>> 0;
}

function matchIpv6Prefix(ip: bigint, network: bigint, prefix: number): boolean {
  if (prefix === 0) return true;
  const mask = (IPV6_MASK_128 << BigInt(128 - prefix)) & IPV6_MASK_128;
  return (ip & mask) === (network & mask);
}

export function isValidIpOrCidr(entry: string): boolean {
  return parseCidr(entry) !== null;
}

export function isIpInCidr(ip: string, cidrEntry: string): boolean {
  const parsedCidr = parseCidr(cidrEntry);
  if (!parsedCidr) return false;
  const ipV4 = parseIpv4(ip);
  if (ipV4 !== null) {
    if (parsedCidr.family === 4) {
      return matchIpv4Prefix(ipV4, parsedCidr.value as number, parsedCidr.prefix);
    }
    const mappedV6 = (IPV4_MAPPED_PREFIX << 32n) | BigInt(ipV4);
    return matchIpv6Prefix(mappedV6, parsedCidr.value as bigint, parsedCidr.prefix);
  }
  const ipV6 = parseIpv6(ip);
  if (ipV6 === null) return false;
  if (parsedCidr.family === 6) {
    return matchIpv6Prefix(ipV6, parsedCidr.value as bigint, parsedCidr.prefix);
  }
  const mappedV4 = extractIpv4FromMapped(ipV6);
  return mappedV4 !== null && matchIpv4Prefix(mappedV4, parsedCidr.value as number, parsedCidr.prefix);
}

export function isIpInAllowlist(
  ip: string | null | undefined,
  entries: readonly (string | { cidr: string })[],
): boolean {
  if (!ip || entries.length === 0) return false;
  const trimmedIp = ip.trim();
  if (!trimmedIp) return false;
  for (const entry of entries) {
    const cidr = typeof entry === 'string' ? entry : entry.cidr;
    if (isIpInCidr(trimmedIp, cidr)) return true;
  }
  return false;
}
