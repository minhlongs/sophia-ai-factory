/**
 * Dual-Rail Payout Route Helpers Tests
 *
 * Verifies deterministic batchId propagation from Idempotency-Key header and body.idempotencyKey.
 *
 * @module app/api/admin/payouts/dual-rail/__tests__/dual-rail-route-helpers.test
 */

import { afterEach, describe, it, expect, vi } from 'vitest';
import { handleDualRailPostRequest } from '../dual-rail-route-helpers';

describe('handleDualRailPostRequest — idempotencyKey plumbing', () => {
  it('propagates header Idempotency-Key into deterministic batchId', async () => {
    const mockD1 = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      }),
    } as unknown as D1Database;

    const res1 = await handleDualRailPostRequest(
      mockD1,
      { action: 'preview', rail: 'USDT' },
      'idem-header-001',
    );
    const res2 = await handleDualRailPostRequest(
      mockD1,
      { action: 'preview', rail: 'USDT' },
      'idem-header-001',
    );

    const json1 = (await res1.json()) as { batch: { batchId: string } };
    const json2 = (await res2.json()) as { batch: { batchId: string } };

    expect(json1.batch.batchId).toBe('BATCH_DUAL_idem-header-001');
    expect(json2.batch.batchId).toBe(json1.batch.batchId);
  });

  it('falls back to body.idempotencyKey when header is omitted', async () => {
    const mockD1 = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      }),
    } as unknown as D1Database;

    const res = await handleDualRailPostRequest(mockD1, {
      action: 'preview',
      idempotencyKey: 'idem-body-002',
    });

    const json = (await res.json()) as { batch: { batchId: string } };
    expect(json.batch.batchId).toBe('BATCH_DUAL_idem-body-002');
  });

  it('falls back to body.idempotencyKey when header is whitespace-only', async () => {
    const mockD1 = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      }),
    } as unknown as D1Database;

    const res = await handleDualRailPostRequest(
      mockD1,
      {
        action: 'preview',
        idempotencyKey: '  idem-body-003  ',
      },
      '   ',
    );

    const json = (await res.json()) as { batch: { batchId: string } };
    expect(json.batch.batchId).toBe('BATCH_DUAL_idem-body-003');
  });
});

function makeMockD1() {
  return {
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnThis(),
      all: vi.fn().mockResolvedValue({ results: [] }),
    }),
  } as unknown as D1Database;
}

describe('handleDualRailPostRequest — VN rail standby guards', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('rejects VietQR CSV export with 403 while VN rails are on standby', async () => {
    process.env.FEATURE_PAYOS = 'false';

    const res = await handleDualRailPostRequest(makeMockD1(), { action: 'export_csv' });

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/standby/i) });
  });

  it('rejects explicit VIETQR rail with 403 while VN rails are on standby', async () => {
    process.env.FEATURE_PAYOS = 'false';

    const res = await handleDualRailPostRequest(makeMockD1(), { action: 'preview', rail: 'VIETQR' });

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: expect.stringMatching(/standby/i) });
  });

  it('coerces COMBINED to USDT when VN rails are on standby', async () => {
    process.env.FEATURE_PAYOS = 'false';

    const res = await handleDualRailPostRequest(makeMockD1(), { action: 'preview' });

    expect(res.status).toBe(200);
    const json = (await res.json()) as { batch: { rail: string } };
    expect(json.batch.rail).toBe('USDT');
  });

  it('allows USDT preview while VN rails are on standby', async () => {
    process.env.FEATURE_PAYOS = 'false';

    const res = await handleDualRailPostRequest(makeMockD1(), { action: 'preview', rail: 'USDT' });

    expect(res.status).toBe(200);
  });

  it('allows VietQR CSV export when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';

    const res = await handleDualRailPostRequest(makeMockD1(), { action: 'export_csv' });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/csv');
  });
});
