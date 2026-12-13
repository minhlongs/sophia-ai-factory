/**
 * Dual-Rail Payout Route Helpers Tests
 *
 * Verifies deterministic batchId propagation from Idempotency-Key header and body.idempotencyKey.
 *
 * @module app/api/admin/payouts/dual-rail/__tests__/dual-rail-route-helpers.test
 */

import { describe, it, expect, vi } from 'vitest';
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
