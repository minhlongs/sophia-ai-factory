import { createHmac } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { nowPaymentsCanonicalize } from '@/tree/clients/nowpayments/ipn-verifier';
import { verifyAndParseIpnPayload } from './signature-verifier';

function signIpn(payload: Record<string, unknown>, secret: string): { rawBody: string; sig: string } {
  const rawBody = JSON.stringify(payload);
  const canonical = nowPaymentsCanonicalize(rawBody);
  const sig = createHmac('sha512', secret).update(canonical).digest('hex');
  return { rawBody, sig };
}

describe('verifyAndParseIpnPayload (Web Crypto, SDK-independent)', () => {
  const originalApiKey = process.env.NOWPAYMENTS_API_KEY;
  const originalIpnSecret = process.env.NOWPAYMENTS_IPN_SECRET;

  beforeEach(() => {
    delete process.env.NOWPAYMENTS_API_KEY;
    delete process.env.NOWPAYMENTS_IPN_SECRET;
  });

  afterEach(() => {
    if (originalApiKey !== undefined) process.env.NOWPAYMENTS_API_KEY = originalApiKey;
    if (originalIpnSecret !== undefined) process.env.NOWPAYMENTS_IPN_SECRET = originalIpnSecret;
  });

  it('verifies a valid HMAC-SHA512 payload with numeric IDs without NOWPAYMENTS_API_KEY', async () => {
    const secret = 'test-ipn-secret-webcrypto';
    const { rawBody, sig } = signIpn(
      {
        payment_id: 5745459419,
        invoice_id: 987654321,
        payment_status: 'finished',
        price_amount: 199,
        price_currency: 'usd',
        pay_amount: '199.5',
        pay_currency: 'usdttrc20',
        actually_paid: 199.5,
        order_id: 'sophia_user1_1700000000',
        customer_email: null,
      },
      secret,
    );

    const result = await verifyAndParseIpnPayload(rawBody, sig, secret);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.ipn.payment_id).toBe('5745459419');
      expect(result.ipn.invoice_id).toBe('987654321');
      expect(result.ipn.payment_status).toBe('finished');
      expect(result.ipn.pay_amount).toBe(199.5);
    }
  });

  it('rejects tampered signature fail-closed with 400', async () => {
    const secret = 'test-ipn-secret-webcrypto';
    const { rawBody } = signIpn(
      {
        payment_id: 'pay-1',
        payment_status: 'finished',
        price_amount: 199,
        price_currency: 'usd',
      },
      secret,
    );

    const result = await verifyAndParseIpnPayload(rawBody, '0'.repeat(128), secret);
    expect(result).toEqual({ success: false, status: 400, error: 'Invalid signature' });
  });

  it('rejects missing signature with 400', async () => {
    const result = await verifyAndParseIpnPayload('{}', null, 'secret');
    expect(result).toEqual({ success: false, status: 400, error: 'Missing signature' });
  });
});
