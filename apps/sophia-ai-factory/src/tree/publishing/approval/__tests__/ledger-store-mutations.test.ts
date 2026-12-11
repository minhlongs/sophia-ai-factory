import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import type { PublishApprovalSubject } from '../types';

const mockGetD1 = vi.fn();
const mockLoggerError = vi.fn();
const mockEnsurePublishLedgerTable = vi.fn();
const mockComputePublishIdempotencyKey = vi.fn();
const mockToRequesterId = vi.fn();
const mockMapLedgerRow = vi.fn();

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: (...args: unknown[]) => mockLoggerError(...args),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock('../idempotency-key', () => ({
  computePublishIdempotencyKey: (...args: unknown[]) => mockComputePublishIdempotencyKey(...args),
}));

vi.mock('../requester-identity', () => ({
  toRequesterId: (...args: unknown[]) => mockToRequesterId(...args),
}));

vi.mock('../ledger-store', () => ({
  PUBLISH_LEDGER_TABLE: 'publish_approval_ledger',
  ensurePublishLedgerTable: (...args: unknown[]) => mockEnsurePublishLedgerTable(...args),
  mapLedgerRow: (...args: unknown[]) => mockMapLedgerRow(...args),
}));

import { claimPublishApprovalRequest, resolvePublishApproval } from '../ledger-store-mutations';

const SUBJECT: PublishApprovalSubject = {
  tenantId: 'tenant-1',
  channelId: 'chan-1',
  platform: 'youtube',
  mediaRef: 'r2://videos/v1.mp4',
};

const MAPPED_RECORD = {
  idempotencyKey: 'key-1',
  tenantId: 'tenant-1',
  channelId: 'chan-1',
  platform: 'youtube',
  mediaRef: 'r2://videos/v1.mp4',
  decision: 'approved' as const,
  reviewerId: 'rev-1',
  createdAt: 1700000000,
};

function createMockDb(handlers: {
  run?: (sql: string) => Promise<unknown>;
  first?: (sql: string) => Promise<unknown>;
}) {
  const prepare = vi.fn((sql: string) => ({
    bind: vi.fn(() => ({
      run: vi.fn(() => (handlers.run ? handlers.run(sql) : Promise.resolve({ meta: { changes: 1 } }))),
      first: vi.fn(() => (handlers.first ? handlers.first(sql) : Promise.resolve(null))),
    })),
  }));
  return {
    db: { prepare } as unknown as D1Database,
    prepare,
  };
}

