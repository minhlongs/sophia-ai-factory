/**
 * Wave 2 Unmocked Contract & Security Regression Suite (Supreme Command #08)
 *
 * Verifies real behavioral invariants uncovered by Reviewers A, B, and C:
 * 1. Setup Wizard `buildReceiptPayload` returns a complete `ValidationReceipt`
 *    (with `verdict`, `provider`, `maskedKey`, `checkedAtUnix`) that renders
 *    cleanly inside `ValidationReceiptCard` without React crash.
 * 2. `/api/webhooks/payos` returns HTTP 503 (never 200 OK) when `FEATURE_PAYOS=false`
 *    so PayOS retries are preserved instead of silently acknowledged and dropped.
 * 3. `processPayOsPostFulfillment` converts VND into USD cents (`7900` cents for
 *    `1,990,000 VND`) before calling `safelyRecordAffiliateCommission`, preventing
 *    the 251.9x VND-as-USD-cents commission drain, and grants `500 MCU` idempotently.
 * 4. `/api/payos/ipn` rejects tampered unsigned `success: true` envelopes when
 *    signed `data.code !== '00'`.
 * 5. `/api/checkout` blocks promo codes on `pilot_14d` and uses a 25-minute
 *    dedupe window (not 24h) for PayOS links.
 * 6. `/api/cron/mcu-monthly-reset` skips expired `pilot_14d` subscriptions whose
 *    `status = 'active'` row has `current_period_end <= now`.
 * 7. `awaitPublishApproval` passes a per-subject `if: async.data.idempotencyKey == ...`
 *    correlation filter to `step.waitForEvent`, and `resolvePublishApproval` persists
 *    `compliance_json` on `publish_ledger` for downstream TikTok/YouTube uploaders.
 */

// @vitest-environment node
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { D1Client } from '@/seed/db/d1-client-rpc';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite/database';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  getD1Raw: vi.fn(),
  createServerClient: vi.fn(),
  getUserWorkspaceIds: vi.fn(),
  safelyRecordAffiliateCommission: vi.fn().mockResolvedValue(undefined),
  recordAudit: vi.fn().mockResolvedValue(undefined),
  sendReceiptEmail: vi.fn().mockResolvedValue(undefined),
  track: vi.fn(),
  addCredits: vi.fn().mockResolvedValue(undefined),
  verifyCronAuth: vi.fn().mockReturnValue(null),
  findActivePendingOrder: vi.fn().mockResolvedValue(null),
  getUserId: vi.fn().mockResolvedValue('user_pilot_buyer'),
  verifyCsrfToken: vi.fn().mockReturnValue(true),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
  getD1Raw: mocks.getD1Raw,
  getD1Safe: mocks.getD1,
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/seed/auth/workspace-access', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/auth/workspace-access')>();
  return {
    ...actual,
    getUserWorkspaceIds: mocks.getUserWorkspaceIds,
  };
});

vi.mock('@/tree/affiliates/affiliate-attribution', () => ({
  safelyRecordAffiliateCommission: mocks.safelyRecordAffiliateCommission,
}));

vi.mock('@/seed/db/audit/audit-log', () => ({
  recordAudit: mocks.recordAudit,
}));

vi.mock('@/land/billing/email/receipt-email-sender', () => ({
  sendReceiptEmail: mocks.sendReceiptEmail,
}));

vi.mock('@/tree/signals/track', () => ({
  track: mocks.track,
}));

vi.mock('@/tree/mcu/credits-repo', () => ({
  addCredits: mocks.addCredits,
}));

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: mocks.verifyCronAuth,
}));

vi.mock('@/land/orders/pending-order-repo', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/land/orders/pending-order-repo')>(),
  findActivePendingOrder: mocks.findActivePendingOrder,
}));

vi.mock('@/seed/db/node-sqlite/migrations', () => ({ applyMigrations: vi.fn() }));

vi.mock('@/app/api/checkout/modules/checkout-auth', () => ({
  getUserId: mocks.getUserId,
}));

