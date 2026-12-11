/**
 * Tests for affiliate short-link redirect handler & durable edge click logging (F18).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGetCloudflareContext, mockRecordClick } = vi.hoisted(() => ({
  mockGetCloudflareContext: vi.fn(),
  mockRecordClick: vi.fn(),
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mockGetCloudflareContext,
}));

vi.mock('@/land/affiliates/click-recorder', () => ({
  recordClick: mockRecordClick,
}));

vi.mock('@/land/affiliate-shortlink/short-code-generator', () => ({
  isValidShortCode: vi.fn(),
}));

vi.mock('@/land/affiliate-shortlink/click-logger', () => ({
  logClick: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
  createServerClient: vi.fn(),
}));

import { GET } from './route';
import {
  HOMEPAGE_URL,
  scheduleEdgeWrite,
  tryResolveOfferEngineRedirect,
} from './redirect-helpers';
import { isValidShortCode } from '@/land/affiliate-shortlink/short-code-generator';
import { logClick } from '@/land/affiliate-shortlink/click-logger';
import { createServerClient } from '@/seed/db/client';
import { NextRequest } from 'next/server';

const mockSingle = vi.fn();
const mockEq = vi.fn().mockReturnValue({ single: mockSingle });
const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });

function makeRequest(path = '/api/r/abc123def', headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`https://sophia-ai-factory.minhlong-rice.workers.dev${path}`, { headers });
}

describe('GET /api/r/[code]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCloudflareContext.mockRejectedValue(new Error('not in CF runtime'));
    mockRecordClick.mockResolvedValue('click-id-1');
    vi.mocked(logClick).mockResolvedValue(undefined);
    vi.mocked(createServerClient).mockReturnValue({ from: mockFrom } as unknown as ReturnType<typeof createServerClient>);
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValue({ single: mockSingle });
  });

  it('uses canonical minhlong-rice.workers.dev fallback instead of retired agencyos-openclaw', () => {
    expect(HOMEPAGE_URL).not.toContain('agencyos-openclaw.workers.dev');
    if (!process.env.NEXT_PUBLIC_APP_URL) {
      expect(HOMEPAGE_URL).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    }
  });

  it('redirects to homepage for invalid short code', async () => {
    vi.mocked(isValidShortCode).mockReturnValue(false);

    const res = await GET(makeRequest(), { params: { code: 'INVALID!!!' } });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBeTruthy();
    expect(res.headers.get('location')).not.toContain('agencyos-openclaw');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('redirects to homepage when offer not found in D1', async () => {
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({ data: null, error: { message: 'not found' } });

    const res = await GET(makeRequest(), { params: { code: 'abc123defghij' } });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBeTruthy();
  });

  it('redirects to affiliate URL with tid on valid code', async () => {
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({
      data: {
        campaign_id: 'camp-1',
        user_id: 'user-1',
        offer_id: 'phenq',
        affiliate_link: 'https://phenq.hoplink.com/affiliate',
      },
      error: null,
    });

    const res = await GET(makeRequest(), { params: { code: 'abc123defghij' } });

    expect(res.status).toBe(302);
    const location = res.headers.get('location')!;
    expect(location).toContain('phenq.hoplink.com');
    expect(location).toContain('tid=');
  });

  it('appends tid as max 24 chars to affiliate URL', async () => {
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({
      data: {
        campaign_id: 'camp-1',
        user_id: 'user-1',
        offer_id: 'phenq',
        affiliate_link: 'https://phenq.hoplink.com/affiliate',
      },
      error: null,
    });

    const res = await GET(makeRequest(), { params: { code: 'abc123defghij' } });

    const location = res.headers.get('location')!;
    const url = new URL(location);
    const tid = url.searchParams.get('tid')!;
    expect(tid.length).toBeLessThanOrEqual(24);
  });

  it('registers logClick with Cloudflare ctx.waitUntil when available', async () => {
    const waitUntil = vi.fn();
    mockGetCloudflareContext.mockResolvedValue({ ctx: { waitUntil } });
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({
      data: {
        campaign_id: 'camp-1',
        user_id: 'user-1',
        offer_id: 'phenq',
        affiliate_link: 'https://phenq.hoplink.com/affiliate',
      },
      error: null,
    });

    const req = makeRequest('/api/r/abc123defghij', {
      'cf-connecting-ip': '10.0.0.1',
      'cf-ipcountry': 'VN',
      'user-agent': 'TestBot/1.0',
      referer: 'https://youtube.com',
    });

    const res = await GET(req, { params: { code: 'abc123defghij' } });

    expect(res.status).toBe(302);
    expect(logClick).toHaveBeenCalledWith(expect.objectContaining({
      campaignId: 'camp-1',
      userId: 'user-1',
      offerId: 'phenq',
      shortCode: 'abc123defghij',
      ip: '10.0.0.1',
      country: 'VN',
      userAgent: 'TestBot/1.0',
      referer: 'https://youtube.com',
    }));
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(waitUntil.mock.calls[0]?.[0]).toBeInstanceOf(Promise);
  });

  it('awaits logClick inline before returning 302 when ctx.waitUntil is unavailable', async () => {
    let writeCompleted = false;
    vi.mocked(logClick).mockImplementation(async () => {
      await Promise.resolve();
      writeCompleted = true;
    });
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({
      data: {
        campaign_id: 'camp-1',
        user_id: 'user-1',
        offer_id: 'phenq',
        affiliate_link: 'https://phenq.hoplink.com/affiliate',
      },
      error: null,
    });

    const res = await GET(
      makeRequest('/api/r/abc123defghij', { 'user-agent': 'Mozilla/5.0' }),
      { params: { code: 'abc123defghij' } },
    );

    expect(res.status).toBe(302);
    expect(writeCompleted).toBe(true);
  });

  it('schedules offer-engine recordClick and lazy sub_id backfill via ctx.waitUntil', async () => {
    const waitUntil = vi.fn();
    mockGetCloudflareContext.mockResolvedValue({ ctx: { waitUntil } });

    const run = vi.fn().mockResolvedValue({ success: true });
    const first = vi
      .fn()
      .mockResolvedValueOnce({
        id: 'link-uuid-123456',
        tenant_id: 'tenant-1',
        offer_id: 'offer-1',
        user_id: 'user-1',
        code: 'abc123',
        sub_id: null,
      })
      .mockResolvedValueOnce({
        id: 'offer-1',
        product_url: 'https://merchant.example.com/p',
        network_id: 'tiktok_shop',
      });
    const fakeD1 = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({ first, run }),
      }),
    } as unknown as D1Database;

    const res = await tryResolveOfferEngineRedirect({
      d1: fakeD1,
      code: 'abc123',
      ip: '1.2.3.4',
      country: 'VN',
      userAgent: 'Mozilla/5.0',
      referer: 'https://tiktok.com',
    });

    expect(res?.status).toBe(302);
    expect(mockRecordClick).toHaveBeenCalledWith(expect.objectContaining({
      tenantId: 'tenant-1',
      linkId: 'link-uuid-123456',
      offerId: 'offer-1',
    }));
    expect(waitUntil).toHaveBeenCalledTimes(1);
    await waitUntil.mock.calls[0]?.[0];
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('scheduleEdgeWrite swallows rejected work without throwing', async () => {
    await expect(scheduleEdgeWrite(Promise.reject(new Error('D1 transient')))).resolves.toBeUndefined();
  });

  it('queries D1 by short_code', async () => {
    vi.mocked(isValidShortCode).mockReturnValue(true);
    mockSingle.mockResolvedValue({ data: null, error: { message: 'not found' } });

    await GET(makeRequest(), { params: { code: 'abc123defghij' } });

    expect(mockFrom).toHaveBeenCalledWith('affiliate_offers_selected');
    expect(mockEq).toHaveBeenCalledWith('short_code', 'abc123defghij');
  });
});
