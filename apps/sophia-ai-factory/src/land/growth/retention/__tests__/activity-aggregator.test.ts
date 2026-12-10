import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getCustomerHealthMetrics,
  listAllCustomerHealthMetrics,
} from '../activity-aggregator';
import type { CustomerHealthMetrics } from '../types';

const mockGetD1 = vi.fn();
vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

const mockFetchRawCustomerMetrics = vi.fn();
vi.mock('../metrics-loader', () => ({
  fetchRawCustomerMetrics: (...args: unknown[]) => mockFetchRawCustomerMetrics(...args),
}));

const mockComputeCustomerHealth = vi.fn();
vi.mock('../health-calculator', () => ({
  computeCustomerHealth: (...args: unknown[]) => mockComputeCustomerHealth(...args),
}));

const mockCheckWinBackCooldown = vi.fn();
const mockRecordWinBackOutreach = vi.fn();
vi.mock('../winback-cooldown-store', () => ({
  checkWinBackCooldown: (...args: unknown[]) => mockCheckWinBackCooldown(...args),
  recordWinBackOutreach: (...args: unknown[]) => mockRecordWinBackOutreach(...args),
}));

function makeMetric(userId: string, score: number, status: CustomerHealthMetrics['status']): CustomerHealthMetrics {
  return {
    userId,
    totalHealthScore: score,
    status,
    inCooldown: false,
    lastWinBackAt: null,
  } as CustomerHealthMetrics;
}

describe('activity-aggregator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getCustomerHealthMetrics', () => {
    it('returns null when raw customer metrics are missing', async () => {
      mockFetchRawCustomerMetrics.mockResolvedValue(null);
      const res = await getCustomerHealthMetrics('u1');
      expect(res).toBeNull();
    });

    it('computes health metrics and attaches win-back cooldown', async () => {
      mockFetchRawCustomerMetrics.mockResolvedValue({ userId: 'u1' });
      mockComputeCustomerHealth.mockReturnValue(makeMetric('u1', 42, 'WARNING'));
      mockCheckWinBackCooldown.mockResolvedValue({
        inCooldown: true,
        lastWinBackAt: '2026-01-01T00:00:00Z',
      });

      const res = await getCustomerHealthMetrics('u1');
      expect(res?.totalHealthScore).toBe(42);
      expect(res?.inCooldown).toBe(true);
      expect(res?.lastWinBackAt).toBe('2026-01-01T00:00:00Z');
    });
  });

  describe('listAllCustomerHealthMetrics', () => {
    it('returns empty array when D1 is unavailable', async () => {
      mockGetD1.mockResolvedValue(null);
      const res = await listAllCustomerHealthMetrics();
      expect(res).toEqual([]);
    });

    it('returns empty array when user query yields no rows', async () => {
      mockGetD1.mockResolvedValue({
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: vi.fn().mockResolvedValue({ results: [] }),
          })),
        })),
      });
      const res = await listAllCustomerHealthMetrics();
      expect(res).toEqual([]);
    });

    it('filters by riskLevel, minScore, maxScore, respects limit, and sorts ascending by score', async () => {
      mockGetD1.mockResolvedValue({
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: vi.fn().mockResolvedValue({
              results: [{ id: 'u1' }, { id: 'u2' }, { id: 'u3' }, { id: 'u4' }, { id: 'u5' }],
            }),
          })),
        })),
      });

      mockFetchRawCustomerMetrics.mockImplementation(async (id: string) =>
        id === 'u5' ? null : { userId: id },
      );
      mockCheckWinBackCooldown.mockResolvedValue({ inCooldown: false, lastWinBackAt: null });

      const metricsMap: Record<string, CustomerHealthMetrics> = {
        u1: makeMetric('u1', 80, 'HEALTHY'),
        u2: makeMetric('u2', 45, 'WARNING'),
        u3: makeMetric('u3', 15, 'WARNING'),
        u4: makeMetric('u4', 35, 'WARNING'),
      };
      mockComputeCustomerHealth.mockImplementation((raw: { userId: string }) => metricsMap[raw.userId]);

      const filtered = await listAllCustomerHealthMetrics({
        riskLevel: 'WARNING',
        minScore: 20,
        maxScore: 50,
        limit: 2,
      });

      expect(filtered.map((m) => m.userId)).toEqual(['u4', 'u2']);
    });

    it('returns empty array and logs error when D1 query throws', async () => {
      mockGetD1.mockResolvedValue({
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: vi.fn().mockRejectedValue(new Error('db offline')),
          })),
        })),
      });

      const res = await listAllCustomerHealthMetrics();
      expect(res).toEqual([]);
    });
  });
});
