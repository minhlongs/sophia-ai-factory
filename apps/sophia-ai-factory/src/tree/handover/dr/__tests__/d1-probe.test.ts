import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { executeD1Probe } from '../d1-probe';

describe('executeD1Probe', () => {
  it('succeeds when write, read, checksum match, and cleanup all succeed', async () => {
    let insertedNonce = '';
    let insertedChecksum = '';

    const db = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('INSERT INTO d1_dr_probes')) {
          return {
            bind: vi.fn((...args: unknown[]) => {
              insertedNonce = String(args[1]);
              insertedChecksum = String(args[3]);
              return { run: vi.fn().mockResolvedValue({ success: true }) };
            }),
          };
        }
        if (sql.includes('SELECT id, nonce')) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({
                id: insertedNonce,
                nonce: insertedNonce,
                checksum: insertedChecksum,
              }),
            })),
          };
        }
        return {
          bind: vi.fn().mockReturnValue({ run: vi.fn().mockResolvedValue({ success: true }) }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
      }),
    } as unknown as D1Database;

    const result = await executeD1Probe(db);
    expect(result.writeProbeSuccessful).toBe(true);
    expect(result.readProbeSuccessful).toBe(true);
    expect(result.checksumMatched).toBe(true);
    expect(result.probeNonce).toContain('dr_probe_');
    expect(result.probeHash.length).toBeGreaterThan(10);
  });

  it('supports read-only/minimal mock statement where insert lacks run and select returns alive=1', async () => {
    const db = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('SELECT id, nonce')) {
          return {
            first: vi.fn().mockResolvedValue({ alive: 1 }),
          };
        }
        return {};
      }),
    } as unknown as D1Database;

    const result = await executeD1Probe(db);
    expect(result.writeProbeSuccessful).toBe(true);
    expect(result.readProbeSuccessful).toBe(true);
    expect(result.checksumMatched).toBe(true);
  });

  it('marks read and checksum failed when select returns null or mismatched checksum', async () => {
    const dbNull = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('INSERT INTO d1_dr_probes')) {
          return { bind: vi.fn().mockReturnValue({ run: vi.fn().mockResolvedValue({ success: true }) }) };
        }
        if (sql.includes('SELECT id, nonce')) {
          return { bind: vi.fn().mockReturnValue({ first: vi.fn().mockResolvedValue(null) }) };
        }
        return { bind: vi.fn().mockReturnValue({ run: vi.fn().mockResolvedValue({ success: true }) }), run: vi.fn().mockResolvedValue({ success: true }) };
      }),
    } as unknown as D1Database;

    const resNull = await executeD1Probe(dbNull);
    expect(resNull.writeProbeSuccessful).toBe(true);
    expect(resNull.readProbeSuccessful).toBe(false);
    expect(resNull.checksumMatched).toBe(false);

    const dbMismatch = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('INSERT INTO d1_dr_probes')) {
          return { bind: vi.fn().mockReturnValue({ run: vi.fn().mockResolvedValue({ success: false }) }) };
        }
        if (sql.includes('SELECT id, nonce')) {
          return {
            bind: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue({ nonce: 'other', checksum: 'wrong' }),
            }),
          };
        }
        return { run: vi.fn().mockRejectedValue(new Error('cleanup failed')) };
      }),
    } as unknown as D1Database;

    const resMismatch = await executeD1Probe(dbMismatch);
    expect(resMismatch.writeProbeSuccessful).toBe(false);
    expect(resMismatch.readProbeSuccessful).toBe(false);
    expect(resMismatch.checksumMatched).toBe(false);
  });

  it('returns false flags without throwing when select has no first() or db throws', async () => {
    const dbNoFirst = {
      prepare: vi.fn(() => ({})),
    } as unknown as D1Database;
    const resNoFirst = await executeD1Probe(dbNoFirst);
    expect(resNoFirst.writeProbeSuccessful).toBe(false);
    expect(resNoFirst.readProbeSuccessful).toBe(false);

    const dbThrows = {
      prepare: vi.fn(() => {
        throw new Error('D1 connection lost');
      }),
    } as unknown as D1Database;
    const resThrows = await executeD1Probe(dbThrows);
    expect(resThrows.writeProbeSuccessful).toBe(false);
    expect(resThrows.readProbeSuccessful).toBe(false);
    expect(resThrows.checksumMatched).toBe(false);
  });
});
