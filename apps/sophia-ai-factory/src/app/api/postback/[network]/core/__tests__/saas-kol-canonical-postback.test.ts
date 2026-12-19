/**
 * Canonical postback & SubID tracking tests for SaaS KOL networks:
 * Dub Partners (`dub`, `dub-partners`), FirstPromoter (`firstpromoter`), and Tolt (`tolt`).
 *
 * @module app/api/postback/[network]/core/__tests__/saas-kol-canonical-postback.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { computeHmacSha256Hex } from '@/land/postback/hmac-verifier';
import {
  buildNetworkTrackedUrl,
  detectAffiliateNetwork,
} from '@/tree/affiliates/subid-tracker';

vi.mock('@/land/affiliates/credentials', () => ({
  getCredentials: vi.fn(),
}));

import { getCredentials } from '@/land/affiliates/credentials';
import { KNOWN_NETWORKS } from '../types';
import { verifyPostbackSignature } from '../signature-verifier';

type FakeD1 = ReturnType<typeof createFakeD1>;
type Creds = Awaited<ReturnType<typeof getCredentials>>;

const WEBHOOK_SECRET = 'whsec_saas_kol_test_secret_2026';

function createTrackingD1(): FakeD1 {
  const tracking = readFileSync(
    resolve(process.cwd(), 'migrations/0082-edge-tracking.sql'),
    'utf8',
  );
  return createFakeD1([tracking]);
}

async function seedLink(db: FakeD1, linkId: string, tenantId: string): Promise<void> {
  await db
    .prepare('INSERT INTO tracking_links (id, tenant_id, destination_url) VALUES (?, ?, ?)')
    .bind(linkId, tenantId, 'https://dub.co/saas-offer')
    .run();
}

function mockWebhookSecrets(secrets: Record<string, Record<string, string>>): void {
  vi.mocked(getCredentials).mockImplementation(async (_db, tenantId, network) => {
    const secret = secrets[tenantId]?.[network];
    if (!secret) return null;
    return { network, webhook_secret: secret } as unknown as Creds;
  });
}

async function computeHmacSha256Base64(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return Buffer.from(new Uint8Array(sig)).toString('base64');
}

describe('KNOWN_NETWORKS allowlist (SaaS KOL networks)', () => {
  it('includes dub, dub-partners, firstpromoter, and tolt', () => {
    expect(KNOWN_NETWORKS.has('dub')).toBe(true);
    expect(KNOWN_NETWORKS.has('dub-partners')).toBe(true);
    expect(KNOWN_NETWORKS.has('firstpromoter')).toBe(true);
    expect(KNOWN_NETWORKS.has('tolt')).toBe(true);
  });
});

describe('verifyPostbackSignature for dub, firstpromoter, and tolt', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.POSTBACK_SIGNATURE_VERIFICATION_ENABLED;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  const cases: Array<{
    network: string;
    dbNetwork: string;
    headerName: string;
    altHeaderName?: string;
  }> = [
    { network: 'dub', dbNetwork: 'dub', headerName: 'dub-signature', altHeaderName: 'x-dub-signature' },
    { network: 'dub-partners', dbNetwork: 'dub', headerName: 'dub-signature', altHeaderName: 'x-dub-signature' },
    { network: 'firstpromoter', dbNetwork: 'firstpromoter', headerName: 'x-firstpromoter-signature' },
    { network: 'tolt', dbNetwork: 'tolt', headerName: 'x-tolt-signature' },
  ];

  for (const tc of cases) {
    describe(`network=${tc.network}`, () => {
      it('accepts valid hex, sha256= prefixed hex, and base64 HMAC-SHA256 signatures', async () => {
        const db = createTrackingD1();
        await seedLink(db, 'linkKOL1', 'tenant-kol');
        mockWebhookSecrets({ 'tenant-kol': { [tc.dbNetwork]: WEBHOOK_SECRET } });

        const payload = { link_id: 'linkKOL1', event: 'sale.created', amount: 4900 };
        const rawBody = JSON.stringify(payload);
        const hexSig = await computeHmacSha256Hex(WEBHOOK_SECRET, rawBody);
        const base64Sig = await computeHmacSha256Base64(WEBHOOK_SECRET, rawBody);

        const variants: Array<{ header: string; sig: string }> = [
          { header: tc.headerName, sig: hexSig },
          { header: tc.headerName, sig: `sha256=${hexSig}` },
          { header: tc.headerName, sig: base64Sig },
          { header: 'x-signature', sig: `sha256=${hexSig}` },
        ];
        if (tc.altHeaderName) {
          variants.push({ header: tc.altHeaderName, sig: hexSig });
        }

        for (const variant of variants) {
          const req = new NextRequest(`http://localhost/api/postback/${tc.network}`, {
            method: 'POST',
            headers: {
              [variant.header]: variant.sig,
              'content-type': 'application/json',
            },
            body: rawBody,
          });
          const valid = await verifyPostbackSignature(
            db as unknown as D1Database,
            tc.network,
            'linkKOL1',
            rawBody,
            req,
            payload,
          );
          expect(valid).toBe(true);
        }
      });

      it('rejects invalid and missing signatures', async () => {
        const db = createTrackingD1();
        await seedLink(db, 'linkKOL1', 'tenant-kol');
        mockWebhookSecrets({ 'tenant-kol': { [tc.dbNetwork]: WEBHOOK_SECRET } });

        const payload = { link_id: 'linkKOL1', event: 'sale.created', amount: 4900 };
        const rawBody = JSON.stringify(payload);
        const wrongSig = await computeHmacSha256Hex('wrong_secret', rawBody);

        const invalidReq = new NextRequest(`http://localhost/api/postback/${tc.network}`, {
          method: 'POST',
          headers: {
            [tc.headerName]: `sha256=${wrongSig}`,
            'content-type': 'application/json',
          },
          body: rawBody,
        });
        expect(
          await verifyPostbackSignature(
            db as unknown as D1Database,
            tc.network,
            'linkKOL1',
            rawBody,
            invalidReq,
            payload,
          ),
        ).toBe(false);

        const missingReq = new NextRequest(`http://localhost/api/postback/${tc.network}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: rawBody,
        });
        expect(
          await verifyPostbackSignature(
            db as unknown as D1Database,
            tc.network,
            'linkKOL1',
            rawBody,
            missingReq,
            payload,
          ),
        ).toBe(false);
      });
    });
  }
});

describe('subid-tracker DUB and TOLT detection & tracking params', () => {
  it('detects DUB from dub_id=, dub.co, and dub.sh URLs', () => {
    expect(detectAffiliateNetwork('https://app.example.com?dub_id=abc')).toBe('DUB');
    expect(detectAffiliateNetwork('https://dub.co/tool')).toBe('DUB');
    expect(detectAffiliateNetwork('https://dub.sh/offer')).toBe('DUB');
  });

  it('detects TOLT from tolt.io (even with via=), tolt.co, and tolt_referral= URLs', () => {
    expect(detectAffiliateNetwork('https://tool.tolt.io/?via=kol')).toBe('TOLT');
    expect(detectAffiliateNetwork('https://app.example.com?tolt_referral=xyz')).toBe('TOLT');
    expect(detectAffiliateNetwork('https://tolt.co/partner')).toBe('TOLT');
  });

  it('preserves REWARDFUL detection for generic via= URLs without tolt/dub markers', () => {
    expect(detectAffiliateNetwork('https://saas.example.com/?via=creator')).toBe('REWARDFUL');
  });

  it('injects via + dub_id for DUB URLs', () => {
    const tracked = buildNetworkTrackedUrl({
      targetUrl: 'https://dub.co/tool',
      affiliateCode: 'kol42',
      subId: 'vid99',
    });
    const parsed = new URL(tracked);
    expect(parsed.searchParams.get('via')).toBe('kol42');
    expect(parsed.searchParams.get('dub_id')).toBe('vid99');
  });

  it('injects via + tolt_id for TOLT URLs', () => {
    const tracked = buildNetworkTrackedUrl({
      targetUrl: 'https://tool.tolt.io/?via=kol',
      affiliateCode: 'kol42',
      subId: 'vid99',
    });
    const parsed = new URL(tracked);
    expect(parsed.searchParams.get('via')).toBe('kol42');
    expect(parsed.searchParams.get('tolt_id')).toBe('vid99');
  });
});
