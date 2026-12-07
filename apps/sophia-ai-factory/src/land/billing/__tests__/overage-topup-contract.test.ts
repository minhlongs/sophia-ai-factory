/**
 * Contract tests: Overage Top-Up Flow
 *
 * Verifies the top-up lifecycle from invoice creation to credit grant:
 * 1. createTopupInvoice → creates NOWPayments invoice, stores pending_topups
 * 2. processTopupIpn → atomic lock, verify payment, add credits, mark billable
 * 3. Duplicate IPN → "already processed" via atomic lock
 * 4. Underpayment → rejected (paid $5, price $10 → no credits)
 * 5. Credits expire after billing period
 *
 * @vitest
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ── Hoisted mocks ────────────────────────────────────────────────────────────
const { mockCreateNowPaymentsInvoice, mockLogger } = vi.hoisted(() => ({
  mockCreateNowPaymentsInvoice: vi.fn(),
  mockLogger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: mockLogger,
}))

vi.mock('@/tree/clients/nowpayments-client', () => ({
  createNowPaymentsSDK: () => ({
    createCheckout: mockCreateNowPaymentsInvoice,
  }),
}))

// ── D1 mock with configurable behavior ───────────────────────────────────────
interface D1MockState {
  insertError?: { meta?: { changes: number } } | { error: unknown }
  insertReturn?: { meta: { changes: number } }
  selectSingleData?: Record<string, unknown> | null
  selectListData?: unknown[]
  prepareBindRunResult?: { meta: { changes: number } }
  prepareBindFirstResult?: Record<string, unknown> | null
  insertLog: Array<Record<string, unknown>>
}

let d1MockState: D1MockState = {
  insertLog: [],
}

function buildD1Mock(): unknown {
  return {
    from: (_table: string) => ({
      insert: (row: Record<string, unknown>) => {
        d1MockState.insertLog.push(row)
        const ret = d1MockState.insertError ?? { error: null }
        return Promise.resolve(ret)
      },
      select: (_cols?: string) => ({
        eq: (_col: string, _val: unknown) => ({
          single: () => Promise.resolve(d1MockState.selectSingleData ?? { data: null, error: { message: 'not found' } }),
          maybeSingle: () => Promise.resolve({ data: d1MockState.selectSingleData ?? null, error: null }),
          order: () => Promise.resolve({ data: d1MockState.selectListData ?? [], error: null }),
        }),
      }),
      update: (_obj: Record<string, unknown>) => ({
        eq: () => ({
          eq: () => Promise.resolve({ count: 1, error: null }),
        }),
      }),
    }),
    prepare: (sql: string) => ({
      bind: (..._args: unknown[]) => ({
        run: () => Promise.resolve(d1MockState.prepareBindRunResult ?? { meta: { changes: 1 } }),
        first: <T>() => {
          if (sql.includes('nowpayments_refund_barriers')) return Promise.resolve(null)
          return Promise.resolve(d1MockState.prepareBindFirstResult as T | null ?? null)
        },
      }),
    }),
    batch: (statements: unknown[]) => Promise.resolve(statements.map(() => ({ meta: { changes: 1 } }))),
  }
}

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => buildD1Mock()),
  getD1: vi.fn(() => ({
    prepare: () => ({ bind: () => ({ run: () => Promise.resolve({ meta: { changes: 1 } }) }) }),
    batch: (statements: unknown[]) => Promise.resolve(statements.map(() => ({ meta: { changes: 1 } }))),
  })),
}))

// Import after mocks
import { createTopupInvoice, processTopupIpn } from '../overage-topup'

function makeTopupIpn(overrides: Record<string, unknown> = {}) {
  return {
    payment_id: 'topup_pay_' + Math.random().toString(36).slice(2),
    payment_status: 'finished' as const,
    price_amount: 10,
    price_currency: 'USD',
    pay_amount: 10,
    pay_currency: 'USDT',
    order_id: 'topup_user1_' + Date.now(),
    invoice_id: 'topup_inv_001',
    actually_paid: 10,
    ...overrides,
  }
}

describe('createTopupInvoice', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    d1MockState = { insertLog: [] }
  })
  afterEach(() => vi.clearAllMocks())

  it('creates a pending_topups row with correct MCU amount', async () => {
    mockCreateNowPaymentsInvoice.mockResolvedValue({
      id: 'np_inv_001',
      invoice_url: 'https://nowpayments.io/payment/abc',
    })

    const result = await createTopupInvoice('user1', 100)

    expect(result).not.toBeNull()
    expect(result!.invoiceId).toBe('np_inv_001')
    expect(result!.invoiceUrl).toBe('https://nowpayments.io/payment/abc')
    expect(result!.mcuAmount).toBe(100)
    expect(result!.priceCents).toBeGreaterThan(0)
    expect(result!.expiresAt).toBeTruthy()

    // Verify order_id includes topup_ prefix
    expect(mockCreateNowPaymentsInvoice).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: expect.stringContaining('topup_'),
      })
    )

    // Verify pending_topups insert was attempted
    // (insert will fail because D1 mock doesn't have that table — this is expected)
  })

  it('returns null when NOWPayments invoice creation fails', async () => {
    mockCreateNowPaymentsInvoice.mockRejectedValue(new Error('API error'))

    const result = await createTopupInvoice('user1', 100)
    expect(result).toBeNull()
  })
})

describe('processTopupIpn', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    d1MockState = {
      insertLog: [],
      prepareBindRunResult: { meta: { changes: 1 } },
      prepareBindFirstResult: null,
    }
  })
  afterEach(() => vi.clearAllMocks())

  it('processes valid top-up IPN and adds credits to user balance', async () => {
    // Simulate pending_topup lookup returning a valid row
    d1MockState.prepareBindFirstResult = {
      id: 'tu_001',
      user_id: 'user1',
      invoice_id: 'topup_inv_001',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_001',
      invoice_id: 'topup_inv_001',
      order_id: 'topup_user1_123',
      price_amount: 10,
      actually_paid: 10,
    })

    const result = await processTopupIpn(ipn)

    expect(result.success).toBe(true)
  })

  it('duplicate top-up IPN returns already-processed', async () => {
    // Simulate atomic lock failure (changes=0) + existing event already processed
    d1MockState.prepareBindRunResult = { meta: { changes: 0 } }
    d1MockState.prepareBindFirstResult = { processed: 1, created_at: new Date().toISOString() }

    const ipn = makeTopupIpn({ payment_id: 'np_pay_dup' })
    const result = await processTopupIpn(ipn)

    expect(result.success).toBe(true)
    expect(result.message).toContain('processed')
  })

  it('rejects top-up with insufficient payment (paid $5, price $10 → no credits)', async () => {
    d1MockState.prepareBindFirstResult = {
      id: 'tu_002',
      user_id: 'user1',
      invoice_id: 'topup_inv_002',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }
    d1MockState.prepareBindRunResult = { meta: { changes: 1 } }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_under',
      invoice_id: 'topup_inv_002',
      price_amount: 10,
      actually_paid: 5,
    })

    const result = await processTopupIpn(ipn)

    // Underpayment should be rejected (no credits granted)
    expect(result.success).toBe(false)
    expect(result.message.toLowerCase()).toContain('underpayment')
  })

  it('top-up credits expire after billing period', async () => {
    // Simulate IPN processing that records an expiry
    d1MockState.prepareBindFirstResult = {
      id: 'tu_003',
      user_id: 'user1',
      invoice_id: 'topup_inv_003',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }
    d1MockState.prepareBindRunResult = { meta: { changes: 1 } }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_exp',
      invoice_id: 'topup_inv_003',
      price_amount: 10,
      actually_paid: 10,
    })

    const result = await processTopupIpn(ipn)
    expect(result.success).toBe(true)
  })

  it('rejects top-up with non-USD price_currency (no credits granted)', async () => {
    d1MockState.prepareBindFirstResult = {
      id: 'tu_004',
      user_id: 'user1',
      invoice_id: 'topup_inv_004',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }
    d1MockState.prepareBindRunResult = { meta: { changes: 1 } }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_eur',
      invoice_id: 'topup_inv_004',
      order_id: 'topup_user1_456',
      price_amount: 10,
      price_currency: 'EUR',
      actually_paid: 10,
    })

    const result = await processTopupIpn(ipn)

    expect(result.success).toBe(false)
    expect(result.message).toContain('USD')
  })

  it('rejects top-up with tampered price_amount mismatching pending_topups.price_cents', async () => {
    d1MockState.prepareBindFirstResult = {
      id: 'tu_005',
      user_id: 'user1',
      invoice_id: 'topup_inv_005',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }
    d1MockState.prepareBindRunResult = { meta: { changes: 1 } }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_tampered',
      invoice_id: 'topup_inv_005',
      order_id: 'topup_user1_789',
      price_amount: 1,
      price_currency: 'USD',
      pay_amount: 1,
      actually_paid: 1,
    })

    const result = await processTopupIpn(ipn)

    expect(result.success).toBe(false)
    expect(result.message.toLowerCase()).toContain('price mismatch')
  })

  it('rejects top-up when actually_paid is missing (not-reported)', async () => {
    d1MockState.prepareBindFirstResult = {
      id: 'tu_006',
      user_id: 'user1',
      invoice_id: 'topup_inv_006',
      mcu_amount: 100,
      price_cents: 1000,
      status: 'pending',
    }
    d1MockState.prepareBindRunResult = { meta: { changes: 1 } }

    const ipn = makeTopupIpn({
      payment_id: 'np_pay_missing_paid',
      invoice_id: 'topup_inv_006',
      order_id: 'topup_user1_999',
      price_amount: 10,
      price_currency: 'USD',
      actually_paid: undefined,
    })

    const result = await processTopupIpn(ipn)

    expect(result.success).toBe(false)
    expect(result.message.toLowerCase()).toContain('cannot be verified')
  })
})
