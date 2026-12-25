import { describe, expect, it } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import {
  executeCheckSocialChannelReadinessTool,
  type SocialChannelReadinessResult,
} from '../social-channel-readiness-mcp-tool';

interface MockTables {
  readonly publishing_channels?: readonly Record<string, unknown>[];
  readonly youtube_channel_configs?: readonly Record<string, unknown>[];
  readonly channel_quotas?: readonly Record<string, unknown>[];
  readonly throwOnTables?: readonly string[];
}

function createMockD1(tables: MockTables): D1Database {
  const throwSet = new Set(tables.throwOnTables ?? []);
  return {
    prepare(sql: string) {
      const normalized = sql.toLowerCase();
      const executeAll = async () => {
        if (normalized.includes('from publishing_channels')) {
          if (throwSet.has('publishing_channels')) {
            throw new Error('no such table: publishing_channels');
          }
          return { results: [...(tables.publishing_channels ?? [])] };
        }
        if (normalized.includes('from youtube_channel_configs')) {
          if (throwSet.has('youtube_channel_configs')) {
            throw new Error('no such table: youtube_channel_configs');
          }
          return { results: [...(tables.youtube_channel_configs ?? [])] };
        }
        if (normalized.includes('from channel_quotas')) {
          if (throwSet.has('channel_quotas')) {
            throw new Error('no such table: channel_quotas');
          }
          return { results: [...(tables.channel_quotas ?? [])] };
        }
        return { results: [] };
      };
      return {
        bind: () => ({ all: executeAll }),
        all: executeAll,
      };
    },
  } as unknown as D1Database;
}

const FIXED_NOW_MS = Date.UTC(2026, 11, 25, 12, 0, 0);

