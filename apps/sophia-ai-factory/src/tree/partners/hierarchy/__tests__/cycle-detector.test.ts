import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { detectHierarchyCycle } from '../cycle-detector';

function createGraphDb(edges: Record<string, string[]>) {
  // edges maps master -> sub[]
  const parentOf = new Map<string, string>();
  for (const [master, subs] of Object.entries(edges)) {
    for (const sub of subs) {
      parentOf.set(sub, master);
    }
  }

  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn((id: string) => {
        if (sql.includes('SELECT master_partner_id')) {
          const parent = parentOf.get(id);
          return {
            first: vi.fn().mockResolvedValue(parent ? { master_partner_id: parent } : null),
          };
        }
        const children = (edges[id] ?? []).map((sub) => ({ sub_partner_id: sub }));
        return {
          all: vi.fn().mockResolvedValue({ results: children }),
        };
      }),
    })),
  } as unknown as D1Database;
}

describe('detectHierarchyCycle', () => {
  it('returns true immediately on direct self-reference', async () => {
    const db = createGraphDb({});
    expect(await detectHierarchyCycle(db, 'p1', 'p1')).toBe(true);
  });

  it('detects cycle when subPartner is already an ancestor of masterPartner', async () => {
    // sub_a -> mid -> master_b; proposing master_b -> sub_a forms a cycle
    const db = createGraphDb({
      sub_a: ['mid'],
      mid: ['master_b'],
    });
    expect(await detectHierarchyCycle(db, 'master_b', 'sub_a')).toBe(true);
  });

  it('detects cycle when masterPartner is a descendant of subPartner', async () => {
    // sub_a -> child_1 -> master_b (only searchable via descendant walk if parentOf is absent)
    const db = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn((id: string) => {
          if (sql.includes('SELECT master_partner_id')) {
            return { first: vi.fn().mockResolvedValue(null) };
          }
          if (id === 'sub_a') {
            return { all: vi.fn().mockResolvedValue({ results: [{ sub_partner_id: 'child_1' }] }) };
          }
          if (id === 'child_1') {
            return { all: vi.fn().mockResolvedValue({ results: [{ sub_partner_id: 'master_b' }] }) };
          }
          return { all: vi.fn().mockResolvedValue({ results: [] }) };
        }),
      })),
    } as unknown as D1Database;

    expect(await detectHierarchyCycle(db, 'master_b', 'sub_a')).toBe(true);
  });

  it('returns false for acyclic hierarchy and terminates safely on existing unrelated ancestor loop', async () => {
    // Existing loop a -> b -> a, testing unrelated sub_z
    const db = createGraphDb({
      a: ['b'],
      b: ['a'],
      sub_z: ['leaf_1'],
    });
    expect(await detectHierarchyCycle(db, 'a', 'sub_z')).toBe(false);
  });
});
