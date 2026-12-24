import { NextRequest } from 'next/server';
import { verifyIpnSignature } from '@/tree/clients/nowpayments/ipn-verifier';
import { ipnPayloadSchema, type IpnPayload } from '@/land/billing/ipn-payload-schema';
import { logger } from '@/seed/utils/logger-utility';

export const MAX_BODY_BYTES = 64 * 1024; // 64KB limit

function getCloudflareEnv(): Record<string, unknown> | null {
  try {
    const env = (globalThis as unknown as Record<string, Record<string, unknown>>).__env;
    if (env) return env;
    const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> }>)[Symbol.for('__cloudflare-context__')];
    return ctx?.env ?? null;
  } catch {
    return null;
  }
}

export function getNowPaymentsIpnSecret(): string | null {
  const env = getCloudflareEnv();
  const secret = env?.NOWPAYMENTS_IPN_SECRET;
  if (typeof secret === 'string') return secret;
  return process.env.NOWPAYMENTS_IPN_SECRET ?? null;
}

export type ParseBodyResult =
  | { success: true; rawBody: string }
  | { success: false; status: 400 | 413; error: string };

export async function readAndLimitRequestBody(request: NextRequest): Promise<ParseBodyResult> {
  try {
    const reader = request.body?.getReader();
    if (!reader) {
      return { success: true, rawBody: '' };
    }
    const chunks: Uint8Array[] = [];
    let totalSize = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalSize += value.byteLength;
      if (totalSize > MAX_BODY_BYTES) {
        logger.warn('[NOWPayments Webhook] Payload too large', { size: totalSize });
        return { success: false, status: 413, error: 'Payload too large (max 64KB)' };
      }
      chunks.push(value);
    }
    const rawBody = new TextDecoder().decode(
      chunks.reduce((acc, chunk) => {
        const merged = new Uint8Array(acc.byteLength + chunk.byteLength);
        merged.set(acc, 0);
        merged.set(chunk, acc.byteLength);
        return merged;
      }, new Uint8Array(0)),
    );
    return { success: true, rawBody };
  } catch {
    return { success: false, status: 400, error: 'Failed to read request body' };
  }
}

export type VerifySignatureResult =
  | { success: true; ipn: IpnPayload }
  | { success: false; status: 400; error: string };

function toOptionalString(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  return String(value);
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function normalizeRawIpnPayload(raw: Record<string, unknown>): Record<string, unknown> {
  return {
    payment_id: raw.payment_id != null ? String(raw.payment_id) : '',
    payment_status: raw.payment_status,
    pay_address: toOptionalString(raw.pay_address),
    price_amount: Number(raw.price_amount),
    price_currency: raw.price_currency != null ? String(raw.price_currency) : '',
    pay_amount: toOptionalNumber(raw.pay_amount),
    pay_currency: toOptionalString(raw.pay_currency),
    order_id: toOptionalString(raw.order_id),
    order_description: toOptionalString(raw.order_description),
    invoice_id: toOptionalString(raw.invoice_id),
    actually_paid: toOptionalNumber(raw.actually_paid),
    outcome_amount: toOptionalNumber(raw.outcome_amount),
    outcome_currency: toOptionalString(raw.outcome_currency),
    customer_email: toOptionalString(raw.customer_email),
  };
}

export async function verifyAndParseIpnPayload(
  rawBody: string,
  signature: string | null,
  ipnSecret?: string | null,
): Promise<VerifySignatureResult> {
  if (!signature) {
    logger.warn('[NOWPayments Webhook] Missing x-nowpayments-sig header');
    return { success: false, status: 400, error: 'Missing signature' };
  }

  let rawPayload: Record<string, unknown>;
  try {
    const parsedJson: unknown = JSON.parse(rawBody);
    if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
      return { success: false, status: 400, error: 'Invalid JSON' };
    }
    rawPayload = parsedJson as Record<string, unknown>;
  } catch {
    return { success: false, status: 400, error: 'Invalid JSON' };
  }

  const secret = ipnSecret ?? getNowPaymentsIpnSecret();
  if (!secret) {
    logger.warn('[NOWPayments Webhook] Missing IPN secret during signature verification');
    return { success: false, status: 400, error: 'Invalid signature' };
  }

  let isValid = false;
  try {
    isValid = await verifyIpnSignature(rawBody, signature, secret);
  } catch (err) {
    logger.warn('[NOWPayments Webhook] Web Crypto signature verification failed', {
      error: String(err),
    });
    return { success: false, status: 400, error: 'Invalid signature' };
  }

  if (!isValid) {
    logger.warn('[NOWPayments Webhook] Invalid HMAC-SHA512 signature');
    return { success: false, status: 400, error: 'Invalid signature' };
  }

  const normalized = normalizeRawIpnPayload(rawPayload);
  const parsed = ipnPayloadSchema.safeParse(normalized);
  if (!parsed.success) {
    logger.warn('[NOWPayments Webhook] Invalid payload shape', { errors: parsed.error.flatten() });
    return { success: false, status: 400, error: 'Invalid payload' };
  }

  return { success: true, ipn: parsed.data };
}
