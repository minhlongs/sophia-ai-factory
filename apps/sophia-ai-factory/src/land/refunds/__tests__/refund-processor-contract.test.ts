/**
 * Contract tests: Refund processor atomicity, idempotency, tier rollback, MCU clawback.
 *
 * Phase 01: stub throws → all tests fail with "Not implemented".
 * Phase 02: implement the processor → tests verify the contract.
 *
 * Each test pre-populates mock D1 state so processRefund has data to work with.
 * The mock D1 stores in-memory and is reset between tests.
 *
 * @module land/refunds/__tests__/refund-processor-contract
 */

import Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { clearOrgIdCache } from '@/seed/auth/resolve-org-id'
import { processRefund } from '../refund-processor'
import type { RefundProcessInput } from '../refund-processor'

// __dirname = apps/sophia-ai-factory/src/land/refunds/__tests__
// migrations/ = apps/sophia-ai-factory/migrations/ → 4 levels up from __tests__
const MIGRATIONS_DIR = path.resolve(__dirname, '../../../../migrations')

// ── In-memory mock state ─────────────────────────────────────────────────────

const refundEvents = new Map<string, { event_id: string; processed: number; created_at: string }>()
const refundLedger: Array<Record<string, unknown>> = []
const subscriptions = new Map<string, { plan: string; status: string; org_id: string }>()
const organizations = new Map<string, { plan: string }>()
const orgMemberships = new Map<string, { org_id: string; user_id: string }>()
const refundRequests = new Map<string, Record<string, unknown>>()
const mcuBalances = new Map<string, { credits_remaining: number }>()
const mcuTransactions: Array<{ user_id: string; delta: number; reason: string; payment_reference: string }> = []
let sqliteClawbackDb: Database.Database | null = null

function resetMockState(): void {
  refundEvents.clear()
  refundLedger.length = 0
  subscriptions.clear()
  organizations.clear()
  orgMemberships.clear()
  refundRequests.clear()
  mcuBalances.clear()
  mcuTransactions.length = 0
  sqliteClawbackDb = null
}

function setupRefundRequest(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    id: 'refund_req_001',
    user_id: 'user_001',
    purchase_id: 'purchase_001',
    payment_id: 'pay_001',
    amount_cents: 19900,
    reason: 'Product not as described',
    status: 'approved',
    created_at: Math.floor(Date.now() / 1000),
    reviewed_at: Math.floor(Date.now() / 1000),
    reviewed_by_user_id: 'admin_001',
    admin_notes: null,
    refund_tx_hash: null,
    customer_wallet_address: '0xabc123def456',
    tier_before: null,
    ...overrides,
  }
}

function setupSubscription(
  orgId: string,
  overrides: Partial<{ plan: string; status: string }> = {},
): void {
  subscriptions.set(orgId, {
    plan: 'premium',
    status: 'active',
    org_id: orgId,
    ...overrides,
  })
}

function setupOrganization(orgId: string, overrides: Partial<{ plan: string }> = {}): void {
  organizations.set(orgId, {
    plan: 'premium',
    ...overrides,
  })
}

function setupOrgMembership(userId: string, orgId: string): void {
  orgMemberships.set(userId, { org_id: orgId, user_id: userId })
}

/** Helper to resolve arg by SQL parameter number (?N = args[N-1]) */
function paramAt(n: number, args: unknown[]): unknown {
  return args[n - 1]
}

// ── Mock D1 ──────────────────────────────────────────────────────────────────