describe('sophia_check_social_channel_readiness MCP tool', () => {
  it('returns ready=true for connected active channels with valid ms/sec tokens and respects channel_quotas', async () => {
    const db = createMockD1({
      publishing_channels: [
        {
          id: 'ch_yt_1',
          provider: 'youtube',
          external_account_id: 'UC_MASTER_01',
          status: 'active',
          // seconds epoch (+2 hours) -> normalized to ms
          expires_at: Math.floor((FIXED_NOW_MS + 2 * 60 * 60 * 1000) / 1000),
        },
        {
          id: 'ch_tt_1',
          provider: 'tiktok',
          external_account_id: 'tt_creator_99',
          status: 'active',
          // ms epoch (+3 hours)
          expires_at: FIXED_NOW_MS + 3 * 60 * 60 * 1000,
        },
      ],
      channel_quotas: [
        { channel_id: 'ch_yt_1', daily_limit: 6, used_today: 2 },
      ],
    });

    const res = await executeCheckSocialChannelReadinessTool(
      {
        nowMs: FIXED_NOW_MS,
        channels: [
          { platform: 'YOUTUBE_SHORTS', channelId: 'UC_MASTER_01' },
          { platform: 'TIKTOK_V2', channelId: 'default' },
        ],
      },
      { ownerId: 'owner_master_01' },
      { getDb: async () => db },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as SocialChannelReadinessResult;
    expect(data.allReady).toBe(true);
    expect(data.channels).toHaveLength(2);

    expect(data.channels[0]).toEqual({
      platform: 'YOUTUBE_SHORTS',
      channelId: 'UC_MASTER_01',
      connected: true,
      tokenValid: true,
      tokenExpiresAt: FIXED_NOW_MS + 2 * 60 * 60 * 1000,
      killSwitchActive: false,
      dailyCap: 6,
      remainingToday: 4,
      cooldownActive: false,
      nextScheduledSlotMs: null,
      readyForAtozPrepare: true,
      blockingReasons: [],
    });

    expect(data.channels[1]).toEqual({
      platform: 'TIKTOK_V2',
      channelId: 'default',
      connected: true,
      tokenValid: true,
      tokenExpiresAt: FIXED_NOW_MS + 3 * 60 * 60 * 1000,
      killSwitchActive: false,
      dailyCap: 4,
      remainingToday: 4,
      cooldownActive: false,
      nextScheduledSlotMs: null,
      readyForAtozPrepare: true,
      blockingReasons: [],
    });
  });

  it('flags expiring tokens, kill-switch statuses, daily cap exhaustion, and unconnected channels', async () => {
    const db = createMockD1({
      publishing_channels: [
        {
          id: 'ch_yt_exp',
          provider: 'youtube',
          external_account_id: 'UC_EXPIRING',
          status: 'active',
          // expires in 5 minutes (< 15m safety buffer)
          expires_at: FIXED_NOW_MS + 5 * 60 * 1000,
        },
        {
          id: 'ch_tt_kill',
          provider: 'tiktok',
          external_account_id: 'tt_paused',
          status: 'paused',
          expires_at: FIXED_NOW_MS + 60 * 60 * 1000,
        },
        {
          id: 'ch_ig_cap',
          provider: 'instagram',
          external_account_id: 'ig_capped',
          status: 'active',
          expires_at: null,
        },
      ],
      channel_quotas: [
        { channel_id: 'ch_ig_cap', daily_limit: 4, used_today: 4 },
      ],
    });

    const res = await executeCheckSocialChannelReadinessTool(
      {
        nowMs: FIXED_NOW_MS,
        channels: [
          { platform: 'YOUTUBE_SHORTS', channelId: 'UC_EXPIRING' },
          { platform: 'TIKTOK_V2', channelId: 'tt_paused' },
          { platform: 'INSTAGRAM_REELS', channelId: 'ig_capped' },
          { platform: 'INSTAGRAM_REELS', channelId: 'ig_missing' },
        ],
      },
      { ownerId: 'owner_master_01' },
      { getDb: async () => db },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as SocialChannelReadinessResult;
    expect(data.allReady).toBe(false);

    expect(data.channels[0]?.tokenValid).toBe(false);
    expect(data.channels[0]?.blockingReasons).toContain('OAUTH_TOKEN_EXPIRED_OR_EXPIRING_SOON');
    expect(data.channels[0]?.readyForAtozPrepare).toBe(false);

    expect(data.channels[1]?.killSwitchActive).toBe(true);
    expect(data.channels[1]?.blockingReasons).toContain('KILL_SWITCH_ACTIVE');
    expect(data.channels[1]?.readyForAtozPrepare).toBe(false);

    expect(data.channels[2]?.remainingToday).toBe(0);
    expect(data.channels[2]?.blockingReasons).toEqual(['DAILY_CAP_EXCEEDED']);
    expect(data.channels[2]?.readyForAtozPrepare).toBe(false);

    expect(data.channels[3]?.connected).toBe(false);
    expect(data.channels[3]?.blockingReasons).toEqual(['CHANNEL_NOT_CONNECTED']);
    expect(data.channels[3]?.readyForAtozPrepare).toBe(false);
  });

  it('falls back to youtube_channel_configs for YOUTUBE_SHORTS and tolerates missing D1 tables', async () => {
    const db = createMockD1({
      youtube_channel_configs: [
        { id: 'ycc_01', channel_id: 'UC_FALLBACK_01', is_active: 1 },
      ],
      throwOnTables: ['publishing_channels', 'channel_quotas'],
    });

    const res = await executeCheckSocialChannelReadinessTool(
      {
        nowMs: FIXED_NOW_MS,
        channels: [{ platform: 'YOUTUBE_SHORTS', channelId: '*' }],
      },
      { ownerId: 'owner_master_01' },
      { getDb: async () => db },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as SocialChannelReadinessResult;
    expect(data.allReady).toBe(true);
    expect(data.channels[0]?.connected).toBe(true);
    expect(data.channels[0]?.tokenValid).toBe(true);
    expect(data.channels[0]?.dailyCap).toBe(6);
    expect(data.channels[0]?.remainingToday).toBe(6);
  });

  it('rejects empty channels array or missing ownerId cleanly', async () => {
    const emptyChannels = await executeCheckSocialChannelReadinessTool(
      { channels: [] },
      { ownerId: 'owner_1' },
      { getDb: async () => null },
    );
    expect(emptyChannels.ok).toBe(false);

    const missingOwner = await executeCheckSocialChannelReadinessTool(
      { channels: [{ platform: 'YOUTUBE_SHORTS', channelId: 'UC_1' }] },
      { ownerId: '' },
      { getDb: async () => null },
    );
    expect(missingOwner.ok).toBe(false);
  });
});
