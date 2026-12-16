/**
 * Legacy ecommerce recorder tests.
 *
 * Proves tenant-scoped, idempotent conversion recording against a real
 * SQLite-backed fake D1 seeded from the REAL 0035 affiliate-engine migration:
 *
 *  1. First write persists the tenant-owned row with a network-namespaced id.
 *  2. Replays of the same network transaction are deduplicated (no second row).
 *  3. Identical raw transaction ids from DIFFERENT networks do not collide.
 *
 * @module land/postback/__tests__/legacy-ecommerce-recorder.test
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  recordLegacyEcommerceConversion,
  namespacedTxnId,
  type LegacyEcommerceReceipt,
} from '../legacy-ecommerce-recorder';

type FakeD1 = ReturnType<typeof createFakeD1>;

function createEngineD1(): FakeD1 {
  const engine = readFileSync(resolve(process.cwd(), 'migrations/0035-affiliate-engine.sql'), 'utf8');
  const cb = readFileSync(resolve(process.cwd(), 'migrations/0022-affiliate-conversions.sql'), 'utf8');
  const attr = readFileSync(
    resolve(process.cwd(), 'migrations/0527_conversion_events_video_attribution.sql'),
    'utf8',
  );
  return createFakeD1([engine, cb, attr]);
}

async function countRows(db: FakeD1): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM conversion_events').first<{ n: number }>();
  return row?.n ?? -1;
}

function receipt(overrides: Partial<LegacyEcommerceReceipt> = {}): LegacyEcommerceReceipt {
  return {
    tenantId: 'tenant-a',
    linkId: 'link_A1',
    clickId: null,
    network: 'tiktok_shop',
    providerTxnId: 'conv-1',
    grossAmountUsd: 25.5,
    commissionUsd: 2.55,
    status: 'pending',
    attributedAtSec: 1_700_000_000,
    ...overrides,
  };
}

describe('recordLegacyEcommerceConversion', () => {
  it('persists a tenant-owned row with a network-namespaced transaction id', async () => {
    const db = createEngineD1();

    const res = await recordLegacyEcommerceConversion(db as unknown as D1Database, receipt());

    expect(res.duplicate).toBe(false);
    const stored = await db
      .prepare('SELECT tenant_id, link_id, network_transaction_id, status FROM conversion_events')
      .first<{ tenant_id: string; link_id: string; network_transaction_id: string; status: string }>();
    expect(stored?.tenant_id).toBe('tenant-a');
    expect(stored?.link_id).toBe('link_A1');
    expect(stored?.network_transaction_id).toBe('tiktok_shop:conv-1');
    expect(stored?.status).toBe('pending');
  });

  it('deduplicates replays of the same network transaction', async () => {
    const db = createEngineD1();

    const first = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'amazon', providerTxnId: 'D-111-222', status: 'approved' }),
    );
    const replay = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'amazon', providerTxnId: 'D-111-222', status: 'approved' }),
    );

    expect(first.duplicate).toBe(false);
    expect(replay.duplicate).toBe(true);
    expect(await countRows(db)).toBe(1);
  });

  it('does not collide identical raw transaction ids across networks', async () => {
    const db = createEngineD1();

    const first = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'SAME-RAW-ID' }),
    );
    const second = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'awin', providerTxnId: 'SAME-RAW-ID' }),
    );

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(false);
    expect(await countRows(db)).toBe(2);
  });

  it('persists video_id and campaign_id attribution columns when supplied', async () => {
    const db = createEngineD1();

    const res = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ videoId: 'vid-99', campaignId: 'cmp-42', providerTxnId: 'conv-vid' }),
    );

    expect(res.duplicate).toBe(false);
    const stored = await db
      .prepare('SELECT video_id, campaign_id FROM conversion_events WHERE network_transaction_id = ?')
      .bind('tiktok_shop:conv-vid')
      .first<{ video_id: string | null; campaign_id: string | null }>();
    expect(stored?.video_id).toBe('vid-99');
    expect(stored?.campaign_id).toBe('cmp-42');
  });

  it('namespaces receipts as {network}:{provider_txn_id}', () => {
    expect(namespacedTxnId('awin', '42')).toBe('awin:42');
  });

  it('supports monotonic transitions pending -> approved -> refunded while keeping the original UUID', async () => {
    const db = createEngineD1();

    const first = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'pending', commissionUsd: 5 }),
    );
    expect(first.duplicate).toBe(false);
    expect(first.statusChanged).toBe(false);
    expect(first.status).toBe('pending');
    expect(first.conversionEventId).toBeTruthy();

    // Duplicate pending is ignored
    const dupPending = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'pending', commissionUsd: 5 }),
    );
    expect(dupPending.duplicate).toBe(true);
    expect(dupPending.statusChanged).toBe(false);
    expect(dupPending.conversionEventId).toBe(first.conversionEventId);

    // pending -> approved transitions in-place
    const approved = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'approved', commissionUsd: 12 }),
    );
    expect(approved.duplicate).toBe(false);
    expect(approved.statusChanged).toBe(true);
    expect(approved.status).toBe('approved');
    expect(approved.conversionEventId).toBe(first.conversionEventId);

    // approved -> pending regression is rejected monotonically
    const regressPending = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'pending', commissionUsd: 12 }),
    );
    expect(regressPending.duplicate).toBe(true);
    expect(regressPending.statusChanged).toBe(false);
    expect(regressPending.conversionEventId).toBe(first.conversionEventId);

    // approved -> refunded transitions in-place
    const refunded = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'refunded', commissionUsd: 12 }),
    );
    expect(refunded.duplicate).toBe(false);
    expect(refunded.statusChanged).toBe(true);
    expect(refunded.status).toBe('refunded');
    expect(refunded.conversionEventId).toBe(first.conversionEventId);

    // refunded -> approved is rejected monotonically
    const reviveApproved = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({ network: 'accesstrade', providerTxnId: 'life-1', status: 'approved', commissionUsd: 12 }),
    );
    expect(reviveApproved.duplicate).toBe(true);
    expect(reviveApproved.statusChanged).toBe(false);
    expect(reviveApproved.conversionEventId).toBe(first.conversionEventId);

    expect(await countRows(db)).toBe(1);
    const stored = await db
      .prepare('SELECT id, status, commission_usd FROM conversion_events WHERE network_transaction_id = ?')
      .bind('accesstrade:life-1')
      .first<{ id: string; status: string; commission_usd: number }>();
    expect(stored?.id).toBe(first.conversionEventId);
    expect(stored?.status).toBe('rejected');
    expect(stored?.commission_usd).toBe(12);
  });

  it('preserves previously approved gross_amount_usd and commission_usd on status-only refund webhook with zero amounts', async () => {
    const db = createEngineD1();

    const approved = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({
        network: 'accesstrade',
        providerTxnId: 'refund-zero-1',
        status: 'approved',
        grossAmountUsd: 150,
        commissionUsd: 15,
      }),
    );
    expect(approved.duplicate).toBe(false);
    expect(approved.conversionEventId).toBeTruthy();

    const refunded = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({
        network: 'accesstrade',
        providerTxnId: 'refund-zero-1',
        status: 'refunded',
        grossAmountUsd: 0,
        commissionUsd: 0,
      }),
    );
    expect(refunded.duplicate).toBe(false);
    expect(refunded.statusChanged).toBe(true);
    expect(refunded.status).toBe('refunded');
    expect(refunded.conversionEventId).toBe(approved.conversionEventId);

    const stored = await db
      .prepare(
        'SELECT status, gross_amount_usd, commission_usd FROM conversion_events WHERE network_transaction_id = ?',
      )
      .bind('accesstrade:refund-zero-1')
      .first<{ status: string; gross_amount_usd: number; commission_usd: number }>();
    expect(stored).toEqual({
      status: 'rejected',
      gross_amount_usd: 150,
      commission_usd: 15,
    });
  });

  it('does not mutate or disclose another tenant row on cross-tenant transaction id collision', async () => {
    const db = createEngineD1();

    const tenantA = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({
        tenantId: 'tenant-a',
        linkId: 'link_A1',
        network: 'accesstrade',
        providerTxnId: 'shared-txn-99',
        status: 'pending',
        grossAmountUsd: 80,
        commissionUsd: 8,
      }),
    );
    expect(tenantA.duplicate).toBe(false);
    expect(tenantA.conversionEventId).toBeTruthy();

    // Tenant B attempts to transition the same network_transaction_id to approved
    const tenantB = await recordLegacyEcommerceConversion(
      db as unknown as D1Database,
      receipt({
        tenantId: 'tenant-b',
        linkId: 'link_B1',
        network: 'accesstrade',
        providerTxnId: 'shared-txn-99',
        status: 'approved',
        grossAmountUsd: 999,
        commissionUsd: 99,
      }),
    );
    expect(tenantB.duplicate).toBe(true);
    expect(tenantB.statusChanged).toBe(false);
    expect(tenantB.conversionEventId).toBeNull();

    // Tenant A's row must remain completely untouched
    const stored = await db
      .prepare(
        'SELECT id, tenant_id, status, gross_amount_usd, commission_usd FROM conversion_events WHERE network_transaction_id = ?',
      )
      .bind('accesstrade:shared-txn-99')
      .first<{
        id: string;
        tenant_id: string;
        status: string;
        gross_amount_usd: number;
        commission_usd: number;
      }>();
    expect(stored).toEqual({
      id: tenantA.conversionEventId,
      tenant_id: 'tenant-a',
      status: 'pending',
      gross_amount_usd: 80,
      commission_usd: 8,
    });
    expect(await countRows(db)).toBe(1);
  });
});
