import { describe, it, expect } from 'vitest';
import { nowPaymentsCanonicalize, verifyIpnSignature } from '../ipn-verifier';

const TEST_SECRET = 'test-nowpayments-ipn-secret-512';

async function signSha512(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('nowPaymentsCanonicalize', () => {
  it('recursively sorts nested object keys without dropping nested properties', () => {
    const rawBody = JSON.stringify({
      z: 1,
      a: {
        nested_z: 'last',
        nested_a: 'first',
        deep: { c: 3, b: 2, a: 1 },
      },
      m: 'mid',
    });

    const canonical = nowPaymentsCanonicalize(rawBody);

    expect(canonical).toBe(
      '{"a":{"deep":{"a":1,"b":2,"c":3},"nested_a":"first","nested_z":"last"},"m":"mid","z":1}',
    );
  });

  it('recursively sorts objects inside arrays while preserving primitives and nulls', () => {
    const rawBody = JSON.stringify({
      items: [{ z: 2, a: 1 }, 'text', null, 42],
      flag: true,
    });

    const canonical = nowPaymentsCanonicalize(rawBody);

    expect(canonical).toBe('{"flag":true,"items":[{"a":1,"z":2},"text",null,42]}');
  });

  it('handles __proto__ keys safely without polluting Object.prototype', () => {
    const rawBody = '{"z":1,"meta":{"__proto__":{"polluted":true},"a":2}}';
    const canonical = nowPaymentsCanonicalize(rawBody);

    expect(canonical).toBe('{"meta":{"__proto__":{"polluted":true},"a":2},"z":1}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('throws when payload exceeds maximum nesting depth', () => {
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 25; i++) {
      nested = { child: nested };
    }
    expect(() => nowPaymentsCanonicalize(JSON.stringify(nested))).toThrow(/maximum nesting depth/i);
  });
});

describe('verifyIpnSignature', () => {
  it('verifies valid HMAC-SHA512 over nested JSON payloads regardless of key order', async () => {
    const rawBody = JSON.stringify({
      status: 'finished',
      withdrawal_id: 'wd-123',
      meta: { zeta: 2, alpha: 1 },
      items: [{ second: 'b', first: 'a' }],
    });
    const canonical = nowPaymentsCanonicalize(rawBody);
    const sig = await signSha512(canonical, TEST_SECRET);

    await expect(verifyIpnSignature(rawBody, sig, TEST_SECRET)).resolves.toBe(true);
  });

  it('rejects tampering of nested object values', async () => {
    const original = JSON.stringify({
      status: 'finished',
      withdrawal_id: 'wd-123',
      meta: { amount: 100, currency: 'usd' },
    });
    const sig = await signSha512(nowPaymentsCanonicalize(original), TEST_SECRET);

    const tampered = JSON.stringify({
      status: 'finished',
      withdrawal_id: 'wd-123',
      meta: { amount: 9999, currency: 'usd' },
    });

    await expect(verifyIpnSignature(tampered, sig, TEST_SECRET)).resolves.toBe(false);
  });

  it('returns false cleanly when nested payload exceeds maximum nesting depth', async () => {
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 25; i++) {
      nested = { child: nested };
    }
    await expect(verifyIpnSignature(JSON.stringify(nested), 'a'.repeat(128), TEST_SECRET)).resolves.toBe(false);
  });
});
