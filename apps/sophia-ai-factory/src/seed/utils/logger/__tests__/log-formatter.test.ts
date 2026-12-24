import { describe, it, expect } from 'vitest';
import { formatLogEntry, resolveErrorArgs } from '../log-formatter';

describe('log-formatter', () => {
  describe('formatLogEntry', () => {
    it('formats minimal entry without requestId, metadata, or error', () => {
      const out = formatLogEntry({
        timestamp: '2026-12-11T00:00:00Z',
        level: 'info',
        message: 'Server started',
      });
      expect(out).toBe('[2026-12-11T00:00:00Z] [INFO] Server started');
    });

    it('formats entry with requestId, metadata, and error extras + stack', () => {
      const out = formatLogEntry({
        timestamp: '2026-12-11T00:00:00Z',
        level: 'error',
        requestId: 'req-42',
        message: 'DB failure',
        metadata: { table: 'users' },
        error: {
          name: 'D1Error',
          message: 'timeout',
          code: 'SQLITE_BUSY',
          details: 'locked',
          hint: 'retry',
          stack: 'Error: timeout\n  at query.ts:10',
        },
      });
      expect(out).toContain('[req-42]');
      expect(out).toContain('Metadata: {"table":"users"}');
      expect(out).toContain('Error: D1Error: timeout');
      expect(out).toContain('"code":"SQLITE_BUSY"');
      expect(out).toContain('"details":"locked"');
      expect(out).toContain('"hint":"retry"');
      expect(out).toContain('at query.ts:10');
    });

    it('formats error section without extras or stack', () => {
      const out = formatLogEntry({
        timestamp: '2026-12-11T00:00:00Z',
        level: 'warn',
        message: 'Soft fail',
        error: {
          name: 'WarnError',
          message: 'minor',
        },
      });
      expect(out).toContain('Error: WarnError: minor');
      expect(out).not.toContain('Details:');
    });
  });

  describe('resolveErrorArgs', () => {
    it('passes through Error instance in arg2', () => {
      const err = new Error('boom');
      expect(resolveErrorArgs(err, { a: 1 }, 'req-1')).toEqual({
        err,
        meta: { a: 1 },
        reqId: 'req-1',
      });
    });

    it('extracts embedded Error from metadata record with and without extra keys', () => {
      const err = new Error('embedded');
      const withRest = resolveErrorArgs(
        { error: err, userId: 'u1' },
        'req-2' as unknown as Record<string, unknown>,
        undefined,
      );
      expect(withRest).toEqual({ err, meta: { userId: 'u1' }, reqId: 'req-2' });

      const onlyErr = resolveErrorArgs(
        { error: err },
        'req-3' as unknown as Record<string, unknown>,
        undefined,
      );
      expect(onlyErr).toEqual({ err, meta: undefined, reqId: 'req-3' });
    });

    it('treats non-Error object without embedded Error as metadata', () => {
      const res = resolveErrorArgs(
        { foo: 'bar' },
        'req-4' as unknown as Record<string, unknown>,
        undefined,
      );
      expect(res).toEqual({ err: undefined, meta: { foo: 'bar' }, reqId: 'req-4' });
    });

    it('handles undefined arg2', () => {
      expect(resolveErrorArgs(undefined, { k: 'v' }, 'req-5')).toEqual({
        err: undefined,
        meta: { k: 'v' },
        reqId: 'req-5',
      });
    });
  });
});