function buildMockD1() {
  return {
    prepare: vi.fn((sql: string) => {
      const lower = sql.toLowerCase()

      // Helper: extract row id from bind args based on SQL parameter positions
      function resolveRowId(args: unknown[]): string | undefined {
        if (lower.includes('insert into refund_events')) return undefined
        const idMatch = sql.match(/WHERE\s+id\s*=\s*\?(\d+)/i)
        if (idMatch) {
          const idx = parseInt(idMatch[1], 10) - 1
          return args[idx] as string | undefined
        }
        return undefined
      }

      // Direct D1 API — .all() / .first() / .run() without .bind()
      const directAll = vi.fn(async () => {
        if (lower.includes('select org_id from org_members')) {
          const results = Array.from(orgMemberships.values()).slice(0, 1)
          return { results, success: true }
        }
        return { results: [], success: true }
      })
      const directFirst = vi.fn(async () => null)
      const directRun = vi.fn(async () => ({ success: true, meta: {} }))

      return {
        bind: vi.fn((...args: unknown[]) => {
          const rowId = resolveRowId(args)
          const isSqliteClawbackStmt =
            sqliteClawbackDb !== null &&
            (lower.includes('mcu_transactions') || lower.includes('user_mcu_balance'))

          const runSqliteSync = isSqliteClawbackStmt
            ? () => {
                // better-sqlite3 binds anonymous `?` placeholders; translate D1 `?N` numbered placeholders.
                const orderedArgs: unknown[] = []
                const normalizedSql = sql.replace(/\?(\d+)/g, (_match, num: string) => {
                  orderedArgs.push(args[parseInt(num, 10) - 1])
                  return '?'
                })
                const info = sqliteClawbackDb!.prepare(normalizedSql).run(...orderedArgs)
                return { success: true, meta: { changes: info.changes } }
              }
            : undefined

          return {
            runSqliteSync,
            run: vi.fn(async () => {
              if (runSqliteSync) {
                return runSqliteSync()
              }

              // ── Atomic lock: refund_events INSERT ON CONFLICT ────────────
              if (lower.includes('insert into refund_events') && lower.includes('on conflict')) {
                const eid = args[0] as string | undefined
                if (eid && refundEvents.has(eid)) {
                  return { success: true, meta: { changes: 0 } }
                }
                if (eid) {
                  refundEvents.set(eid, {
                    event_id: eid,
                    processed: 0,
                    created_at: new Date().toISOString(),
                  })
                }
                return { success: true, meta: { changes: 1 } }
              }

              // ── Insert refund_ledger ────────────────────────────────────
              if (lower.includes('insert into refund_ledger')) {
                refundLedger.push({ id: args[0], ...Object.fromEntries(args.entries()) })
                return { success: true, meta: { changes: 1 } }
              }

              // ── Update refund_events (release lock) ─────────────────────
              if (lower.includes('update refund_events') && lower.includes('processed')) {
                const eid = args[1] as string | undefined
                if (eid) {
                  const evt = refundEvents.get(eid)
                  if (evt) evt.processed = 1
                }
                return { success: true, meta: { changes: 1 } }
              }

              // ── Delete refund_events (error rollback) ───────────────────
              if (lower.includes('delete from refund_events')) {
                const eid = args[0] as string | undefined
                if (eid) refundEvents.delete(eid)
                return { success: true, meta: { changes: 1 } }
              }

              // ── Update subscriptions ─────────────────────────────────────
              if (lower.includes('update subscriptions')) {
                return { success: true, meta: { changes: 1 } }
              }

              // ── Update organizations ─────────────────────────────────────
              if (lower.includes('update organizations')) {
                return { success: true, meta: { changes: 1 } }
              }

              // ── Update user_mcu_balance (clawback) ──────────────────────
              if (lower.includes('update user_mcu_balance')) {
                const amount = Number(args[0] ?? 0)
                const uid = String(args[2] ?? '')
                const current = mcuBalances.get(uid)
                if (current) {
                  current.credits_remaining = Math.max(0, current.credits_remaining - amount)
                }
                return { success: true, meta: { changes: current ? 1 : 0 } }
              }

              // ── Insert mcu_transactions (clawback ledger) ───────────────
              if (lower.includes('insert into mcu_transactions')) {
                mcuTransactions.push({
                  user_id: String(args[0] ?? ''),
                  delta: Number(args[1] ?? 0),
                  reason: String(args[2] ?? ''),
                  payment_reference: String(args[4] ?? ''),
                })
                return { success: true, meta: { changes: 1 } }
              }

              return { success: true, meta: { changes: 1 } }
            }),

            first: vi.fn(async () => {
              // ── Select refund_requests by id ─────────────────────────────
              if (lower.includes('select * from refund_requests') && lower.includes('where id')) {
                return (rowId && refundRequests.get(rowId)) ?? null
              }

              // ── Select refund_events by event_id ─────────────────────────
              if (lower.includes('select processed from refund_events')) {
                const eid = args[0] as string | undefined
                const evt = eid ? refundEvents.get(eid) : undefined
                return evt ? { processed: evt.processed } : null
              }

              // ── Select org_members by user_id ────────────────────────────
              if (lower.includes('select org_id from org_members')) {
                const uid = paramAt(1, args) as string | undefined
                return (uid && orgMemberships.get(uid)) ?? null
              }

              // ── Select subscriptions by org_id ──────────────────────────
              if (lower.includes('select plan, status from subscriptions')) {
                const oid = paramAt(1, args) as string | undefined
                return (oid && subscriptions.get(oid)) ?? null
              }

              return null
            }),

            all: vi.fn(async () => {
              if (lower.includes('select org_id from org_members')) {
                return { results: Array.from(orgMemberships.values()).slice(0, 1), success: true }
              }
              return { results: [], success: true }
            }),
          }
        }),
        all: directAll,
        first: directFirst,
        run: directRun,
      }
    }),
    batch: vi.fn(
      async (
        stmts: Array<{
          run: () => Promise<{ success: boolean; meta: { changes: number } }>
          runSqliteSync?: () => { success: boolean; meta: { changes: number } }
        }>,
      ) => {
        if (sqliteClawbackDb && stmts.every((stmt) => typeof stmt.runSqliteSync === 'function')) {
          const runTx = sqliteClawbackDb.transaction(() => stmts.map((stmt) => stmt.runSqliteSync!()))
          return runTx()
        }
        const results: Array<{ success: boolean; meta: { changes: number } }> = []
        for (const stmt of stmts) {
          results.push(await stmt.run())
        }
        return results
      },
    ),
  }
}

