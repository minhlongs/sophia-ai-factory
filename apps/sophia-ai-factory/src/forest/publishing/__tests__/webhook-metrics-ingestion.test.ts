import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockDbFrom: vi.fn(),
  mockDbSelect: vi.fn(),
  mockDbEq: vi.fn(),
  mockDbMaybeSingle: vi.fn(),
  mockDbUpdate: vi.fn(),
  mockD1Prepare: vi.fn(),
  mockInngestSend: vi.fn(),
  mockRecordPerformanceEventIdempotent: vi.fn(),
  mockWriteConversionRevenueEvent: vi.fn(),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: mocks.mockInngestSend,
  },
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn().mockReturnValue({
    from: mocks.mockDbFrom,
  }),
  getD1: vi.fn().mockImplementation(async () => ({
    prepare: mocks.mockD1Prepare,
  })),
}));

vi.mock('@/tree/performance/events', () => ({
  recordPerformanceEventIdempotent: mocks.mockRecordPerformanceEventIdempotent,
}));

vi.mock('@/land/analytics/tiktok-revenue-ingestion', () => ({
  writeConversionRevenueEvent: mocks.mockWriteConversionRevenueEvent,
}));

vi.mock('@/land/affiliates/credentials', () => ({
  getCredentials: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { POST as youtubeNotificationPOST } from '@/app/api/webhooks/youtube-notification/route';
import { POST as tiktokNotificationPOST } from '@/app/api/webhooks/tiktok-notification/route';
import { POST as tiktokShopPOST } from '@/app/api/webhooks/tiktok-shop/route';
import { getCredentials } from '@/land/affiliates/credentials';

describe('Webhook Viral Performance Metrics Ingestion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.YOUTUBE_WEBHOOK_SECRET;
    delete process.env.TIKTOK_WEBHOOK_SECRET;
    delete process.env.TIKTOK_SHOP_WEBHOOK_SECRET;

    mocks.mockDbFrom.mockReturnValue({
      select: mocks.mockDbSelect,
      update: mocks.mockDbUpdate,
    });
    mocks.mockDbSelect.mockReturnValue({ eq: mocks.mockDbEq });
    mocks.mockDbEq.mockReturnValue({ maybeSingle: mocks.mockDbMaybeSingle });
    mocks.mockDbUpdate.mockReturnValue({ eq: vi.fn().mockResolvedValue({}) });

    mocks.mockRecordPerformanceEventIdempotent.mockResolvedValue(true);
    mocks.mockWriteConversionRevenueEvent.mockResolvedValue({ written: 1, skipped: 0 });
  });

  describe('youtube-notification webhook', () => {
    it('updates publishing_results and records engagement performance event', async () => {
      mocks.mockDbMaybeSingle.mockResolvedValueOnce({
        data: { id: 101, tenant_id: 'tenant-yt-1', metrics_json: null },
      });

      const body = JSON.stringify({
        videoId: 'yt-vid-999',
        statistics: {
          viewCount: '5000',
          likeCount: '350',
          commentCount: '45',
        },
      });

      const req = new Request('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/youtube-notification', {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
      });

      const res = await youtubeNotificationPOST(req);
      const json = await res.json();
      expect(json).toEqual({ ok: true });

      // publishing_results update verified
      expect(mocks.mockDbUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          metrics_json: expect.stringContaining('"views":5000'),
        }),
      );

      // performance_events record verified
      expect(mocks.mockRecordPerformanceEventIdempotent).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceId: 'tenant-yt-1',
          assetId: 'yt-vid-999',
          channel: 'youtube',
          eventType: 'engagement',
          count: 5000,
          rawData: expect.objectContaining({
            views: 5000,
            likes: 350,
            comments: 45,
            source: 'youtube-webhook',
          }),
        }),
      );
    });
  });

  describe('tiktok-notification webhook', () => {
    it('updates publishing_results and records engagement performance event', async () => {
      mocks.mockDbMaybeSingle.mockResolvedValueOnce({
        data: { id: 202, tenant_id: 'tenant-tt-1', metrics_json: null },
      });

      const body = JSON.stringify({
        event: 'video.publish.complete',
        data: {
          publish_id: 'tt-pub-888',
          status: 'SUCCESS',
          statistics: {
            play_count: 8200,
            like_count: 610,
            comment_count: 85,
            share_count: 42,
          },
        },
      });

      const req = new Request('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/tiktok-notification', {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
      });

      const res = await tiktokNotificationPOST(req);
      const json = await res.json();
      expect(json).toEqual({ ok: true });

      // publishing_results update verified
      expect(mocks.mockDbUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          metrics_json: expect.stringContaining('"views":8200'),
        }),
      );

      // performance_events record verified
      expect(mocks.mockRecordPerformanceEventIdempotent).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceId: 'tenant-tt-1',
          assetId: 'tt-pub-888',
          channel: 'tiktok',
          eventType: 'engagement',
          count: 8200,
          rawData: expect.objectContaining({
            views: 8200,
            likes: 610,
            comments: 85,
            shares: 42,
            source: 'tiktok-webhook',
          }),
        }),
      );
    });
  });

  describe('tiktok-shop webhook', () => {
    it('inserts pending conversion_events receipt, emits conversion.created, and defers revenue write until approved', async () => {
      // Tenant-scoped verification: the signing secret comes from the
      // workspace credential store. The global env secret is a decoy here —
      // the request is signed with the workspace secret and must still pass,
      // proving the global fallback is not read.
      process.env.TIKTOK_SHOP_WEBHOOK_SECRET = 'decoy-global-secret-that-must-be-ignored';
      vi.mocked(getCredentials).mockResolvedValue({
        network: 'tiktok_shop',
        api_secret: 'test-secret',
      } as unknown as Awaited<ReturnType<typeof getCredentials>>);
      mocks.mockInngestSend.mockResolvedValue({ ids: ['evt-tt-1'] });
      const orderPayload = JSON.stringify({
        order_id: 'ord-12345',
        settlement_amount: 150.0,
        commission_amount: 22.5,
        sub_id: 'sub-link-1',
      });

      // Mock D1 queries (UPSERT + follow-up SELECT id, status)
      let storedRow: { id: string; status: string } | null = null;
      mocks.mockD1Prepare.mockImplementation((sql: string) => {
        if (sql.includes('FROM affiliate_links WHERE sub_id = ?')) {
          return {
            bind: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue({ id: 'link-1', tenant_id: 'tenant-shop-1' }),
            }),
          };
        }
        if (sql.includes('INSERT INTO conversion_events')) {
          return {
            bind: vi.fn((...params: unknown[]) => {
              storedRow = { id: String(params[0]), status: String(params[9]) };
              return {
                run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
              };
            }),
          };
        }
        if (sql.includes('SELECT id, status FROM conversion_events')) {
          return {
            bind: vi.fn().mockReturnValue({
              first: vi.fn().mockImplementation(async () => storedRow),
            }),
          };
        }
        return {
          bind: vi.fn().mockReturnValue({
            first: vi.fn().mockResolvedValue(null),
            run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
          }),
        };
      });

      // Generate valid HMAC signature for mock secret
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode('test-secret'),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      const signatureBytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(orderPayload));
      const sigHex = Array.from(new Uint8Array(signatureBytes))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      const req = new Request('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/tiktok-shop', {
        method: 'POST',
        body: orderPayload,
        headers: {
          'Content-Type': 'application/json',
          'x-tts-signature': sigHex,
        },
      });

      const res = await tiktokShopPOST(req as any);
      const json = (await res.json()) as Record<string, unknown>;
      expect(json).toEqual({
        ok: true,
        network: 'tiktok_shop',
        conversionEventId: expect.any(String),
        transactionId: 'ord-12345',
        tenantId: 'tenant-shop-1',
        commissionUsd: 22.5,
        status: 'pending',
        statusChanged: false,
      });

      // Canonical Inngest event emitted with real conversionEventId
      expect(mocks.mockInngestSend).toHaveBeenCalledWith({
        name: 'conversion.created',
        data: {
          conversionEventId: json.conversionEventId,
          tenantId: 'tenant-shop-1',
          sourceTable: 'conversion_events',
          status: 'pending',
        },
      });

      // Approved-only revenue invariant: pending TikTok Shop receipts must NOT
      // write conversion revenue events before approval.
      expect(mocks.mockWriteConversionRevenueEvent).not.toHaveBeenCalled();
    });
  });
});
