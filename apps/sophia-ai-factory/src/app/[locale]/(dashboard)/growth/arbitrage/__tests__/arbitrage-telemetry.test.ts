import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadArbitrageComputeTelemetry } from '../arbitrage-telemetry';

const mockAll = vi.fn();
const mockBind = vi.fn(() => ({ all: mockAll }));
const mockPrepare = vi.fn(() => ({ bind: mockBind, all: mockAll }));

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: mockPrepare,
  }),
}));

describe('loadArbitrageComputeTelemetry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns honest zeros (never hardcoded 18/42) when userId is null', async () => {
    const telemetry = await loadArbitrageComputeTelemetry(null, 'en');

    expect(telemetry.heygenDispatched).toBe(0);
    expect(telemetry.heygenCapacityPercent).toBe(0);
    expect(telemetry.didDispatched).toBe(0);
    expect(telemetry.didCapacityPercent).toBe(0);
    expect(telemetry.circuitBreakerStatus).toBe('NO TELEMETRY');
    expect(mockPrepare).not.toHaveBeenCalled();
  });

  it('queries D1 videos scoped to userId and computes real provider counts and utilization', async () => {
    mockAll
      .mockResolvedValueOnce({
        results: [
          { provider: 'heygen', status: 'processing', count: 2 },
          { provider: 'heygen', status: 'completed', count: 6 },
          { provider: 'd-id', status: 'pending', count: 1 },
          { provider: 'd-id', status: 'completed', count: 3 },
          { provider: 'other-provider', status: 'completed', count: 5 },
        ],
      })
      .mockResolvedValueOnce({
        results: [
          { service: 'heygen', state: 'CLOSED' },
          { service: 'd-id', state: 'CLOSED' },
        ],
      });

    const telemetry = await loadArbitrageComputeTelemetry('user-real-123', 'en');

    expect(mockBind).toHaveBeenCalledWith('user-real-123');
    expect(mockBind).toHaveBeenCalledWith('byok:user-real-123');
    expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining("key_ref IN ('platform', ?)"));
    expect(telemetry.heygenDispatched).toBe(8);
    expect(telemetry.heygenCapacityPercent).toBe(25);
    expect(telemetry.didDispatched).toBe(4);
    expect(telemetry.didCapacityPercent).toBe(25);
    expect(telemetry.circuitBreakerStatus).toBe('CLOSED (HEALTHY)');
    expect(telemetry.regimeDescription).toContain('12');
    expect(telemetry.heygenDispatched).not.toBe(18);
    expect(telemetry.didDispatched).not.toBe(42);
  });

  it('reports OPEN and HALF-OPEN circuit breaker states honestly in EN and VI', async () => {
    mockAll
      .mockResolvedValueOnce({ results: [] })
      .mockResolvedValueOnce({ results: [{ service: 'heygen', state: 'OPEN' }] });

    const openEn = await loadArbitrageComputeTelemetry('user-1', 'en');
    expect(openEn.circuitBreakerStatus).toBe('OPEN (DEGRADED)');
    expect(openEn.heygenDispatched).toBe(0);

    mockAll
      .mockResolvedValueOnce({ results: [{ provider: null, status: 'completed', count: 1 }] })
      .mockResolvedValueOnce({ results: [{ service: 'heygen', state: 'HALF_OPEN' }] });

    const halfOpenVi = await loadArbitrageComputeTelemetry('user-1', 'vi');
    expect(halfOpenVi.heygenDispatched).toBe(1);
    expect(halfOpenVi.circuitBreakerStatus).toBe('NỬA MỞ (ĐANG THỬ)');
  });

  it('falls back to honest zeros when D1 query throws', async () => {
    mockAll.mockRejectedValueOnce(new Error('D1 offline'));

    const telemetry = await loadArbitrageComputeTelemetry('user-err', 'vi');
    expect(telemetry.heygenDispatched).toBe(0);
    expect(telemetry.didDispatched).toBe(0);
    expect(telemetry.circuitBreakerStatus).toBe('CHƯA CÓ DỮ LIỆU');
  });
});
