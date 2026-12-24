import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { OutboxRow } from '../outbox-failure-handler';

const mockSendEmail = vi.fn();
const mockRenderEmail = vi.fn();
const mockHandleOutboxFailure = vi.fn();
const mockLoggerInfo = vi.fn();
const mockLoggerError = vi.fn();

vi.mock('../sender', () => ({
  sendEmail: (...args: unknown[]) => mockSendEmail(...args),
}));

vi.mock('../render-email', () => ({
  renderEmail: (...args: unknown[]) => mockRenderEmail(...args),
}));

vi.mock('../outbox-failure-handler', () => ({
  handleOutboxFailure: (...args: unknown[]) => mockHandleOutboxFailure(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: (...args: unknown[]) => mockLoggerInfo(...args),
    error: (...args: unknown[]) => mockLoggerError(...args),
    warn: vi.fn(),
  },
}));

import { enqueueWelcomeEmail, flushOutbox, STALE_OUTBOX_AGE_SEC } from '../outbox';

function makeMockD1(options: {
  rows?: OutboxRow[] | undefined;
  runThrows?: unknown;
} = {}) {
  const runMock = vi.fn(async () => {
    if (options.runThrows !== undefined) {
      throw options.runThrows;
    }
    return { success: true };
  });
  const allMock = vi.fn(async () => ({ results: options.rows }));
  const bindMock = vi.fn(() => ({
    run: runMock,
    all: allMock,
  }));
  const prepareMock = vi.fn(() => ({
    bind: bindMock,
  }));

  return {
    db: { prepare: prepareMock } as unknown as D1Database,
    prepareMock,
    bindMock,
    runMock,
    allMock,
  };
}

const SAMPLE_ROW: OutboxRow = {
  id: 'row-1',
  to_email: 'ceo@example.com',
  template: 'welcome',
  payload: JSON.stringify({ name: 'Alice' }),
  attempts: 1,
};