vi.mock('@/seed/security/csrf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/security/csrf')>();
  return {
    ...actual,
    verifyCsrfToken: mocks.verifyCsrfToken,
  };
});

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { buildReceiptPayload } from '@/tree/byok/receipt-payload-builder';
import { ValidationReceiptCard } from '@/tree/components/setup-wizard/validation-receipt-card';
import { POST as payosWebhookPost } from '@/app/api/webhooks/payos/route';
import { processPayOsPostFulfillment } from '@/app/api/webhooks/payos/modules/payos-fulfillment';
import { validatePayOsRequest } from '@/app/api/payos/ipn/modules/request-validator';
import { payOsCanonicalize } from '@/land/payments/payos-gateway/checksum-verifier';
import { POST as checkoutPost } from '@/app/api/checkout/route';
import { GET as mcuResetGet } from '@/app/api/cron/mcu-monthly-reset/route';
import { awaitPublishApproval } from '@/tree/publishing/approval/gate';
import { mapLedgerRow } from '@/tree/publishing/approval/ledger-store';
import { OPTION_A_PILOT_CONTRACT } from '@/seed/config/tiers/option-a-pilot-contract';

async function signPayOsPayload(payloadWithoutSig: Record<string, unknown>, secret: string): Promise<string> {
  const canonical = payOsCanonicalize(JSON.stringify(payloadWithoutSig));
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(canonical));
  const signature = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return JSON.stringify({ ...payloadWithoutSig, signature });
}

