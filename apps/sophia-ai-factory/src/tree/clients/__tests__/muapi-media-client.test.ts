/**
 * Tests for MuAPI media client (image/video/audio generation via muapi.ai).
 *
 * Module wraps fetch with explicit `MuApiFunding` API-key auth + camelCase ⇄ snake_case mapping.
 * These tests pin:
 * - the explicit `MuApiFunding` transport contract (no silent `process.env.MUAPI_API_KEY` fallback),
 * - runtime rejection of missing/null/inherited/blank funding before circuit breaker or `fetch()`,
 * - request envelope, response mapping, and error-as-result contract.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import { classifyError } from '@/seed/types/failure-kind'
import * as circuitBreaker from '@/seed/security/circuit-breaker'
import {
  estimateMuApiCost,
  submitMediaJob,
  getJobStatus,
  resolveMuApiFunding,
  isModelSupported,
  SUPPORTED_MODELS,
  type MediaGenerationRequest,
  type MuApiFunding,
} from '../muapi-media-client'

const mockFetch = vi.fn()

function jsonResponse(body: unknown, init?: { ok?: boolean; status?: number }): Response {
  return {
    ok: init?.ok ?? true,
    status: init?.status ?? 200,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response
}

function errorResponse(status: number, text = 'error'): Response {
  return {
    ok: false,
    status,
    json: async () => ({}),
    text: async () => text,
  } as unknown as Response
}

const PLATFORM_FUNDING: MuApiFunding = { fund: 'platform' }
const BYOK_FUNDING: MuApiFunding = { fund: 'byok', apiKey: 'sk-customer-byok-key' }

beforeEach(() => {
  vi.clearAllMocks()
  mockFetch.mockReset()
  circuitBreaker.memoryCache.clear()
  vi.spyOn(circuitBreaker, 'shouldAllowRequest').mockReturnValue(true)
  vi.spyOn(circuitBreaker, 'recordSuccess').mockImplementation(() => {})
  vi.spyOn(circuitBreaker, 'recordFailure')
  vi.stubGlobal('fetch', mockFetch)
  vi.stubEnv('MUAPI_API_KEY', 'sk-operator-platform-secret')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('SUPPORTED_MODELS catalog', () => {
  it('has 3 media types with non-empty model lists', () => {
    expect(SUPPORTED_MODELS.image.length).toBeGreaterThan(0)
    expect(SUPPORTED_MODELS.video.length).toBeGreaterThan(0)
    expect(SUPPORTED_MODELS.audio.length).toBeGreaterThan(0)
  })
})

describe('isModelSupported', () => {
  it('returns true for known model + type', () => {
    expect(isModelSupported('image', 'flux-schnell')).toBe(true)
    expect(isModelSupported('video', 'kling-3.0')).toBe(true)
    expect(isModelSupported('audio', 'suno-v4')).toBe(true)
  })

  it('returns false for unknown model under a known type', () => {
    expect(isModelSupported('image', 'no-such-model')).toBe(false)
  })

  it('returns false for unknown media type (?? false fallback)', () => {
    expect(isModelSupported('bogus' as 'image', 'flux-schnell')).toBe(false)
  })
})

describe('resolveMuApiFunding transport invariant', () => {
  it('accepts { fund: "byok", apiKey } and trims surrounding whitespace without reading MUAPI_API_KEY', () => {
    vi.stubEnv('MUAPI_API_KEY', '')
    expect(resolveMuApiFunding({ fund: 'byok', apiKey: '  sk-byok-trimmed  ' })).toEqual({
      ok: true,
      apiKey: 'sk-byok-trimmed',
      fund: 'byok',
    })
  })

  it('rejects empty or whitespace-only BYOK apiKey with NO_API_KEY even when MUAPI_API_KEY is set', () => {
    expect(resolveMuApiFunding({ fund: 'byok', apiKey: '' })).toEqual({
      ok: false,
      code: 'NO_API_KEY',
      error: 'MuAPI BYOK apiKey is required',
    })
    expect(resolveMuApiFunding({ fund: 'byok', apiKey: '   \t\n  ' })).toEqual({
      ok: false,
      code: 'NO_API_KEY',
      error: 'MuAPI BYOK apiKey is required',
    })
  })

  it('resolves { fund: "platform" } from MUAPI_API_KEY and fails closed when blank', () => {
    expect(resolveMuApiFunding({ fund: 'platform' })).toEqual({
      ok: true,
      apiKey: 'sk-operator-platform-secret',
      fund: 'platform',
    })

    vi.stubEnv('MUAPI_API_KEY', '   ')
    expect(resolveMuApiFunding({ fund: 'platform' })).toEqual({
      ok: false,
      code: 'NO_API_KEY',
      error: 'MUAPI_API_KEY not configured',
    })
  })

  const inheritedFundObject = Object.create({ fund: 'platform' }) as MuApiFunding

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['plain string key', 'sk-raw-string'],
    ['empty object', {}],
    ['inherited fund on prototype', inheritedFundObject],
    ['__proto__ discriminant', { fund: '__proto__' }],
    ['constructor discriminant', { fund: 'constructor' }],
    ['toString discriminant', { fund: 'toString' }],
    ['unknown discriminant', { fund: 'operator' }],
  ])('rejects malformed runtime funding (%s) with INVALID_FUNDING', (_label, badFunding) => {
    const res = resolveMuApiFunding(badFunding as MuApiFunding)
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.code).toBe('INVALID_FUNDING')
    }
  })
})

describe('documented paid video contract', () => {
  const request: MediaGenerationRequest = { type: 'video', model: 'seedance', prompt: 'a mountain', duration: 5 }
  const authorize = async () => ({ estimatedUpperBoundUsd: 0.8, reservedCapUsd: 1, expiresAt: Date.now() + 60000 })

  it('uses documented endpoint, x-api-key and request_id response', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ request_id: 'job-1', status: 'queued' }))
    const result = await submitMediaJob(request, BYOK_FUNDING, authorize)
    expect(result).toMatchObject({ success: true, job: { id: 'job-1', status: 'pending', model: 'seedance' } })
    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toBe('https://api.muapi.ai/api/v1/seedance-pro-t2v')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'x-api-key': 'sk-customer-byok-key' })
    expect(JSON.parse(init.body)).toEqual({ prompt: 'a mountain', aspect_ratio: '16:9', duration: 5, resolution: '480p' })
  })

  it.each([
    ['veo3', undefined, 'veo3-text-to-video'],
    ['kling-3.0', 5, 'kling-v3.0-standard-text-to-video'],
    ['seedance-2.0', 5, 'seedance-2-text-to-video'],
    ['kling', 10, 'kling-v2.1-master-t2v'],
  ] as const)('supports documented %s payload only', async (model, duration, endpoint) => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ request_id: 'job-1', status: 'processing' }))
    expect((await submitMediaJob({ ...request, model, duration }, BYOK_FUNDING, authorize)).success).toBe(true)
    expect(mockFetch.mock.calls[0][0]).toBe(`https://api.muapi.ai/api/v1/${endpoint}`)
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).not.toHaveProperty('model')
  })

  it('blocks unknown cost, absent grant and client asserted approval without any fetch', async () => {
    const asserted = { ...request, approved: true, price: 0, spendingCap: 100 }
    expect((await submitMediaJob(asserted, BYOK_FUNDING)).code).toBe('COST_AUTHORIZATION_REQUIRED')
    expect(mockFetch).not.toHaveBeenCalled()
    expect(circuitBreaker.shouldAllowRequest).not.toHaveBeenCalled()
  })

  it.each([null, { estimatedUpperBoundUsd: NaN, reservedCapUsd: 1, expiresAt: Infinity },
    { estimatedUpperBoundUsd: 0.1, reservedCapUsd: 1, expiresAt: 1 }])('blocks unusable trusted estimate/grant', async grant => {
    expect((await submitMediaJob(request, BYOK_FUNDING, async () => grant)).code).toBe('COST_AUTHORIZATION_REQUIRED')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('blocks overbudget and failed authorization without fetch', async () => {
    expect((await submitMediaJob(request, BYOK_FUNDING, async () => ({ estimatedUpperBoundUsd: 2, reservedCapUsd: 1, expiresAt: Date.now() + 10000 }))).code).toBe('COST_LIMIT_EXCEEDED')
    expect((await submitMediaJob(request, BYOK_FUNDING, async () => { throw new Error('unavailable') })).success).toBe(false)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it.each([{ model: 'unknown' }, { model: 'kling', duration: 8 }, { model: 'veo3', duration: 5 }, { imageUrl: 'https://example.com/x' }])('rejects unsupported payload without fetch', async patch => {
    expect((await submitMediaJob({ ...request, ...patch }, BYOK_FUNDING, authorize)).success).toBe(false)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it.each([{}, { id: 'legacy', status: 'pending' }, { request_id: '../unsafe', status: 'processing' }, { request_id: 'job-1', status: 'unknown' }])('rejects invalid submission without paid retry', async body => {
    mockFetch.mockResolvedValueOnce(jsonResponse(body))
    expect((await submitMediaJob(request, BYOK_FUNDING, authorize)).success).toBe(false)
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled()
  })

  it.each([401, 403, 429, 500])('does not retry HTTP %s', async status => {
    mockFetch.mockResolvedValueOnce(errorResponse(status, 'secret upstream error'))
    const result = await submitMediaJob(request, BYOK_FUNDING, authorize)
    expect(result.success).toBe(false)
    expect(result.error).not.toContain('secret')
    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(circuitBreaker.recordFailure).toHaveBeenCalledWith('muapi', classifyError({ status }), expect.stringMatching(/^byok_[a-f0-9]+$/))
  })

  it('does not retry ambiguous timeout', async () => {
    mockFetch.mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
    expect((await submitMediaJob(request, BYOK_FUNDING, authorize)).error).toContain('do not automatically retry')
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})

describe('documented result polling', () => {
  it('uses result endpoint, matches identity, reads outputs and preserves local metadata', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ id: 'job-1', status: 'completed', outputs: ['https://cdn.example/video.mp4'] }))
    const result = await getJobStatus('job-1', BYOK_FUNDING, { type: 'video', model: 'seedance' })
    expect(mockFetch.mock.calls[0][0]).toBe('https://api.muapi.ai/api/v1/predictions/job-1/result')
    expect(mockFetch.mock.calls[0][1].headers).toEqual({ 'x-api-key': 'sk-customer-byok-key' })
    expect(result.job).toMatchObject({ id: 'job-1', type: 'video', model: 'seedance', resultUrl: 'https://cdn.example/video.mp4' })
  })
  it.each(['queued', 'pending', 'processing', 'failed', 'cancelled'])('handles documented %s status', async status => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ id: 'job-1', status }))
    expect((await getJobStatus('job-1', BYOK_FUNDING)).success).toBe(true)
  })
  it.each([{ id: 'other-tenant', status: 'completed', outputs: ['https://cdn.example/x'] },
    { id: 'job-1', status: 'completed', outputs: [] }, { id: 'job-1', status: 'completed', outputs: ['javascript:bad'] },
    { id: 'job-1', status: 'unknown' }])('rejects mismatched identity or malformed results', async body => {
    mockFetch.mockResolvedValueOnce(jsonResponse(body))
    expect((await getJobStatus('job-1', BYOK_FUNDING)).success).toBe(false)
  })
  it.each(['', '../secret', 'job?admin=1'])('rejects unsafe job path %s before fetch', async id => {
    expect((await getJobStatus(id, BYOK_FUNDING)).success).toBe(false)
    expect(mockFetch).not.toHaveBeenCalled()
  })
})

describe('documented estimateMuApiCost pricing contract', () => {
  it.each([
    ['kling-3.0', 5, 'kling-v3.0-standard-text-to-video', 0.6, { prompt: 'cost-estimate', aspect_ratio: '16:9', duration: 5, generate_audio: true }],
    ['seedance-2.0', 10, 'seedance-2-text-to-video', 2.5, { prompt: 'cost-estimate', aspect_ratio: '16:9', duration: 10, resolution: '720p', high_bitrate: false }],
    ['veo3', undefined, 'veo3-text-to-video', 2.5, { prompt: 'cost-estimate', aspect_ratio: '16:9' }],
    ['seedance', 5, 'seedance-pro-t2v', 0.18, { prompt: 'cost-estimate', aspect_ratio: '16:9', duration: 5, resolution: '480p' }],
    ['kling', 10, 'kling-v2.1-master-t2v', 2.4, { prompt: 'cost-estimate', aspect_ratio: '16:9', duration: 10 }],
  ] as const)('quotes documented %s USD price via /models/%s/estimate-cost', async (model, duration, endpoint, expectedCost, expectedBody) => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      model: endpoint,
      cost: expectedCost,
      currency: 'USD',
      dynamic_pricing: true,
    }))

    const cost = await estimateMuApiCost('video', model, duration)

    expect(cost).toBe(expectedCost)
    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [url, init] = mockFetch.mock.calls[0]
    expect(url).toBe(`https://api.muapi.ai/api/v1/models/${endpoint}/estimate-cost`)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual(expectedBody)
    expect(circuitBreaker.recordSuccess).toHaveBeenCalledWith('muapi', 'pricing')
  })

  it.each([
    ['image', 'flux-schnell', undefined],
    ['audio', 'suno-v4', undefined],
    ['audio', 'mmaudio', undefined],
    ['video', 'kling-lip-sync', 5],
    ['video', 'unknown-model', 5],
    ['video', 'veo3', 5],
    ['video', 'kling', 8],
    ['video', 'kling-3.0', 30],
  ] as const)('fails closed with undefined before fetch for unpriced or invalid (%s, %s, %s)', async (type, model, duration) => {
    await expect(estimateMuApiCost(type, model, duration)).resolves.toBeUndefined()
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['zero cost', { model: 'kling-v3.0-standard-text-to-video', cost: 0, currency: 'USD' }],
    ['negative cost', { model: 'kling-v3.0-standard-text-to-video', cost: -0.6, currency: 'USD' }],
    ['NaN cost', { model: 'kling-v3.0-standard-text-to-video', cost: Number.NaN, currency: 'USD' }],
    ['string cost', { model: 'kling-v3.0-standard-text-to-video', cost: '0.6', currency: 'USD' }],
    ['non-USD currency', { model: 'kling-v3.0-standard-text-to-video', cost: 0.6, currency: 'CREDITS' }],
    ['mismatched model', { model: 'veo3-text-to-video', cost: 0.6, currency: 'USD' }],
    ['null payload', null],
  ])('never substitutes zero or invented pricing on malformed quote (%s)', async (_label, payload) => {
    mockFetch.mockResolvedValueOnce(jsonResponse(payload))
    await expect(estimateMuApiCost('video', 'kling-3.0', 5)).resolves.toBeUndefined()
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled()
    expect(circuitBreaker.recordFailure).toHaveBeenCalled()
  })

  it('fails closed with undefined on HTTP errors, timeouts, and open circuit breaker', async () => {
    mockFetch.mockResolvedValueOnce(errorResponse(503, 'pricing unavailable'))
    await expect(estimateMuApiCost('video', 'kling-3.0', 5)).resolves.toBeUndefined()

    mockFetch.mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
    await expect(estimateMuApiCost('video', 'kling-3.0', 5)).resolves.toBeUndefined()

    vi.spyOn(circuitBreaker, 'shouldAllowRequest').mockReturnValueOnce(false)
    await expect(estimateMuApiCost('video', 'kling-3.0', 5)).resolves.toBeUndefined()
    expect(mockFetch).toHaveBeenCalledTimes(2)
  })
})