describe('ledger-store-mutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnsurePublishLedgerTable.mockResolvedValue(undefined);
    mockComputePublishIdempotencyKey.mockResolvedValue('key-1');
    mockToRequesterId.mockImplementation((id?: string) => id ?? undefined);
    mockMapLedgerRow.mockReturnValue(MAPPED_RECORD);
  });

  describe('claimPublishApprovalRequest', () => {
    it('throws when no overrideDb is provided and getD1 returns null', async () => {
      mockGetD1.mockResolvedValue(null);

      await expect(
        claimPublishApprovalRequest({ ...SUBJECT, expiresAt: 1700003600 }),
      ).rejects.toThrow('D1 database binding not available');
    });

    it('returns claimed: true when INSERT affects 1 row using overrideDb', async () => {
      const { db } = createMockDb({
        run: async () => ({ meta: { changes: 1 } }),
      });

      const res = await claimPublishApprovalRequest(
        { ...SUBJECT, expiresAt: 1700003600, requesterId: 'user-1' },
        db,
      );

      expect(mockEnsurePublishLedgerTable).toHaveBeenCalledWith(db);
      expect(res).toEqual({ claimed: true, key: 'key-1' });
    });

    it('returns claimed: false when duplicate conflict yields 0 changes via getD1 fallback', async () => {
      const { db } = createMockDb({
        run: async () => ({}),
      });
      mockGetD1.mockResolvedValue(db);

      const res = await claimPublishApprovalRequest({ ...SUBJECT, expiresAt: 1700003600 });

      expect(res).toEqual({ claimed: false, key: 'key-1' });
    });
  });

  describe('resolvePublishApproval', () => {
    it('returns DB_UNAVAILABLE failure when D1 binding is missing', async () => {
      mockGetD1.mockResolvedValue(null);

      const res = await resolvePublishApproval({
        subject: SUBJECT,
        decision: 'approved',
        reviewerId: 'rev-1',
      });

      expect(res).toEqual({
        ok: false,
        error: { code: 'DB_UNAVAILABLE', message: 'D1 not available' },
      });
    });

    it('resolves approved decision with compliance payload and returns mapped record', async () => {
      const { db } = createMockDb({
        run: async () => ({ meta: { changes: 1 } }),
        first: async () => ({ idempotency_key: 'key-1' }),
      });

      const res = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
          comment: 'Looks good',
          compliance: { privacyLevel: 'PUBLIC_TO_EVERYONE', musicUsageConfirmed: true },
        },
        db,
      );

      expect(res).toEqual({ ok: true, value: MAPPED_RECORD });
      expect(mockMapLedgerRow).toHaveBeenCalledWith({ idempotency_key: 'key-1' });
    });

    it('resolves rejected decision without compliance via getD1 fallback', async () => {
      const { db } = createMockDb({
        run: async () => ({ meta: { changes: 1 } }),
        first: async () => ({ idempotency_key: 'key-1' }),
      });
      mockGetD1.mockResolvedValue(db);

      const res = await resolvePublishApproval({
        subject: SUBJECT,
        decision: 'rejected',
        reviewerId: 'rev-1',
        compliance: {},
      });

      expect(res.ok).toBe(true);
    });

    it('retries UPDATE without compliance_json when legacy table lacks that column', async () => {
      let attempt = 0;
      const { db, prepare } = createMockDb({
        run: async (sql) => {
          attempt++;
          if (attempt === 1 && sql.includes('compliance_json')) {
            throw new Error('no such column: compliance_json');
          }
          return { meta: { changes: 1 } };
        },
        first: async () => ({ idempotency_key: 'key-1' }),
      });

      const res = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
        },
        db,
      );

      expect(res.ok).toBe(true);
      expect(prepare).toHaveBeenCalledTimes(3);
    });

    it('returns ALREADY_RESOLVED when UPDATE affects 0 rows', async () => {
      const { db } = createMockDb({
        run: async () => ({ meta: { changes: 0 } }),
      });

      const res = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
        },
        db,
      );

      expect(res).toEqual({
        ok: false,
        error: {
          code: 'ALREADY_RESOLVED',
          message: 'This publish approval was already resolved',
        },
      });
    });

    it('returns NOT_FOUND when updated row cannot be read back', async () => {
      const { db } = createMockDb({
        run: async () => ({ meta: { changes: 1 } }),
        first: async () => null,
      });

      const res = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
        },
        db,
      );

      expect(res).toEqual({
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Publish approval row vanished',
        },
      });
    });

    it('returns DB_ERROR and logs when unexpected DB errors occur (Error and non-Error)', async () => {
      const { db: db1 } = createMockDb({
        run: async () => {
          throw new Error('sqlite busy');
        },
      });

      const res1 = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
        },
        db1,
      );
      expect(res1).toEqual({
        ok: false,
        error: { code: 'DB_ERROR', message: 'sqlite busy' },
      });

      const { db: db2 } = createMockDb({
        run: async () => {
          throw 'string-db-failure';
        },
      });

      const res2 = await resolvePublishApproval(
        {
          subject: SUBJECT,
          decision: 'approved',
          reviewerId: 'rev-1',
        },
        db2,
      );
      expect(res2).toEqual({
        ok: false,
        error: { code: 'DB_ERROR', message: 'Unknown DB error' },
      });
      expect(mockLoggerError).toHaveBeenCalledTimes(2);
    });
  });
});
