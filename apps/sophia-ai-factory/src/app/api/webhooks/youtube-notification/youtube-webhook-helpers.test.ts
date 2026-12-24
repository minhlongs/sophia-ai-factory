/** @vitest-environment node */
/**
 * Fail-Closed Tenant Isolation Tests for TikTok & YouTube Webhook Helpers
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  recordPerformanceEventIdempotent: vi.fn(),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
  loggerInfo: vi.fn(),
}));

vi.mock('@/tree/performance/events', () => ({
  recordPerformanceEventIdempotent: mocks.recordPerformanceEventIdempotent,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
    info: mocks.loggerInfo,
  },
}));

import { ingestYouTubePerformanceEvent } from './youtube-webhook-helpers';
import { ingestTikTokPerformanceEvent } from '../tiktok-notification/tiktok-webhook-helpers';

describe('Webhook Performance Event Ingestion Tenant Isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['', '   ', 'default', 'sophia-global', 'all', '*', 'tenant%'])(
    'YouTube helper fails closed and logs warning when tenantId is invalid (%s)',
    async (badTenant) => {
      await ingestYouTubePerformanceEvent('vid_123', badTenant, {
        views: 100,
        likes: 10,
        comments: 2,
      });

      expect(mocks.recordPerformanceEventIdempotent).not.toHaveBeenCalled();
      expect(mocks.loggerWarn).toHaveBeenCalledWith(
        expect.stringContaining('missing or invalid tenantId'),
        expect.objectContaining({ videoId: 'vid_123' }),
      );
    },
  );

  it.each(['', '   ', 'default', 'sophia-global', 'all', '*', 'tenant%'])(
    'TikTok helper fails closed and logs warning when tenantId is invalid (%s)',
    async (badTenant) => {
      await ingestTikTokPerformanceEvent('pub_456', badTenant, {
        views: 250,
        likes: 15,
        comments: 4,
        shares: 3,
      });

      expect(mocks.recordPerformanceEventIdempotent).not.toHaveBeenCalled();
      expect(mocks.loggerWarn).toHaveBeenCalledWith(
        expect.stringContaining('missing or invalid tenantId'),
        expect.objectContaining({ publishId: 'pub_456' }),
      );
    },
  );

  it('YouTube helper records event with trimmed valid tenantId', async () => {
    await ingestYouTubePerformanceEvent('vid_123', ' org_valid_yt ', {
      views: 100,
      likes: 10,
      comments: 2,
    });

    expect(mocks.recordPerformanceEventIdempotent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: 'org_valid_yt',
        channel: 'youtube',
        entityId: 'vid_123',
      }),
    );
  });

  it('TikTok helper records event with trimmed valid tenantId', async () => {
    await ingestTikTokPerformanceEvent('pub_456', ' org_valid_tt ', {
      views: 250,
      likes: 15,
      comments: 4,
      shares: 3,
    });

    expect(mocks.recordPerformanceEventIdempotent).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: 'org_valid_tt',
        channel: 'tiktok',
        entityId: 'pub_456',
      }),
    );
  });
});
