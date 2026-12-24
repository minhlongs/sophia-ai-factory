/**
 * Tests for all 5 affiliate network adapters
 *
 * Verifies mock-fallback offer shape when env vars are absent.
 * Verifies fetch-based happy-path when env vars present (via fetch mock).
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { TikTokShopProvider } from './tiktok-shop'
import { AccessTradeProvider } from './accesstrade'
import { ClickBankProvider } from './clickbank'
import { AwinProvider } from './awin'
import { AmazonProvider } from './amazon'
import { ShareASaleProvider } from './shareasale'
import type { AffiliateOffer } from '../provider-interface'

function assertOfferShape(offer: AffiliateOffer) {
  expect(offer.externalId).toBeTruthy()
  expect(offer.title).toBeDefined()
  expect(offer.productUrl).toBeTruthy()
  expect(typeof offer.isTrending).toBe('boolean')
  expect(offer.language).toBeTruthy()
  expect(offer.region).toBeTruthy()
}

// ─── TikTok Shop ────────────────────────────────────────────────────────────

describe('TikTokShopProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns mock fixture when env vars absent', async () => {
    const p = new TikTokShopProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    assertOfferShape(offers[0])
  })

  it('getOffer returns mock when no env vars', async () => {
    const p = new TikTokShopProvider()
    const offer = await p.getOffer('anything')
    expect(offer).not.toBeNull()
    assertOfferShape(offer!)
  })

  it('getTrending sets isTrending=true on mock', async () => {
    const p = new TikTokShopProvider()
    const offers = await p.getTrending('beauty')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })

  it('networkSlug is tiktok-shop', () => {
    expect(new TikTokShopProvider().networkSlug).toBe('tiktok-shop')
  })

  it('falls back to mock on fetch failure', async () => {
    vi.stubEnv('TIKTOK_SHOP_APP_KEY', 'key')
    vi.stubEnv('TIKTOK_SHOP_APP_SECRET', 'secret')
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(null, { status: 500 }))
    const p = new TikTokShopProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    vi.restoreAllMocks()
  })
})

// ─── AccessTrade ─────────────────────────────────────────────────────────────

describe('AccessTradeProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns mock fixture when env vars absent', async () => {
    const p = new AccessTradeProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    assertOfferShape(offers[0])
  })

  it('getOffer returns mock when no token', async () => {
    const p = new AccessTradeProvider()
    const offer = await p.getOffer('anything')
    expect(offer).not.toBeNull()
    assertOfferShape(offer!)
  })

  it('getTrending marks isTrending=true', async () => {
    const p = new AccessTradeProvider()
    const offers = await p.getTrending('ecommerce')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })

  it('networkSlug is accesstrade', () => {
    expect(new AccessTradeProvider().networkSlug).toBe('accesstrade')
  })

  it('maps product_url correctly in mock', async () => {
    const p = new AccessTradeProvider()
    const offers = await p.listOffers()
    expect(offers[0].productUrl).toContain('accesstrade')
  })
})

// ─── ClickBank ───────────────────────────────────────────────────────────────

describe('ClickBankProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns 2 mock fixtures when env vars absent', async () => {
    const p = new ClickBankProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBe(2)
    offers.forEach(assertOfferShape)
  })

  it('commissionPct is number in mock', async () => {
    const p = new ClickBankProvider()
    const offers = await p.listOffers()
    expect(typeof offers[0].commissionPct).toBe('number')
  })

  it('getOffer returns first mock when no key', async () => {
    const p = new ClickBankProvider()
    const offer = await p.getOffer('anything')
    expect(offer).not.toBeNull()
  })

  it('networkSlug is clickbank', () => {
    expect(new ClickBankProvider().networkSlug).toBe('clickbank')
  })

  it('getTrending returns isTrending=true', async () => {
    const p = new ClickBankProvider()
    const offers = await p.getTrending('saas')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })
})

// ─── Awin ────────────────────────────────────────────────────────────────────

describe('AwinProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns mock fixture when env vars absent', async () => {
    const p = new AwinProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    assertOfferShape(offers[0])
  })

  it('region is GB in mock', async () => {
    const p = new AwinProvider()
    const offers = await p.listOffers()
    expect(offers[0].region).toBe('GB')
  })

  it('networkSlug is awin', () => {
    expect(new AwinProvider().networkSlug).toBe('awin')
  })

  it('getTrending marks isTrending=true', async () => {
    const p = new AwinProvider()
    const offers = await p.getTrending('fashion')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })
})

// ─── Amazon ──────────────────────────────────────────────────────────────────

describe('AmazonProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns mock fixture when env vars absent', async () => {
    const p = new AmazonProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    assertOfferShape(offers[0])
  })

  it('commissionPct is 4% in mock', async () => {
    const p = new AmazonProvider()
    const offers = await p.listOffers()
    expect(offers[0].commissionPct).toBe(4)
  })

  it('networkSlug is amazon', () => {
    expect(new AmazonProvider().networkSlug).toBe('amazon')
  })

  it('getTrending marks isTrending=true', async () => {
    const p = new AmazonProvider()
    const offers = await p.getTrending('electronics')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })

  it('getOffer returns mock when no credentials', async () => {
    const p = new AmazonProvider()
    const offer = await p.getOffer('B0AMZOCK01')
    expect(offer).not.toBeNull()
    assertOfferShape(offer!)
  })
})

// ─── ShareASale ──────────────────────────────────────────────────────────────

describe('ShareASaleProvider', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('returns mock fixture when env vars absent', async () => {
    const p = new ShareASaleProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    assertOfferShape(offers[0])
  })

  it('commissionPct is number in mock', async () => {
    const p = new ShareASaleProvider()
    const offers = await p.listOffers()
    expect(typeof offers[0].commissionPct).toBe('number')
  })

  it('networkSlug is shareasale', () => {
    expect(new ShareASaleProvider().networkSlug).toBe('shareasale')
  })

  it('getOffer returns mock when no credentials', async () => {
    const p = new ShareASaleProvider()
    const offer = await p.getOffer('sas-mock-001')
    expect(offer).not.toBeNull()
    assertOfferShape(offer!)
  })

  it('getTrending marks isTrending=true', async () => {
    const p = new ShareASaleProvider()
    const offers = await p.getTrending('software')
    expect(offers.every(o => o.isTrending)).toBe(true)
  })

  it('falls back to mock on fetch failure', async () => {
    vi.stubEnv('SHAREASALE_TOKEN', 'token')
    vi.stubEnv('SHAREASALE_AFFILIATE_ID', '12345')
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(null, { status: 500 }))
    const p = new ShareASaleProvider()
    const offers = await p.listOffers()
    expect(offers.length).toBeGreaterThan(0)
    vi.restoreAllMocks()
  })
})

// ─── Production mockOffers Guard (NODE_ENV=production) ───────────────────────

describe('Production mockOffers guard (NODE_ENV=production)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns [] and null instead of *-mock-* offers across all 6 providers when unconfigured', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const providers = [
      new TikTokShopProvider(),
      new AccessTradeProvider(),
      new ClickBankProvider(),
      new ClickBankProvider({ allowMockFallback: true }),
      new AwinProvider(),
      new AwinProvider({ allowMockFallback: true }),
      new ShareASaleProvider(),
      new ShareASaleProvider({ allowMockFallback: true }),
      new AmazonProvider(),
    ]

    for (const provider of providers) {
      const offers = await provider.listOffers()
      expect(offers, `${provider.networkSlug} listOffers in production`).toEqual([])
      const trending = await provider.getTrending('saas')
      expect(trending, `${provider.networkSlug} getTrending in production`).toEqual([])
      const single = await provider.getOffer('non-existent-id')
      expect(single, `${provider.networkSlug} getOffer in production`).toBeNull()
    }
  })

  it('returns [] instead of mockOffers() when fetch returns HTTP 500 in production across all 6 providers', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('TIKTOK_SHOP_APP_KEY', 'tt-key')
    vi.stubEnv('TIKTOK_SHOP_APP_SECRET', 'tt-secret')
    vi.stubEnv('ACCESSTRADE_API_TOKEN', 'at-token')
    vi.stubEnv('AMAZON_ACCESS_KEY', 'amz-access')
    vi.stubEnv('AMAZON_SECRET_KEY', 'amz-secret')
    vi.stubEnv('AMAZON_PARTNER_TAG', 'amz-tag')
    vi.spyOn(global, 'fetch').mockImplementation(async () => new Response('upstream error', { status: 500 }))

    const providers = [
      new TikTokShopProvider(),
      new AccessTradeProvider(),
      new ClickBankProvider({ apiKey: 'cb-key' }),
      new AwinProvider({ apiToken: 'awin-token', publisherId: '12345' }),
      new ShareASaleProvider({ apiToken: 'sas-token', affiliateId: '67890' }),
      new AmazonProvider(),
    ]

    for (const provider of providers) {
      const offers = await provider.listOffers()
      expect(offers, `${provider.networkSlug} HTTP 500 in production`).toEqual([])
    }
    const atTrending = await new AccessTradeProvider().getTrending('ecommerce')
    expect(atTrending).toEqual([])
  })

  it('returns [] instead of mockOffers() when fetch rejects in production across all 6 providers', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('TIKTOK_SHOP_APP_KEY', 'tt-key')
    vi.stubEnv('TIKTOK_SHOP_APP_SECRET', 'tt-secret')
    vi.stubEnv('ACCESSTRADE_API_TOKEN', 'at-token')
    vi.stubEnv('AMAZON_ACCESS_KEY', 'amz-access')
    vi.stubEnv('AMAZON_SECRET_KEY', 'amz-secret')
    vi.stubEnv('AMAZON_PARTNER_TAG', 'amz-tag')
    vi.spyOn(global, 'fetch').mockRejectedValue(new Error('network down'))

    const providers = [
      new TikTokShopProvider(),
      new AccessTradeProvider(),
      new ClickBankProvider({ apiKey: 'cb-key' }),
      new AwinProvider({ apiToken: 'awin-token', publisherId: '12345' }),
      new ShareASaleProvider({ apiToken: 'sas-token', affiliateId: '67890' }),
      new AmazonProvider(),
    ]

    for (const provider of providers) {
      const offers = await provider.listOffers()
      expect(offers, `${provider.networkSlug} network error in production`).toEqual([])
    }
    const atTrending = await new AccessTradeProvider().getTrending('ecommerce')
    expect(atTrending).toEqual([])
  })
})

