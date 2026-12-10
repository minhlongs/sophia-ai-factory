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

import { enqueueWelcomeEmail, flushOutbox } from '../outbox';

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
  });
});
