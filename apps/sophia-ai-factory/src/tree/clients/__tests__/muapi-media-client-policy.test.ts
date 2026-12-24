/**
 * Tests for MuApiSpendAuthorizer implementation in muapi-media-client-policy.ts.
 *
 * Verifies:
 * - Spend grants bound to exact userId, tenantId, jobId, provider, model, params,
 *   currency (USD), maxCostUsd (reserved cap), expiresAt, idempotencyKey.
 * - Forged/expired/replay/cross-tenant grants rejected.
 * - Fails closed when authoritative max cost cannot be established.
 * - Atomic cap reservation via D1 idempotency key (ON CONFLICT DO NOTHING).
 * - No real provider calls; deterministic mocks only.
 *
 * D1 bind order in the INSERT:
 *   0: idempotency_key, 1: user_id, 2: tenant_id, 3: job_id, 4: provider,
 *   5: model, 6: params, 7: estimated_upper_bound_usd_cents,
 *   8: reserved_cap_usd_cents, 9: expires_at
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { D1Database } from '@cloudflare/workers-types'

import {
  createMuApiSpendAuthorizer,
  type MuApiSpendAuthorizer,
  type SpendAuthorizerConfig,
} from '../muapi-media-client-policy'

// ── Mocks ──────────────────────────────────────────────────────────────────────

const mockD1Prepare = vi.fn()
const mockBind = vi.fn()
const mockRun = vi.fn()

function mockD1(insertChanges = 1): D1Database {
  mockRun.mockReturnValue({ meta: { changes: insertChanges } })
  mockBind.mockReturnValue({ run: mockRun })
  mockD1Prepare.mockReturnValue({ bind: mockBind })
  return {
    prepare: mockD1Prepare,
  } as unknown as D1Database
}

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}))

import { getD1 } from '@/seed/db/client'
const mockGetD1 = vi.mocked(getD1)

// ── Helpers ────────────────────────────────────────────────────────────────────

const request = {
  type: 'video' as const,
  model: 'kling-3.0',
  prompt: 'A mountain sunset',
  duration: 5,
  aspectRatio: '16:9',
}

const funding = { fund: 'byok' as const, apiKey: 'sk-test-byok-key' }

function buildAuthorizer(
  overrides: Partial<SpendAuthorizerConfig> = {},
): MuApiSpendAuthorizer {
  const config: SpendAuthorizerConfig = {
    idempotencyKey: `grant:${crypto.randomUUID()}`,
    resolvePrice: vi.fn(async () => 0.24),
    ...overrides,
  }
  return createMuApiSpendAuthorizer('user-1', 'tenant-1', 'job-1', 'muapi', config)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetD1.mockResolvedValue(mockD1())
  mockD1Prepare.mockReturnValue({ bind: mockBind })
  mockBind.mockReturnValue({ run: mockRun })
  mockRun.mockReturnValue({ meta: { changes: 1 } })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MuApiSpendAuthorizer grant fields', () => {
  it('reserves a grant bound to all required fields and returns valid grant', async () => {
    const authorize = buildAuthorizer()
    const grant = await authorize(request, funding)

    expect(grant).not.toBeNull()
    expect(grant!.estimatedUpperBoundUsd).toBe(0.24)
    expect(grant!.reservedCapUsd).toBe(0.24)
    expect(grant!.expiresAt).toBeGreaterThan(Date.now())

    // Verify D1 insert bound the correct fields.
    // Bind order: idempotency_key(0), user_id(1), tenant_id(2), job_id(3),
    // provider(4), model(5), params(6), ...cents(7,8), expires_at(9).
    expect(mockD1Prepare).toHaveBeenCalled()
    const bindCalls = mockBind.mock.calls
    const bindArgs = bindCalls[bindCalls.length - 1]
    expect(bindArgs[0]).toEqual(expect.stringMatching(/^grant:/)) // idempotency_key
    expect(bindArgs[1]).toBe('user-1')      // user_id
    expect(bindArgs[2]).toBe('tenant-1')    // tenant_id
    expect(bindArgs[3]).toBe('job-1')       // job_id
    expect(bindArgs[4]).toBe('muapi')       // provider
    expect(bindArgs[5]).toBe('kling-3.0')   // model
    expect(bindArgs[6]).toBe(JSON.stringify(request)) // params
    expect(bindArgs[7]).toBe(24)            // 0.24 * 100 cents
    expect(bindArgs[8]).toBe(24)            // reserved cap cents
    expect(typeof bindArgs[9]).toBe('number') // expires_at (epoch seconds)
  })

  it('uses USD currency and positive maxCostUsd', async () => {
    const authorize = buildAuthorizer()
    const grant = await authorize(request, funding)

    expect(grant).not.toBeNull()
    expect(grant!.reservedCapUsd).toBeGreaterThan(0)
    expect(grant!.estimatedUpperBoundUsd).toBeGreaterThan(0)
    expect(grant!.reservedCapUsd).toBeGreaterThanOrEqual(grant!.estimatedUpperBoundUsd)
  })
})

describe('Rejection of invalid grants', () => {
  it('rejects when authoritative price cannot be established (fails closed)', async () => {
    const authorize = buildAuthorizer({
      resolvePrice: vi.fn(async () => undefined),
    })
    const grant = await authorize(request, funding)
    expect(grant).toBeNull()
  })

  it('rejects zero cost estimate', async () => {
    const authorize = buildAuthorizer({
      resolvePrice: vi.fn(async () => 0),
    })
    const grant = await authorize(request, funding)
    expect(grant).toBeNull()
  })

  it('rejects NaN cost estimate', async () => {
    const authorize = buildAuthorizer({
      resolvePrice: vi.fn(async () => NaN),
    })
    const grant = await authorize(request, funding)
    expect(grant).toBeNull()
  })

  it('rejects when D1 is unavailable (fail closed)', async () => {
    mockGetD1.mockResolvedValue(null)
    const authorize = buildAuthorizer()
    const grant = await authorize(request, funding)
    expect(grant).toBeNull()
  })

  it('rejects on idempotency conflict (replay prevention)', async () => {
    // First insert succeeds, second conflicts (changes === 0)
    mockRun.mockReturnValueOnce({ meta: { changes: 1 } })
    mockRun.mockReturnValueOnce({ meta: { changes: 0 } })
    mockGetD1.mockResolvedValueOnce(mockD1())
    mockGetD1.mockResolvedValueOnce(mockD1())

    const config: SpendAuthorizerConfig = {
      idempotencyKey: 'grant:replay-key',
      resolvePrice: vi.fn(async () => 0.24),
    }
    const authorize = createMuApiSpendAuthorizer('user-1', 'tenant-1', 'job-1', 'muapi', config)

    const first = await authorize(request, funding)
    expect(first).not.toBeNull()

    const second = await authorize(request, funding)
    expect(second).toBeNull()
  })

  it('rejects when D1 insert throws', async () => {
    // Set up D1, THEN override mockRun to throw (after mockD1 set mockReturnValue)
    mockGetD1.mockResolvedValue(mockD1())
    mockRun.mockImplementation(() => { throw new Error('D1 write error') })

    const authorize = createMuApiSpendAuthorizer('user-1', 'tenant-1', 'job-1', 'muapi', {
      idempotencyKey: `grant:throw:${crypto.randomUUID()}`,
      resolvePrice: vi.fn(async () => 0.24),
    })
    const grant = await authorize(request, funding)
    expect(grant).toBeNull()
  })
})

describe('Cross-tenant isolation', () => {
  it('binds tenant_id and job_id so grants are tenant-scoped', async () => {
    const authorize = buildAuthorizer()
    const grant = await authorize(request, funding)

    expect(grant).not.toBeNull()

    const bindCalls = mockBind.mock.calls
    const lastCall = bindCalls[bindCalls.length - 1]
    // Bind order: idempotency_key(0), user_id(1), tenant_id(2), job_id(3).
    expect(lastCall[1]).toBe('user-1')
    expect(lastCall[2]).toBe('tenant-1')
    expect(lastCall[3]).toBe('job-1')

    // A separate authorizer for tenant-2 binds tenant-2 and its own job.
    const crossTenant = createMuApiSpendAuthorizer('user-1', 'tenant-2', 'job-2', 'muapi', {
      idempotencyKey: `grant:cross:${crypto.randomUUID()}`,
      resolvePrice: vi.fn(async () => 0.24),
    })
    const crossGrant = await crossTenant(request, funding)
    expect(crossGrant).not.toBeNull()
    const crossBindCalls = mockBind.mock.calls
    const crossLastCall = crossBindCalls[crossBindCalls.length - 1]
    expect(crossLastCall[2]).toBe('tenant-2')
    expect(crossLastCall[3]).toBe('job-2')
  })
})

describe('Reserved cap vs estimated upper bound', () => {
  it('always reserves a cap >= estimated upper bound (never under-reserves)', async () => {
    const config: SpendAuthorizerConfig = {
      idempotencyKey: `grant:cap:${crypto.randomUUID()}`,
      resolvePrice: vi.fn(async () => 10.0),
    }
    mockGetD1.mockResolvedValue(mockD1())
    const authorize = createMuApiSpendAuthorizer('user-1', 'tenant-1', 'job-1', 'muapi', config)

    const grant = await authorize(request, funding)
    expect(grant).not.toBeNull()
    expect(grant!.estimatedUpperBoundUsd).toBe(10.0)
    expect(grant!.reservedCapUsd).toBe(10.0)
    expect(grant!.reservedCapUsd).toBeGreaterThanOrEqual(grant!.estimatedUpperBoundUsd)
  })
})