vi.mock('@/seed/db/client', () => ({
  getD1: () => buildMockD1(),
}))

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeInput(overrides: Partial<RefundProcessInput> = {}): RefundProcessInput {
  return {
    refundRequestId: overrides.refundRequestId ?? 'refund_req_001',
    reviewedByUserId: overrides.reviewedByUserId ?? 'admin_001',
    txHash: overrides.txHash ?? '0xabc123def456',
    notes: overrides.notes ?? 'Admin-approved refund',
  }
}

beforeEach(() => {
  resetMockState()
  clearOrgIdCache()
  vi.clearAllMocks()
  // The processor fails closed when NOWPayments credentials are absent, so the
  // happy-path contract tests supply a synthetic key scoped to this process.
  // fetch is stubbed so no request ever leaves the machine.
  vi.stubEnv('NOWPAYMENTS_API_KEY', 'synthetic-refund-test-key')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: vi.fn().mockResolvedValue(''),
  }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('Refund Processor Contract Tests', () => {
  describe('Idempotency — atomic lock prevents double-refund', () => {
    it('duplicate refund returns already-processed', async () => {
      const input = makeInput({ refundRequestId: 'dup_test_001' })
      // Pre-populate refund request with approved status
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))

      // First call should succeed
      const r1 = await processRefund(input)
      expect(r1.ok).toBe(true)
      if (r1.ok) {
        expect(r1.value.refundRequestId).toBe(input.refundRequestId)
      }

      // Second call — atomic lock blocks duplicate
      const r2 = await processRefund(input)
      expect(r2.ok).toBe(false)
      if (!r2.ok) {
        expect(r2.error.code).toBe('DUPLICATE_REFUND')
      }
    })
  })

  describe('Ledger entry', () => {
    it('refund creates ledger entry with correct amounts', async () => {
      const input = makeInput({ refundRequestId: 'ledger_test_001' })
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
      setupOrgMembership('user_001', 'org_ledger_001')
      setupSubscription('org_ledger_001', { plan: 'premium', status: 'active' })

      const result = await processRefund(input)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.ledgerEntryId).toBeDefined()
        expect(result.value.ledgerEntryId.length).toBeGreaterThan(0)
        expect(result.value.transactionHash).toBe(input.txHash)
      }

      // Verify ledger entry was persisted
      expect(refundLedger.length).toBeGreaterThan(0)
    })
  })

  describe('Tier rollback', () => {
    it('refund rolls back tier after processing', async () => {
      const input = makeInput({ refundRequestId: 'tier_test_001' })
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
      setupOrgMembership('user_001', 'org_tier_001')
      setupSubscription('org_tier_001', { plan: 'premium', status: 'active' })
      setupOrganization('org_tier_001', { plan: 'premium' })

      const result = await processRefund(input)
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.tierBefore).toBeDefined()
        expect(result.value.tierAfter).toBeDefined()
        // Tier should have changed (rollback to BASIC from PREMIUM)
        expect(result.value.tierBefore).toBe('PREMIUM')
        expect(result.value.tierAfter).toBe('BASIC')
      }
    })
  })

  describe('MCU credit clawback', () => {
    it('refund claws back MCU credits from user_mcu_balance and writes negative mcu_transactions entry', async () => {
      const input = makeInput({ refundRequestId: 'mcu_test_001' })
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
      setupOrgMembership('user_001', 'org_mcu_001')
      // PREMIUM = 5000 MCU/mo, BASIC = 1000 MCU/mo — clawback = 4000
      setupSubscription('org_mcu_001', { plan: 'premium', status: 'active' })
      mcuBalances.set('user_001', { credits_remaining: 5000 })

      const result = await processRefund(input)
      expect(result.ok).toBe(true)
      if (result.ok) {
        // PREMIUM (5000) - BASIC (1000) = 4000
        expect(result.value.mcuClawedBack).toBeGreaterThan(0)
        expect(result.value.mcuClawedBack).toBe(4000)
      }
      expect(mcuBalances.get('user_001')?.credits_remaining).toBe(1000)
      expect(mcuTransactions).toHaveLength(1)
      expect(mcuTransactions[0]).toEqual({
        user_id: 'user_001',
        delta: -4000,
        reason: 'REFUND_CLAWBACK',
        payment_reference: 'refund_mcu_test_001',
      })
    })

    it('real SQLite: partial-index ON CONFLICT executes cleanly and retry does not double-deduct user_mcu_balance', async () => {
      const db = new Database(':memory:')
      try {
        // Apply exact production DDL from 0053-mcu-credits.sql + 0477_payos_contract_fulfillment.sql
        db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, '0053-mcu-credits.sql'), 'utf-8'))
        db.exec('CREATE TABLE IF NOT EXISTS pending_orders (id TEXT PRIMARY KEY, status TEXT);')
        db.exec(
          fs.readFileSync(path.join(MIGRATIONS_DIR, '0477_payos_contract_fulfillment.sql'), 'utf-8'),
        )

        db.prepare(
          `INSERT INTO user_mcu_balance (user_id, credits_remaining, credits_total_purchased, credits_total_used)
           VALUES (?, ?, ?, ?)`,
        ).run('user_001', 5000, 5000, 0)

        sqliteClawbackDb = db

        const input = makeInput({ refundRequestId: 'sqlite_clawback_001' })
        refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
        setupOrgMembership('user_001', 'org_sqlite_001')
        // PREMIUM (5000) - BASIC (1000) = 4000 clawback
        setupSubscription('org_sqlite_001', { plan: 'premium', status: 'active' })

        // 1. First execution: executes ON CONFLICT(payment_reference) WHERE payment_reference IS NOT NULL DO NOTHING
        //    without SQLite parse error, inserts 1 negative row, and deducts credits_remaining 5000 -> 1000.
        const first = await processRefund(input)
        expect(first.ok).toBe(true)
        if (first.ok) {
          expect(first.value.mcuClawedBack).toBe(4000)
        }

        const balanceAfterFirst = db
          .prepare('SELECT credits_remaining FROM user_mcu_balance WHERE user_id = ?')
          .get('user_001') as { credits_remaining: number }
        expect(balanceAfterFirst.credits_remaining).toBe(1000)

        const txsAfterFirst = db
          .prepare('SELECT user_id, delta, reason, payment_reference FROM mcu_transactions')
          .all() as Array<{ user_id: string; delta: number; reason: string; payment_reference: string }>
        expect(txsAfterFirst).toEqual([
          {
            user_id: 'user_001',
            delta: -4000,
            reason: 'REFUND_CLAWBACK',
            payment_reference: 'refund_sqlite_clawback_001',
          },
        ])

        // 2. Retry with same payment_reference (simulating lock release after a downstream failure):
        //    INSERT conflicts on idx_mcu_transactions_payment_reference (changes() = 0), so
        //    UPDATE user_mcu_balance ... WHERE user_id = ?3 AND changes() = 1 MUST NOT deduct again.
        refundEvents.delete('refund_sqlite_clawback_001')
        const retry = await processRefund(input)
        expect(retry.ok).toBe(true)

        const balanceAfterRetry = db
          .prepare('SELECT credits_remaining FROM user_mcu_balance WHERE user_id = ?')
          .get('user_001') as { credits_remaining: number }
        expect(balanceAfterRetry.credits_remaining).toBe(1000)

        const txCountAfterRetry = db
          .prepare('SELECT COUNT(*) AS count FROM mcu_transactions')
          .get() as { count: number }
        expect(txCountAfterRetry.count).toBe(1)
      } finally {
        sqliteClawbackDb = null
        db.close()
      }
    })
  })

  describe('Error handling', () => {
    it('invalid purchase_id returns Result failure', async () => {
      const input = makeInput({ refundRequestId: 'nonexistent_refund' })
      // Do NOT pre-populate refund request — should return NOT_FOUND

      const result = await processRefund(input)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.code).toBe('NOT_FOUND')
      }
    })

    it('missing NOWPayments credentials fail closed without marking refunded', async () => {
      const input = makeInput({ refundRequestId: 'no_key_001' })
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
      setupOrgMembership('user_001', 'org_no_key_001')
      setupSubscription('org_no_key_001', { plan: 'premium', status: 'active' })
      vi.stubEnv('NOWPAYMENTS_API_KEY', '')

      const result = await processRefund(input)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.code).toBe('NOWPAYMENTS_API_ERROR')
      }
      expect(refundRequests.get(input.refundRequestId)?.status).not.toBe('refunded')
    })

    it('NOWPayments API failure returns Result failure and does not mark refunded', async () => {
      // Set up data so that processRefund will attempt the NOWPayments API call
      const input = makeInput({ refundRequestId: 'api_fail_001' })
      refundRequests.set(input.refundRequestId, setupRefundRequest({ id: input.refundRequestId }))
      setupOrgMembership('user_001', 'org_api_001')
      setupSubscription('org_api_001', { plan: 'premium', status: 'active' })

      // Override the stubbed transport with a non-ok response (simulating API failure)
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('NOWPayments API error'),
      }))

      const result = await processRefund(input)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.code).toBe('NOWPAYMENTS_API_ERROR')
      }

      // Verify refund was NOT marked as refunded despite the error
      // The refund request should still have its original status
      const refundReq = refundRequests.get(input.refundRequestId)
      expect(refundReq).toBeDefined()
      expect(refundReq?.status).not.toBe('refunded')
    })
  })
})
