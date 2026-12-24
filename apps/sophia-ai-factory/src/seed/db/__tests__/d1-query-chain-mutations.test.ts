import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { D1_BATCH_LIMIT, type QueryState } from '../d1-query-chain-executors';
import { execInsert, execUpdate, execUpsert, execDelete } from '../d1-query-chain-mutations';

function makeDb(firstResult: unknown = { id: '1', name: 'A' }, allResults: unknown[] = [{ id: '1' }]): D1Database {
  return {
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        run: vi.fn().mockResolvedValue({ success: true }),
        first: vi.fn().mockResolvedValue(firstResult),
        all: vi.fn().mockResolvedValue({ results: allResults }),
      })),
      first: vi.fn().mockResolvedValue(firstResult),
    })),
  } as unknown as D1Database;
}

function makeState(overrides: Partial<QueryState> = {}): QueryState {
  return {
    db: makeDb(),
    table: 'items',
    selectCols: '*',
    filters: [],
    inFilters: [],
    orFilters: [],
    orderSpecs: [],
    isSingle: false,
    isMaybeSingle: false,
    isCount: false,
    operation: 'insert',
    payload: { id: '1', name: 'Widget' },
    ...overrides,
  };
}

describe('d1-query-chain-mutations', () => {
  describe('execInsert', () => {
    it('enforces D1_BATCH_LIMIT', async () => {
      const rows = Array.from({ length: D1_BATCH_LIMIT + 1 }, (_, i) => ({ id: String(i) }));
      const res = await execInsert(makeState({ payload: rows }));
      expect(res.error?.code).toBe('BATCH_LIMIT_EXCEEDED');
    });

    it('inserts without re-fetching when returnCols is omitted and selectCols is *', async () => {
      const res = await execInsert(makeState({ payload: { id: '1' }, isSingle: true }));
      expect(res).toEqual({ data: { id: '1' }, error: null });
    });

    it('fetches inserted row by id, key_hash, email, or rowid fallback when returnCols is set', async () => {
      const byId = await execInsert(makeState({ returnCols: 'id, name', payload: { id: '1' } }));
      expect(byId.error).toBeNull();

      const byKeyHash = await execInsert(
        makeState({ returnCols: 'id', payload: { key_hash: 'h1' } }),
      );
      expect(byKeyHash.error).toBeNull();

      const byEmail = await execInsert(
        makeState({ returnCols: 'id', payload: { email: 'a@b.com' } }),
      );
      expect(byEmail.error).toBeNull();

      const byRowId = await execInsert(
        makeState({ returnCols: 'id', payload: { label: 'no-key' } }),
      );
      expect(byRowId.error).toBeNull();
    });
  });

  describe('execUpdate', () => {
    it('updates without returnCols', async () => {
      const res = await execUpdate(
        makeState({ operation: 'update', payload: { name: 'B' }, filters: [{ col: 'id', op: '=', val: '1' }] }),
      );
      expect(res).toEqual({ data: null, error: null });
    });

    it('updates with isSingle (found and not found) and with returnCols list', async () => {
      const found = await execUpdate(makeState({ operation: 'update', isSingle: true, payload: { name: 'B' } }));
      expect(found.data).toEqual({ id: '1', name: 'A' });

      const notFound = await execUpdate(
        makeState({ db: makeDb(null), operation: 'update', isSingle: true, payload: { name: 'B' } }),
      );
      expect(notFound.error?.message).toBe('No rows updated');

      const list = await execUpdate(
        makeState({ operation: 'update', returnCols: 'id', payload: { name: 'B' } }),
      );
      expect(list.data).toEqual([{ id: '1' }]);
    });
  });

  describe('execUpsert', () => {
    it('enforces D1_BATCH_LIMIT', async () => {
      const rows = Array.from({ length: D1_BATCH_LIMIT + 1 }, (_, i) => ({ id: String(i) }));
      const res = await execUpsert(makeState({ operation: 'upsert', payload: rows }));
      expect(res.error?.code).toBe('BATCH_LIMIT_EXCEEDED');
    });

    it('upserts single row with isSingle fetch and array payload', async () => {
      const single = await execUpsert(
        makeState({ operation: 'upsert', isSingle: true, payload: { id: '1', name: 'X' } }),
      );
      expect(single.data).toEqual({ id: '1', name: 'A' });

      const batch = await execUpsert(
        makeState({ operation: 'upsert', payload: [{ id: '1', name: 'X' }, { id: '2', name: 'Y' }] }),
      );
      expect(batch.data).toEqual([{ id: '1', name: 'X' }, { id: '2', name: 'Y' }]);
    });
  });

  describe('execDelete', () => {
    it('deletes rows with WHERE clause', async () => {
      const res = await execDelete(
        makeState({ operation: 'delete', filters: [{ col: 'id', op: '=', val: '1' }] }),
      );
      expect(res).toEqual({ data: null, error: null });
    });
  });
});
