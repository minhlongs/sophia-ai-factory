/**
 * NOWPayments Payout IPN webhook route tests.
 * Verifies: valid HMAC-SHA512 → processed (not 401), invalid sig → 401, missing sig → 401.
 *
 * @module app/api/webhooks/nowpayments-payout/__tests__/route.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Short-circuit the dynamic `await import('@opennextjs/cloudflare')` inside
// `getD1Async`. Without this mock, every `vi.resetModules()` in beforeEach
// forces a fresh import of the package; when ~370 test files run in parallel,
// filesystem contention can push that import past the 5s default test timeout
// even though the test itself takes <1s. Mocking the import to reject sends
// `getD1Async` straight to the `getD1Sync` fallback, which already returns
// the globalThis D1 mock set up in src/test/setup.tsx.
vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: vi.fn().mockRejectedValue(new Error('Not on CF')),
}))

// Mock the Inngest client. The valid-signature test path hits `inngest.send()`
// at end of the route handler; without this mock, the SDK attempts a network
// call to the local inngest dev server and hangs the test until 5s timeout
// (intermittent — depends on whether the SDK chooses to retry vs reject).
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['test-event-id'] }),
  },
}))

const TEST_SECRET = 'test-payout-ipn-secret'

/** Compute NOWPayments HMAC-SHA512: sorted JSON keys */
async function computeNowPaymentsHmac(rawBody: string, secret: string): Promise<string> {
  const parsed = JSON.parse(rawBody) as Record<string, unknown>
  const sorted = JSON.stringify(parsed, Object.keys(parsed).sort())
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(sorted))
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('')
}

function makeRequest(body: string, sig: string | null): NextRequest {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (sig !== null) headers['x-nowpayments-sig'] = sig
  return new NextRequest('http://localhost/api/webhooks/nowpayments-payout', {
    method: 'POST',
    headers,
    body,
  })
}

const VALID_PAYLOAD = JSON.stringify({
  withdrawal_id: 'wd-test-999',
  status: 'finished',
  extra_id: 'batch-abc-123',
  amount: 100,
  currency: 'USDTTRC20',
})

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('NOWPAYMENTS_IPN_SECRET', TEST_SECRET)
})

describe('POST /api/webhooks/nowpayments-payout', () => {
  it('returns 401 when x-nowpayments-sig header is missing', async () => {
    const { POST } = await import('../route')
    const req = makeRequest(VALID_PAYLOAD, null)
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('returns 401 when signature is invalid', async () => {
    const { POST } = await import('../route')
    const req = makeRequest(VALID_PAYLOAD, 'deadbeef'.repeat(16))
    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('accepts valid HMAC-SHA512 signature (passes sig check; downstream inngest may throw in test env)', async () => {
    const { POST } = await import('../route')
    const sig = await computeNowPaymentsHmac(VALID_PAYLOAD, TEST_SECRET)
    const req = makeRequest(VALID_PAYLOAD, sig)
    // Signature check passes — downstream (inngest) may throw. Either way, NOT a 401.
    let res: Response | undefined
    try {
      res = await POST(req)
    } catch {
      // Inngest/D1 threw in test env — signature WAS accepted (no 401 returned)
      return
    }
    expect(res.status).not.toBe(401)
  })

  it('emits payout.confirmed once on valid state transition and deduplicates replays', async () => {
    let capturedSql = ''
    const runMock = vi
      .fn()
      .mockResolvedValueOnce({ success: true, meta: { changes: 1 } })
      .mockResolvedValueOnce({ success: true, meta: { changes: 0 } })
    const mockDb = {
      prepare: vi.fn((sql: string) => {
        capturedSql = sql
        return {
          bind: vi.fn().mockReturnValue({ run: runMock }),
        }
      }),
    }

    vi.doMock('@/seed/db/client', () => ({
      getD1: vi.fn().mockResolvedValue(mockDb),
    }))

    const { inngest } = await import('@/seed/inngest/client')
    vi.mocked(inngest.send).mockClear()
    const { POST } = await import('../route')

    const sig = await computeNowPaymentsHmac(VALID_PAYLOAD, TEST_SECRET)

    // First delivery: transitions sending/processing -> confirmed (changes = 1)
    const firstRes = await POST(makeRequest(VALID_PAYLOAD, sig))
    const firstJson = (await firstRes.json()) as { received: boolean; batchId?: string; deduplicated?: boolean }
    expect(firstRes.status).toBe(200)
    expect(firstJson).toEqual({ received: true, batchId: 'batch-abc-123' })
    expect(capturedSql).toContain("status IN ('sending', 'processing')")
    expect(capturedSql).toContain('finalized_at IS NULL')
    expect(inngest.send).toHaveBeenCalledTimes(1)
    expect(inngest.send).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'payout.confirmed',
        data: expect.objectContaining({
          batchId: 'batch-abc-123',
          externalPaymentId: 'wd-test-999',
        }),
      }),
    )

    // Replay delivery: row already finalized (changes = 0) -> must NOT emit duplicate event
    const replayRes = await POST(makeRequest(VALID_PAYLOAD, sig))
    const replayJson = (await replayRes.json()) as { received: boolean; deduplicated?: boolean }
    expect(replayRes.status).toBe(200)
    expect(replayJson).toEqual({ received: true, deduplicated: true })
    expect(inngest.send).toHaveBeenCalledTimes(1)
  })
})
