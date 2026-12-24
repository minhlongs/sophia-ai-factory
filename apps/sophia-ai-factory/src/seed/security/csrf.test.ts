/**
 * Tests for CSRF protection utilities
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  generateCsrfToken,
  verifyCsrfToken,
  requiresCsrfCheck,
  setCsrfCookie,
  csrfForbiddenResponse,
  validateCronRequest,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
} from '@/seed/security/csrf'
import { NextRequest, NextResponse } from 'next/server'

// ── helpers ──────────────────────────────────────────────────────────────────

function makeRequest(method: string, pathname: string, opts?: {
  cookieToken?: string
  headerToken?: string
}): NextRequest {
  const url = `https://sophia-ai-factory.agencyos-openclaw.workers.dev${pathname}`
  const headers = new Headers()
  if (opts?.headerToken) headers.set(CSRF_HEADER_NAME, opts.headerToken)
  if (opts?.cookieToken) headers.set('cookie', `${CSRF_COOKIE_NAME}=${opts.cookieToken}`)
  return new NextRequest(url, { method, headers })
}

// ── generateCsrfToken ─────────────────────────────────────────────────────────

describe('generateCsrfToken', () => {
  it('returns a 64-character hex string (32 bytes)', () => {
    const token = generateCsrfToken()
    expect(token).toMatch(/^[0-9a-f]{64}$/)
  })

  it('generates unique tokens each call', () => {
    const tokens = new Set(Array.from({ length: 50 }, generateCsrfToken))
    expect(tokens.size).toBe(50)
  })
})

// ── verifyCsrfToken ───────────────────────────────────────────────────────────

describe('verifyCsrfToken', () => {
  it('returns true when cookie and header match', () => {
    const token = generateCsrfToken()
    const req = makeRequest('POST', '/api/user/settings', { cookieToken: token, headerToken: token })
    expect(verifyCsrfToken(req)).toBe(true)
  })

  it('returns false when header is missing', () => {
    const token = generateCsrfToken()
    const req = makeRequest('POST', '/api/user/settings', { cookieToken: token })
    expect(verifyCsrfToken(req)).toBe(false)
  })

  it('returns false when cookie is missing', () => {
    const token = generateCsrfToken()
    const req = makeRequest('POST', '/api/user/settings', { headerToken: token })
    expect(verifyCsrfToken(req)).toBe(false)
  })

  it('returns false when tokens differ', () => {
    const req = makeRequest('POST', '/api/user/settings', {
      cookieToken: generateCsrfToken(),
      headerToken: generateCsrfToken(),
    })
    expect(verifyCsrfToken(req)).toBe(false)
  })

  it('returns false when header is tampered by one character', () => {
    const token = generateCsrfToken()
    const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a')
    const req = makeRequest('POST', '/api/user/settings', { cookieToken: token, headerToken: tampered })
    expect(verifyCsrfToken(req)).toBe(false)
  })
})

// ── requiresCsrfCheck ─────────────────────────────────────────────────────────

describe('requiresCsrfCheck', () => {
  it('returns false for GET', () => {
    expect(requiresCsrfCheck('/api/user/tier', 'GET')).toBe(false)
  })

  it('returns false for HEAD', () => {
    expect(requiresCsrfCheck('/api/dashboard', 'HEAD')).toBe(false)
  })

  it('returns false for OPTIONS', () => {
    expect(requiresCsrfCheck('/api/dashboard', 'OPTIONS')).toBe(false)
  })

  it('returns true for POST to a regular API route', () => {
    expect(requiresCsrfCheck('/api/user/tier', 'POST')).toBe(true)
  })

  it('returns true for PUT', () => {
    expect(requiresCsrfCheck('/api/user/profile', 'PUT')).toBe(true)
  })

  it('returns true for DELETE', () => {
    expect(requiresCsrfCheck('/api/user/account', 'DELETE')).toBe(true)
  })

  it('returns false for /api/auth/ paths (Better Auth handles own CSRF)', () => {
    expect(requiresCsrfCheck('/api/auth/sign-in', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/auth/mfa/totp/verify', 'POST')).toBe(false)
  })

  it('returns false for /api/webhooks/ paths', () => {
    expect(requiresCsrfCheck('/api/webhooks/nowpayments', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/webhooks/telegram', 'POST')).toBe(false)
  })

  it('returns false for canonical /api/postback/ paths (including locale-prefixed)', () => {
    expect(requiresCsrfCheck('/api/postback/partnerstack', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/postback/binance-link', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/vi/api/postback/partnerstack', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/en/api/postback/awin', 'POST')).toBe(false)
  })

  it('still requires CSRF for non-postback routes sharing a partial prefix', () => {
    expect(requiresCsrfCheck('/api/postbacks', 'POST')).toBe(true)
    expect(requiresCsrfCheck('/api/postback', 'POST')).toBe(true)
  })

  it('allows the ingestion workflow POST without a browser CSRF cookie', () => {
    const request = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/ingestion/trigger', {
      method: 'POST',
      headers: { authorization: 'Bearer test-cron-secret', 'content-type': 'application/json' },
      body: JSON.stringify({ networks: ['clickbank', 'shareasale'] }),
    })
    expect(verifyCsrfToken(request)).toBe(false)
    expect(requiresCsrfCheck(request.nextUrl.pathname, request.method)).toBe(false)
  })

  it('exempts only the exact ingestion trigger path, including locale prefixes', () => {
    expect(requiresCsrfCheck('/vi/api/ingestion/trigger', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/en/api/ingestion/trigger', 'POST')).toBe(false)
    for (const pathname of ['/api/ingestion', '/api/ingestion/status', '/api/ingestion/trigger/extra', '/api/ingestion/trigger-admin']) {
      expect(requiresCsrfCheck(pathname, 'POST')).toBe(true)
    }
  })

  it('returns false for /api/cron/ paths', () => {
    expect(requiresCsrfCheck('/api/cron/daily-rollup', 'POST')).toBe(false)
  })

  it('is case-insensitive for method', () => {
    expect(requiresCsrfCheck('/api/user/tier', 'post')).toBe(true)
    expect(requiresCsrfCheck('/api/user/tier', 'get')).toBe(false)
  })

  it('returns false for exact /api/payos/ipn webhook while keeping sibling /api/payos routes protected', () => {
    expect(requiresCsrfCheck('/api/payos/ipn', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/vi/api/payos/ipn', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/payos', 'POST')).toBe(true)
    expect(requiresCsrfCheck('/api/payos/create-link', 'POST')).toBe(true)
    expect(requiresCsrfCheck('/api/payos/ipn/extra', 'POST')).toBe(true)
  })

  it('returns false for exact /api/inngest callback while keeping /api/inngest/* subpaths protected', () => {
    expect(requiresCsrfCheck('/api/inngest', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/inngest', 'PUT')).toBe(false)
    expect(requiresCsrfCheck('/vi/api/inngest', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/inngest/extra', 'POST')).toBe(true)
    expect(requiresCsrfCheck('/api/inngest/extra', 'PUT')).toBe(true)
    expect(requiresCsrfCheck('/api/inngest-admin', 'POST')).toBe(true)
  })

  it('returns false for exact /api/mcp Bearer-authenticated endpoint while keeping /api/mcp/* subpaths protected', () => {
    expect(requiresCsrfCheck('/api/mcp', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/vi/api/mcp', 'POST')).toBe(false)
    expect(requiresCsrfCheck('/api/mcp/extra', 'POST')).toBe(true)
    expect(requiresCsrfCheck('/api/mcp-admin', 'POST')).toBe(true)
  })
})

// ── setCsrfCookie ─────────────────────────────────────────────────────────────

describe('setCsrfCookie', () => {
  it('sets Set-Cookie header with csrf-token', () => {
    const response = new NextResponse()
    const token = generateCsrfToken()
    setCsrfCookie(response, token)
    const setCookie = response.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`${CSRF_COOKIE_NAME}=${token}`)
  })

  it('uses SameSite=Strict', () => {
    const response = new NextResponse()
    setCsrfCookie(response, generateCsrfToken())
    expect(response.headers.get('set-cookie')).toContain('SameSite=Strict')
  })

  it('does NOT set httpOnly (JS must read it)', () => {
    const response = new NextResponse()
    setCsrfCookie(response, generateCsrfToken())
    const setCookie = (response.headers.get('set-cookie') ?? '').toLowerCase()
    expect(setCookie).not.toContain('httponly')
  })
})

// ── csrfForbiddenResponse ─────────────────────────────────────────────────────

describe('csrfForbiddenResponse', () => {
  it('returns 403 with csrf_token_invalid body', async () => {
    const res = csrfForbiddenResponse()
    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body).toEqual({ error: 'csrf_token_invalid' })
  })
})

// ── validateCronRequest ───────────────────────────────────────────────────────

describe('validateCronRequest', () => {
  const originalCronSecret = process.env.CRON_SECRET
  const originalInternalSecret = process.env.INTERNAL_CRON_SECRET

  beforeEach(() => {
    delete process.env.CRON_SECRET
    delete process.env.INTERNAL_CRON_SECRET
  })

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = originalCronSecret
    if (originalInternalSecret === undefined) delete process.env.INTERNAL_CRON_SECRET
    else process.env.INTERNAL_CRON_SECRET = originalInternalSecret
  })

  it('rejects spoofed cf-cron-trigger header without valid secret (#443)', () => {
    process.env.CRON_SECRET = 'real-cron-secret'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/daily-rollup', {
      method: 'POST',
      headers: { 'cf-cron-trigger': '1' },
    })
    expect(validateCronRequest(req)).toBe(false)
  })

  it('rejects non-cron paths even when valid CRON_SECRET is provided', () => {
    process.env.CRON_SECRET = 'real-cron-secret'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/user/settings', {
      method: 'POST',
      headers: { authorization: 'Bearer real-cron-secret' },
    })
    expect(validateCronRequest(req)).toBe(false)
  })

  it('accepts valid Bearer CRON_SECRET on /api/cron/ path', () => {
    process.env.CRON_SECRET = 'real-cron-secret'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/daily-rollup', {
      method: 'POST',
      headers: { authorization: 'Bearer real-cron-secret' },
    })
    expect(validateCronRequest(req)).toBe(true)
  })

  it('rejects invalid Bearer CRON_SECRET', () => {
    process.env.CRON_SECRET = 'real-cron-secret'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/daily-rollup', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong-cron-secret' },
    })
    expect(validateCronRequest(req)).toBe(false)
  })

  it('accepts valid x-internal-cron-secret header on /api/cron/ path', () => {
    process.env.INTERNAL_CRON_SECRET = 'internal-secret-value'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/d1-backup', {
      method: 'POST',
      headers: { 'x-internal-cron-secret': 'internal-secret-value' },
    })
    expect(validateCronRequest(req)).toBe(true)
  })

  it('rejects invalid x-internal-cron-secret header', () => {
    process.env.INTERNAL_CRON_SECRET = 'internal-secret-value'
    const req = new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/d1-backup', {
      method: 'POST',
      headers: { 'x-internal-cron-secret': 'bad-secret-value' },
    })
    expect(validateCronRequest(req)).toBe(false)
  })
})
