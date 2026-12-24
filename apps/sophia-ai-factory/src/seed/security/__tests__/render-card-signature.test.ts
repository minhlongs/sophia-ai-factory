import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { signRenderCardUrl, verifyRenderCardRequest } from '../render-card-signature';

describe('render-card-signature', () => {
  const originalSecret = process.env.RENDER_CARD_SIGNING_SECRET;

  beforeEach(() => {
    process.env.RENDER_CARD_SIGNING_SECRET = 'test-signing-secret-for-cards-32chars';
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.RENDER_CARD_SIGNING_SECRET;
    else process.env.RENDER_CARD_SIGNING_SECRET = originalSecret;
  });

  it('signs and verifies a stateless /api/render/card URL', async () => {
    const url = await signRenderCardUrl(
      'https://aff.mekongmind.com',
      { type: 'cta', title: 'Linear App', coupon: 'SOPHIA20' },
      1_700_000_000,
    );
    expect(url).toBeTruthy();
    const parsed = new URL(url!);
    expect(parsed.pathname).toBe('/api/render/card');

    const ok = await verifyRenderCardRequest(parsed.searchParams, 1_700_000_100);
    expect(ok.valid).toBe(true);

    // Tampering fails verification
    parsed.searchParams.set('coupon', 'FAKE99');
    const tampered = await verifyRenderCardRequest(parsed.searchParams, 1_700_000_100);
    expect(tampered.valid).toBe(false);
    expect(tampered.reason).toBe('INVALID_SIGNATURE');

    // Expiration fails verification
    const expired = await verifyRenderCardRequest(new URL(url!).searchParams, 1_700_009_000);
    expect(expired.valid).toBe(false);
    expect(expired.reason).toBe('EXPIRED_OR_MISSING_SIGNATURE');
  });
});
