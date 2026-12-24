import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  GEO_BYPASS_COOKIE_NAME,
  isGeoBypassTokenSyntaxValid,
  signGeoBypassToken,
  verifyGeoBypassToken,
  extractCookieValue,
  computePassMaxAgeSeconds,
  type GeoBlockPassEntry,
} from '../geo-block-pass';

const ACTIVE_PASS: GeoBlockPassEntry = {
  id: 'pass-abc-123',
  label: 'locnguyen - My Tho',
  createdAt: '2026-12-15T00:00:00.000Z',
  expiresAt: '2027-01-15T00:00:00.000Z',
  revokedAt: null,
};

describe('geo-block-pass', () => {
  const origAuthSecret = process.env.BETTER_AUTH_SECRET;
  const origSubidSecret = process.env.SUBID_HMAC_SECRET;
  const origApiKey = process.env.API_ENCRYPTION_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.BETTER_AUTH_SECRET = 'test-geo-bypass-secret-value-32bytes';
    delete process.env.SUBID_HMAC_SECRET;
    delete process.env.API_ENCRYPTION_KEY;
  });

  afterEach(() => {
    if (origAuthSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = origAuthSecret;
    if (origSubidSecret === undefined) delete process.env.SUBID_HMAC_SECRET;
    else process.env.SUBID_HMAC_SECRET = origSubidSecret;
    if (origApiKey === undefined) delete process.env.API_ENCRYPTION_KEY;
    else process.env.API_ENCRYPTION_KEY = origApiKey;
  });

  it('signs and verifies an active pass token', async () => {
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    expect(token).toMatch(/^pass-abc-123\.[0-9a-f]{64}$/);

    const verified = await verifyGeoBypassToken(
      token,
      [ACTIVE_PASS],
      Date.parse('2026-12-20T00:00:00.000Z'),
    );
    expect(verified).toEqual(ACTIVE_PASS);
  });

  it('rejects tampered signature, unknown pass, revoked pass, and expired pass', async () => {
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    const tampered = `${token.slice(0, -1)}${token.endsWith('0') ? '1' : '0'}`;

    expect(
      await verifyGeoBypassToken(tampered, [ACTIVE_PASS], Date.parse('2026-12-20T00:00:00.000Z')),
    ).toBeNull();
    expect(
      await verifyGeoBypassToken(token, [], Date.parse('2026-12-20T00:00:00.000Z')),
    ).toBeNull();
    expect(
      await verifyGeoBypassToken(
        token,
        [{ ...ACTIVE_PASS, revokedAt: '2026-12-16T00:00:00.000Z' }],
        Date.parse('2026-12-20T00:00:00.000Z'),
      ),
    ).toBeNull();
    expect(
      await verifyGeoBypassToken(
        token,
        [ACTIVE_PASS],
        Date.parse('2027-01-15T00:00:00.000Z'),
      ),
    ).toBeNull();
    expect(await verifyGeoBypassToken('malformed-token', [ACTIVE_PASS])).toBeNull();
    expect(await verifyGeoBypassToken('pass-abc-123.not-hex', [ACTIVE_PASS])).toBeNull();
  });

  it('allows never-expiring passes when expiresAt is null', async () => {
    const permanentPass: GeoBlockPassEntry = { ...ACTIVE_PASS, expiresAt: null };
    const token = await signGeoBypassToken(permanentPass.id);
    const verified = await verifyGeoBypassToken(token, [permanentPass], Date.parse('2035-01-01T00:00:00.000Z'));
    expect(verified).toEqual(permanentPass);
  });

  it('fails closed when no signing secret is configured', async () => {
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    delete process.env.BETTER_AUTH_SECRET;

    await expect(signGeoBypassToken(ACTIVE_PASS.id)).rejects.toThrow('GEO_BYPASS_SECRET_MISSING');
    expect(
      await verifyGeoBypassToken(token, [ACTIVE_PASS], Date.parse('2026-12-20T00:00:00.000Z')),
    ).toBeNull();
  });

  it('falls back to SUBID_HMAC_SECRET and API_ENCRYPTION_KEY', async () => {
    delete process.env.BETTER_AUTH_SECRET;
    process.env.SUBID_HMAC_SECRET = 'fallback-subid-secret';
    const token = await signGeoBypassToken(ACTIVE_PASS.id);
    expect(
      await verifyGeoBypassToken(token, [ACTIVE_PASS], Date.parse('2026-12-20T00:00:00.000Z')),
    ).toEqual(ACTIVE_PASS);
  });

  it('rejects invalid passId when signing', async () => {
    await expect(signGeoBypassToken('')).rejects.toThrow('INVALID_GEO_PASS_ID');
    await expect(signGeoBypassToken('bad.id')).rejects.toThrow('INVALID_GEO_PASS_ID');
  });

  it('validates token syntax before DB/crypto lookup', () => {
    expect(isGeoBypassTokenSyntaxValid(`pass-1.${'a'.repeat(64)}`)).toBe(true);
    expect(isGeoBypassTokenSyntaxValid('')).toBe(false);
    expect(isGeoBypassTokenSyntaxValid('no-dot')).toBe(false);
    expect(isGeoBypassTokenSyntaxValid('pass-1.short')).toBe(false);
    expect(isGeoBypassTokenSyntaxValid(`pass-1.${'z'.repeat(64)}`)).toBe(false);
  });

  it('extractCookieValue parses cookies safely without regex', () => {
    expect(extractCookieValue(null, GEO_BYPASS_COOKIE_NAME)).toBeNull();
    expect(extractCookieValue('foo=bar; other=1', GEO_BYPASS_COOKIE_NAME)).toBeNull();
    expect(
      extractCookieValue(`foo=bar; ${GEO_BYPASS_COOKIE_NAME}=abc.123; baz=1`, GEO_BYPASS_COOKIE_NAME),
    ).toBe('abc.123');
    expect(
      extractCookieValue(`${GEO_BYPASS_COOKIE_NAME}=abc%2E123`, GEO_BYPASS_COOKIE_NAME),
    ).toBe('abc.123');
    expect(
      extractCookieValue(`${GEO_BYPASS_COOKIE_NAME}=%E0%A4%A`, GEO_BYPASS_COOKIE_NAME),
    ).toBe('%E0%A4%A');
  });

  it('computePassMaxAgeSeconds caps default at 90 days and enforces >= 60s floor', () => {
    const now = Date.parse('2026-12-15T00:00:00.000Z');
    expect(computePassMaxAgeSeconds(null, now)).toBe(7_776_000);
    expect(computePassMaxAgeSeconds('2026-12-16T00:00:00.000Z', now)).toBe(86_400);
    expect(computePassMaxAgeSeconds('2026-12-15T00:00:10.000Z', now)).toBe(60);
    expect(computePassMaxAgeSeconds('not-a-date', now)).toBe(60);
  });
});
