import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  sanitizeIdentifier,
  sanitizeCols,
  buildWhere,
  execSelect,
  executeQuery,
  type QueryState,
} from '../d1-query-chain-executors';

vi.mock('@/seed/db/d1-retry', () => ({
  withD1Retry: vi.fn((fn: () => Promise<unknown>) => fn()),
}));

function makeBaseState(overrides: Partial<QueryState> = {}): QueryState {
  const db = {
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        first: vi.fn().mockResolvedValue({ id: '1', meta: '{"a":1}' }),
        all: vi.fn().mockResolvedValue({ results: [{ id: '1' }] }),
        run: vi.fn().mockResolvedValue({ success: true }),
      })),
    })),
  } as unknown as D1Database;

  return {
    db,
    table: 'users',
    selectCols: '*',
    filters: [],
    inFilters: [],
    orFilters: [],
    orderSpecs: [],
    isSingle: false,
    isMaybeSingle: false,
    isCount: false,
    operation: 'select',
    payload: {},
    ...overrides,
  };
}

describe('d1-query-chain-executors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sanitizes valid SQL identifiers and rejects invalid ones', () => {
    expect(sanitizeIdentifier('user_id_1')).toBe('user_id_1');
    expect(sanitizeCols(['id', 'name'])).toEqual(['id', 'name']);
    expect(() => sanitizeIdentifier('users; DROP TABLE')).toThrow('Invalid SQL identifier');
  });

  it('builds WHERE clause for equality, IS NULL, IS NOT NULL, IN, and OR groups', () => {
    const state = makeBaseState({
      filters: [
        { col: 'status', op: '=', val: 'active' },
        { col: 'deleted_at', op: 'IS', val: null },
        { col: 'verified_at', op: 'IS NOT', val: null },
      ],
      inFilters: [{ col: 'role', vals: ['admin', 'editor'] }],
      orFilters: [
        [
          { col: 'tier', op: '=', val: 'PREMIUM' },
          { col: 'tier', op: '=', val: 'ENTERPRISE' },
        ],
      ],
    });

    const { clause, params } = buildWhere(state);
    expect(clause).toBe(
      ' WHERE status = ? AND deleted_at IS NULL AND verified_at IS NOT NULL AND role IN (?, ?) AND (tier = ? OR tier = ?)',
    );
    expect(params).toEqual(['active', 'admin', 'editor', 'PREMIUM', 'ENTERPRISE']);
  });

  it('executes select with ordering, limit, offset, single, maybeSingle, and count', async () => {
    const state = makeBaseState({
      orderSpecs: [{ col: 'created_at', ascending: false }],
      limitVal: 10,
      offsetVal: 5,
      isCount: true,
    });
    const countRes = await execSelect(state);
    expect(countRes.error).toBeNull();

    const singleNotFoundDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue(null),
        })),
      })),
    } as unknown as D1Database;
    const missingRes = await execSelect(makeBaseState({ db: singleNotFoundDb, isSingle: true }));
    expect(missingRes.error).toEqual({ message: 'Row not found', code: 'PGRST116' });

    const maybeRes = await execSelect(makeBaseState({ db: singleNotFoundDb, isMaybeSingle: true }));
    expect(maybeRes).toEqual({ data: null, error: null });
  });

  it('dispatches all operations via executeQuery and catches errors', async () => {
    expect((await executeQuery(makeBaseState({ operation: 'select' }))).error).toBeNull();
    expect(
      (await executeQuery(makeBaseState({ operation: 'insert', payload: { id: '1' } }))).error,
    ).toBeNull();
    expect(
      (await executeQuery(makeBaseState({ operation: 'update', payload: { name: 'A' } }))).error,
    ).toBeNull();
    expect(
      (await executeQuery(makeBaseState({ operation: 'upsert', payload: { id: '1', name: 'A' } }))).error,
    ).toBeNull();
    expect((await executeQuery(makeBaseState({ operation: 'delete' }))).error).toBeNull();

    const unknownRes = await executeQuery(
      makeBaseState({ operation: 'invalid' as QueryState['operation'] }),
    );
    expect(unknownRes.error?.message).toBe('Unknown operation');

    const failDb = {
      prepare: vi.fn(() => {
        throw new Error('D1 crashed');
      }),
    } as unknown as D1Database;
    const errRes = await executeQuery(makeBaseState({ db: failDb }));
    expect(errRes).toEqual({ data: null, error: { message: 'D1 crashed' } });
  });
});