describe('email outbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRenderEmail.mockReturnValue({
      html: '<p>Welcome</p>',
      text: 'Welcome',
      subject: 'Welcome to Sophia',
    });
    mockSendEmail.mockResolvedValue({ success: true });
    mockHandleOutboxFailure.mockResolvedValue(undefined);
  });

  describe('enqueueWelcomeEmail', () => {
    it('inserts a pending outbox row and logs info', async () => {
      const { db, prepareMock, runMock } = makeMockD1();

      await enqueueWelcomeEmail(db, {
        paymentId: 'pay-1',
        toEmail: 'ceo@example.com',
        template: 'welcome' as never,
        payload: { name: 'Alice' },
      });

      expect(prepareMock).toHaveBeenCalledWith(expect.stringContaining('INSERT OR IGNORE'));
      expect(runMock).toHaveBeenCalledTimes(1);
      expect(mockLoggerInfo).toHaveBeenCalledWith(
        '[EmailOutbox] Enqueued',
        expect.objectContaining({ paymentId: 'pay-1' }),
      );
    });

    it('logs enqueue errors without throwing (Error and non-Error)', async () => {
      const { db: db1 } = makeMockD1({ runThrows: new Error('insert failed') });
      await enqueueWelcomeEmail(db1, {
        paymentId: 'pay-2',
        toEmail: 'ceo@example.com',
        template: 'welcome' as never,
        payload: {},
      });
      expect(mockLoggerError).toHaveBeenCalledWith('[EmailOutbox] Enqueue failed', expect.any(Error));

      const { db: db2 } = makeMockD1({ runThrows: 'raw-db-error' });
      await enqueueWelcomeEmail(db2, {
        paymentId: 'pay-3',
        toEmail: 'ceo@example.com',
        template: 'welcome' as never,
        payload: {},
      });
      expect(mockLoggerError).toHaveBeenCalledWith(
        '[EmailOutbox] Enqueue failed',
        expect.objectContaining({ message: 'raw-db-error' }),
      );
    });
  });

  describe('flushOutbox', () => {
    it('returns zero sent/failed and full skipped count when no rows are locked', async () => {
      const { db } = makeMockD1({ rows: undefined });

      const summary = await flushOutbox(db);

      expect(summary).toEqual({ sent: 0, failed: 0, skipped: 20 });
    });

    it('marks sent rows and delegates send failures to handleOutboxFailure', async () => {
      const rows: OutboxRow[] = [
        SAMPLE_ROW,
        { ...SAMPLE_ROW, id: 'row-2' },
        { ...SAMPLE_ROW, id: 'row-3' },
      ];
      const { db } = makeMockD1({ rows });
      mockSendEmail
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: false, error: 'SMTP 429' })
        .mockResolvedValueOnce({ success: false });

      const summary = await flushOutbox(db);

      expect(summary).toEqual({ sent: 1, failed: 2, skipped: 17 });
      expect(mockHandleOutboxFailure).toHaveBeenCalledWith(
        db,
        rows[1],
        'SMTP 429',
        expect.any(Number),
      );
      expect(mockHandleOutboxFailure).toHaveBeenCalledWith(
        db,
        rows[2],
        'Unknown',
        expect.any(Number),
      );
    });

    it('catches processing exceptions and records failure via handleOutboxFailure', async () => {
      const badRow: OutboxRow = { ...SAMPLE_ROW, id: 'row-bad', payload: '{bad-json' };
      const throwNonErrorRow: OutboxRow = { ...SAMPLE_ROW, id: 'row-str' };
      const { db } = makeMockD1({ rows: [badRow, throwNonErrorRow] });
      mockRenderEmail.mockImplementationOnce(() => {
        throw 'render-string-fail';
      });

      const summary = await flushOutbox(db);

      expect(summary).toEqual({ sent: 0, failed: 2, skipped: 18 });
      expect(mockHandleOutboxFailure).toHaveBeenCalledTimes(2);
      expect(mockHandleOutboxFailure).toHaveBeenLastCalledWith(
        db,
        throwNonErrorRow,
        'render-string-fail',
        expect.any(Number),
      );
    });

    it('force-releases processing lock when handleOutboxFailure throws (Error and non-Error)', async () => {
      const rows: OutboxRow[] = [
        { ...SAMPLE_ROW, id: 'row-f1', payload: '{bad' },
        { ...SAMPLE_ROW, id: 'row-f2', payload: '{bad' },
      ];
      const { db, prepareMock } = makeMockD1({ rows });
      mockHandleOutboxFailure
        .mockRejectedValueOnce(new Error('handler boom'))
        .mockRejectedValueOnce('handler-string-boom');

      const summary = await flushOutbox(db);

      expect(summary).toEqual({ sent: 0, failed: 2, skipped: 18 });
      expect(mockLoggerError).toHaveBeenCalledWith(
        '[EmailOutbox] handleFailure threw, force-releasing lock',
        { id: 'row-f1', cause: 'handler boom' },
      );
      expect(mockLoggerError).toHaveBeenCalledWith(
        '[EmailOutbox] handleFailure threw, force-releasing lock',
        { id: 'row-f2', cause: 'handler-string-boom' },
      );
      expect(prepareMock).toHaveBeenCalledWith(
        expect.stringContaining("SET status='pending', locked_at=NULL"),
      );
    });

    it('expires stale pending rows (>48h old) without calling sendEmail while still delivering fresh rows', async () => {
      const now = Math.floor(Date.now() / 1000);
      interface StatefulRow extends OutboxRow {
        status: string;
        next_retry_at: number;
        locked_at: number | null;
        last_error: string | null;
        created_at: number;
      }
      const table: StatefulRow[] = [
        {
          ...SAMPLE_ROW,
          id: 'row-stale',
          to_email: 'stale@example.com',
          status: 'pending',
          next_retry_at: now - STALE_OUTBOX_AGE_SEC - 3600,
          locked_at: null,
          last_error: null,
          created_at: now - STALE_OUTBOX_AGE_SEC - 3600, // 49h ago
        },
        {
          ...SAMPLE_ROW,
          id: 'row-fresh',
          to_email: 'fresh@example.com',
          status: 'pending',
          next_retry_at: now - 600,
          locked_at: null,
          last_error: null,
          created_at: now - 600, // 10m ago
        },
      ];

      const statefulDb = {
        prepare: vi.fn((sql: string) => ({
          bind: vi.fn((...params: unknown[]) => ({
            run: vi.fn(async () => {
              if (sql.includes("last_error = 'EXPIRED_STALE_OUTBOX_ROW'")) {
                const cutoff = params[0] as number;
                for (const r of table) {
                  if (r.status === 'pending' && r.created_at > 0 && r.created_at < cutoff) {
                    r.status = 'failed';
                    r.locked_at = null;
                    r.last_error = 'EXPIRED_STALE_OUTBOX_ROW';
                  }
                }
              } else if (sql.includes("SET status = 'processing'")) {
                const [lockTs, staleLockTs] = params as [number, number];
                for (const r of table) {
                  if (
                    r.status === 'pending' &&
                    r.next_retry_at <= lockTs &&
                    (r.locked_at === null || r.locked_at < staleLockTs)
                  ) {
                    r.status = 'processing';
                    r.locked_at = lockTs;
                  }
                }
              } else if (sql.includes("SET status='sent'")) {
                const id = params[1] as string;
                const found = table.find((r) => r.id === id);
                if (found) {
                  found.status = 'sent';
                  found.locked_at = null;
                  found.last_error = null;
                }
              }
              return { success: true };
            }),
            all: vi.fn(async () => {
              const lockTs = params[0] as number;
              return {
                results: table.filter((r) => r.status === 'processing' && r.locked_at === lockTs),
              };
            }),
          })),
        })),
      } as unknown as D1Database;

      const summary = await flushOutbox(statefulDb);

      expect(summary).toEqual({ sent: 1, failed: 0, skipped: 19 });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(mockSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'fresh@example.com' }),
      );
      expect(table.find((r) => r.id === 'row-stale')).toMatchObject({
        status: 'failed',
        locked_at: null,
        last_error: 'EXPIRED_STALE_OUTBOX_ROW',
      });
      expect(table.find((r) => r.id === 'row-fresh')).toMatchObject({
        status: 'sent',
        last_error: null,
      });
    });
  });
});