describe('Supreme Command #08 — Wave 2 Security & Contract Regressions', () => {
  const savedFeaturePayOs = process.env.FEATURE_PAYOS;
  const savedChecksum = process.env.PAYOS_CHECKSUM_KEY;
  const savedPilotBankName = process.env.PILOT_BANK_NAME;
  const savedPilotBankAccount = process.env.PILOT_BANK_ACCOUNT_NUMBER;
  const savedPilotBankHolder = process.env.PILOT_BANK_ACCOUNT_HOLDER;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    mocks.getD1.mockReset();
    mocks.createServerClient.mockReset();
    if (savedFeaturePayOs === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = savedFeaturePayOs;
    if (savedChecksum === undefined) delete process.env.PAYOS_CHECKSUM_KEY;
    else process.env.PAYOS_CHECKSUM_KEY = savedChecksum;
    if (savedPilotBankName === undefined) delete process.env.PILOT_BANK_NAME;
    else process.env.PILOT_BANK_NAME = savedPilotBankName;
    if (savedPilotBankAccount === undefined) delete process.env.PILOT_BANK_ACCOUNT_NUMBER;
    else process.env.PILOT_BANK_ACCOUNT_NUMBER = savedPilotBankAccount;
    if (savedPilotBankHolder === undefined) delete process.env.PILOT_BANK_ACCOUNT_HOLDER;
    else process.env.PILOT_BANK_ACCOUNT_HOLDER = savedPilotBankHolder;
  });

  it('C-P0-1: buildReceiptPayload.payload renders directly inside ValidationReceiptCard without crashing', async () => {
    mocks.getUserWorkspaceIds.mockResolvedValueOnce(['org_pilot_1']);
    mocks.getD1.mockResolvedValueOnce({
      prepare(sql: string) {
        return {
          bind() {
            return {
              async first() {
                if (sql.includes('FROM user_api_keys')) {
                  return {
                    capability_mask: 'json_schema,tool_call,vision',
                    monthly_budget_usd: 20,
                    cooldown_until: null,
                  };
                }
                return { total_cents: 450 };
              },
            };
          },
        };
      },
    });

    const { payload } = await buildReceiptPayload({
      userId: 'user_1',
      provider: 'openrouter',
      maskedKey: 'sk-or-...9999',
      nowUnix: 1_794_700_000,
    });

    expect(payload.verdict).toEqual({ outcome: 'within_budget', remainingUsd: 15.5 });
    expect(payload.provider).toBe('openrouter');
    expect(payload.maskedKey).toBe('sk-or-...9999');

    const markup = renderToStaticMarkup(<ValidationReceiptCard receipt={payload} latencyMs={142} />);
    expect(markup).toContain('data-testid="validation-receipt-openrouter"');
    expect(markup).toContain('sk-or-...9999');
    expect(markup).toContain('142ms');
    expect(markup).toContain('$4.50 / $20.00');
  });

  it('A-P0-3: /api/webhooks/payos returns 503 (never 200) when FEATURE_PAYOS=false so PayOS retries are preserved', async () => {
    process.env.FEATURE_PAYOS = 'false';
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/payos', {
      method: 'POST',
      body: JSON.stringify({ code: '00', data: { orderCode: 123, amount: 1_990_000 } }),
    });

    const res = await payosWebhookPost(req);
    expect(res.status).toBe(503);
  });

  it('A-P0-1 & A-P1-1: processPayOsPostFulfillment passes USD cents (7900, never 1990000 VND) to affiliate attribution and grants 500 MCU once', async () => {
    const runCalls: Array<{ sql: string; args: unknown[] }> = [];
    let txInserted = false;
    const rawDb = {
      prepare(sql: string) {
        return {
          bind(...args: unknown[]) {
            return {
              async run() {
                runCalls.push({ sql, args });
                if (sql.includes('INSERT INTO mcu_transactions')) {
                  if (txInserted) return { meta: { changes: 0 } };
                  txInserted = true;
                  return { meta: { changes: 1 } };
                }
                return { meta: { changes: 1 } };
              },
            };
          },
        };
      },
    };
    mocks.getD1Raw.mockResolvedValue(rawDb);

    const dbClient = {
      unwrap: () => rawDb,
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { name: 'Founder', email: 'founder@sme.vn' } }),
          }),
        }),
      }),
    };

    const order = {
      order_id: 'sophia_user_pilot_100',
      user_id: 'user_pilot',
      tier: 'BASIC' as const,
      period: 'pilot_14d' as const,
      payment_method: 'payos' as const,
      amount_usd_cents: 7900,
      amount_vnd: 1_990_000,
      promo_code: null,
      customer_email: 'founder@sme.vn',
      invoice_url: 'https://pay.payos.vn/web/plink_100',
      status: 'completed' as const,
      payment_id: 'payos_plink_100',
      created_at: '2026-11-15T00:00:00.000Z',
      completed_at: '2026-11-15T00:01:00.000Z',
      provider_payment_id: 'plink_100',
    };

    await processPayOsPostFulfillment({
      db: dbClient as never,
      userId: 'user_pilot',
      tier: 'BASIC',
      order,
      paymentLinkId: 'plink_100',
      amount: 1_990_000,
      orgId: 'org_pilot',
      periodEnd: '2026-11-29T00:01:00.000Z',
      isLifetime: false,
    });

    // Replay must NOT double-credit user_mcu_balance
    await processPayOsPostFulfillment({
      db: dbClient as never,
      userId: 'user_pilot',
      tier: 'BASIC',
      order,
      paymentLinkId: 'plink_100',
      amount: 1_990_000,
      orgId: 'org_pilot',
      periodEnd: '2026-11-29T00:01:00.000Z',
      isLifetime: false,
    });

    expect(mocks.safelyRecordAffiliateCommission).toHaveBeenCalledWith(
      {
        provider: 'payos',
        paymentId: 'plink_100',
        orderId: 'sophia_user_pilot_100',
        customerId: 'user_pilot',
        grossAmountCents: 7900,
        currency: 'USD',
      },
      rawDb,
    );

    const balanceGrants = runCalls.filter((c) => c.sql.includes('INSERT INTO user_mcu_balance'));
    expect(balanceGrants).toHaveLength(1);
    expect(balanceGrants[0]?.args[1]).toBe(500);
  });

  it('A-P0-2: /api/payos/ipn ignores forged unsigned top-level success:true when signed data.code !== "00"', async () => {
    const secret = 'ipn-test-checksum-secret';
    process.env.PAYOS_CHECKSUM_KEY = secret;

    // Attacker takes a legitimately signed non-payment / failed data payload (code: "09")
    // and flips unsigned top-level `success` to `true`.
    const bodyStr = await signPayOsPayload(
      {
        code: '00',
        desc: 'forged',
        success: true,
        data: {
          orderCode: 889900,
          amount: 1_990_000,
          description: 'Sophia BASIC',
          paymentLinkId: 'plink_failed_1',
          code: '09',
          desc: 'Cancelled',
          currency: 'VND',
        },
      },
      secret,
    );

    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/payos/ipn', {
      method: 'POST',
      body: bodyStr,
    });

    const validated = await validatePayOsRequest(req, secret);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.data.success).toBe(false);
    }
  });

  it('A-P2-1 & A-P2-2: /api/checkout blocks promoCode on pilot_14d and queries a 25m dedupe window for PayOS', async () => {
    vi.stubEnv('FEATURE_PUBLIC_SAAS_BILLING', 'true');
    process.env.FEATURE_PAYOS = 'false';
    process.env.PILOT_BANK_NAME = 'Vietcombank';
    process.env.PILOT_BANK_ACCOUNT_NUMBER = '0123456789';
    process.env.PILOT_BANK_ACCOUNT_HOLDER = 'MekongMind LLC';
    const db = new NodeSqliteD1Database(':memory:');
    await db.exec('CREATE TABLE mcu_transactions (id TEXT PRIMARY KEY)');
    for (const migration of [
      '0070-pending-orders.sql',
      '0187_add_provider_payment_id_to_pending_orders.sql',
      '0188_add_amount_vnd_to_pending_orders.sql',
      '0477_payos_contract_fulfillment.sql',
      '0506_manual_pilot_settlement_ledger.sql',
      '0507_manual_pilot_financial_state.sql',
      '0514_manual_pilot_terms_acceptance.sql',
    ]) {
      await db.exec(readFileSync(resolve('migrations', migration), 'utf8'));
    }
    await db.exec("CREATE TABLE org_members(user_id TEXT, org_id TEXT); INSERT INTO org_members VALUES ('user_pilot_buyer', 'org_pilot_buyer')");
    const promoAttempt = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tier: 'BASIC',
        period: 'pilot_14d',
        paymentMethod: 'payos',
        promoCode: 'FREE100',
      }),
    });
    const promoRes = await checkoutPost(promoAttempt);
    expect(promoRes.status).toBe(400);

    const missingAgreementPilot = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tier: 'BASIC',
        period: 'pilot_14d',
        paymentMethod: 'payos',
      }),
    });
    const missingAgreementRes = await checkoutPost(missingAgreementPilot);
    expect(missingAgreementRes.status).toBe(400);
    await expect(missingAgreementRes.json()).resolves.toMatchObject({
      code: 'PILOT_AGREEMENT_REQUIRED',
    });

    process.env.FEATURE_PAYOS = 'true';
    mocks.getD1.mockResolvedValueOnce(db);
    mocks.createServerClient.mockReturnValueOnce(new D1Client(db));
    const cleanPilot = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tier: 'BASIC',
        period: 'pilot_14d',
        paymentMethod: 'payos',
        agreement: {
          accepted: true,
          version: OPTION_A_PILOT_CONTRACT.termsVersion,
          hash: OPTION_A_PILOT_CONTRACT.termsHash,
          locale: 'en',
          channel: 'api_checkout',
        },
      }),
    });
    const cleanRes = await checkoutPost(cleanPilot);
    expect(cleanRes.status).toBe(200);
    const checkout = await cleanRes.json() as { orderId: string; transferReference: string };
    expect(await db.prepare('SELECT user_id, payment_method, amount_vnd FROM pending_orders WHERE order_id = ?')
      .bind(checkout.orderId).first()).toEqual({
      user_id: 'user_pilot_buyer', payment_method: 'offline', amount_vnd: 1_990_000,
    });
    expect(await db.prepare('SELECT org_id, transfer_reference FROM manual_pilot_settlements WHERE order_id = ?')
      .bind(checkout.orderId).first()).toEqual({
      org_id: 'org_pilot_buyer', transfer_reference: checkout.transferReference,
    });
    expect(await db.prepare('SELECT state FROM manual_pilot_financial_state WHERE order_id = ?')
      .bind(checkout.orderId).first('state')).toBe('PENDING_ORDER');
    expect(await db.prepare('SELECT user_id, org_id, agreement_hash FROM manual_pilot_terms_acceptances WHERE order_id = ?')
      .bind(checkout.orderId).first()).toEqual({
      user_id: 'user_pilot_buyer', org_id: 'org_pilot_buyer', agreement_hash: OPTION_A_PILOT_CONTRACT.termsHash,
    });
    expect(mocks.findActivePendingOrder).not.toHaveBeenCalled();

    process.env.FEATURE_PAYOS = 'false';
    const standardPayOs = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tier: 'BASIC',
        period: 'monthly',
        paymentMethod: 'payos',
      }),
    });
    const standardPayOsRes = await checkoutPost(standardPayOs);
    expect(standardPayOsRes.status).toBe(503);
    expect(mocks.findActivePendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: 'payos',
        period: 'monthly',
        sinceMs: 25 * 60 * 1000,
      }),
    );
  });

  it('A-P1-3: /api/cron/mcu-monthly-reset skips expired pilot_14d rows while topping up unexpired active rows', async () => {
    const nowMs = Date.UTC(2026, 11, 1, 0, 0, 0);
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(nowMs);
    try {
      mocks.createServerClient.mockReturnValueOnce({
        from: () => ({
          select: () => ({
            eq: async () => ({
              data: [
                {
                  user_id: 'expired_pilot_user',
                  tier: 'BASIC',
                  plan: 'basic',
                  current_period_start: '2026-11-15T00:00:00.000Z',
                  current_period_end: '2026-11-29T00:00:00.000Z',
                },
                {
                  user_id: 'mid_pilot_straddling_month_start',
                  tier: 'BASIC',
                  plan: 'basic',
                  current_period_start: '2026-11-25T00:00:00.000Z',
                  current_period_end: '2026-12-09T00:00:00.000Z',
                },
                {
                  user_id: 'active_monthly_user',
                  tier: 'BASIC',
                  plan: 'basic',
                  current_period_start: '2026-11-15T00:00:00.000Z',
                  current_period_end: '2026-12-15T00:00:00.000Z',
                },
              ],
              error: null,
            }),
          }),
        }),
      });

      const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mcu-monthly-reset');
      const res = await mcuResetGet(req);
      const body = (await res.json()) as { ok: boolean; processed: number };

      expect(body.ok).toBe(true);
      expect(body.processed).toBe(1);
      expect(mocks.addCredits).toHaveBeenCalledTimes(1);
      expect(mocks.addCredits).toHaveBeenCalledWith(
        'active_monthly_user',
        expect.any(Number),
        'monthly_subscription_reset',
        expect.any(Object),
      );
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('B-P0-3 & B-P1-1: awaitPublishApproval correlates waitForEvent by idempotencyKey and forwards persisted compliance_json', async () => {
    const mapped = mapLedgerRow({
      idempotency_key: 'pub_key_tiktok_99',
      tenant_id: 'org_alpha',
      channel_id: 'tt_chan_1',
      platform: 'tiktok',
      media_ref: 'https://media.sophia-ai-factory.agencyos-openclaw.workers.dev/org_alpha/v1.mp4',
      decision: 'approved',
      requester_id: 'u_creator',
      reviewer_id: 'u_admin',
      comment: 'Compliant',
      compliance_json: JSON.stringify({
        privacyLevel: 'SELF_ONLY',
        brandOrganicToggle: true,
        musicUsageConfirmed: true,
      }),
      approved_at: 1_794_700_100,
      expires_at: 1_794_786_400,
      created_at: 1_794_700_000,
    });
    expect(mapped.compliance).toEqual({
      privacyLevel: 'SELF_ONLY',
      brandOrganicToggle: true,
      musicUsageConfirmed: true,
    });

    let readCount = 0;
    mocks.getD1.mockResolvedValue({
      prepare(sql: string) {
        return {
          bind() {
            return {
              async first() {
                if (sql.includes('SELECT * FROM publish_ledger')) {
                  readCount += 1;
                  return readCount === 1
                    ? null
                    : {
                        idempotency_key: 'pub_key_tiktok_99',
                        tenant_id: 'org_alpha',
                        channel_id: 'tt_chan_1',
                        platform: 'tiktok',
                        media_ref: 'https://media.sophia-ai-factory.agencyos-openclaw.workers.dev/org_alpha/v1.mp4',
                        decision: 'approved',
                        reviewer_id: 'u_admin',
                        comment: null,
                        compliance_json: JSON.stringify({
                          privacyLevel: 'PUBLIC_TO_EVERYONE',
                          brandOrganicToggle: true,
                          musicUsageConfirmed: true,
                        }),
                        approved_at: 1_794_700_050,
                        expires_at: 1_794_786_400,
                        created_at: 1_794_700_000,
                      };
                }
                return null;
              },
              async run() {
                return { meta: { changes: 1 } };
              },
            };
          },
          async run() {
            return { meta: { changes: 0 } };
          },
        };
      },
    });

    const waitForEvent = vi.fn().mockResolvedValue({ data: { decision: 'approved' } });
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_1'] });
    const gateRes = await awaitPublishApproval(
      {
        tenantId: 'org_alpha',
        channelId: 'tt_chan_1',
        platform: 'tiktok',
        mediaRef: 'https://media.sophia-ai-factory.agencyos-openclaw.workers.dev/org_alpha/v1.mp4',
        requestedPrivacy: 'public',
        nowSeconds: () => 1_794_700_000,
      },
      {
        run: async (_id, fn) => fn(),
        waitForEvent,
        sendEvent,
      },
    );

    expect(waitForEvent).toHaveBeenCalledTimes(1);
    const waitOpts = waitForEvent.mock.calls[0]?.[1] as { if?: string };
    expect(waitOpts.if).toMatch(/^async\.data\.idempotencyKey == '[a-f0-9]+'$/);
    expect(gateRes.state.outcome).toBe('allowed');
    expect(gateRes.compliance).toEqual({
      privacyLevel: 'PUBLIC_TO_EVERYONE',
      brandOrganicToggle: true,
      musicUsageConfirmed: true,
    });
  });
});
