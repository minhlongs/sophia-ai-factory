/**
 * Sophia MCP Tool: `sophia_check_social_channel_readiness`
 *
 * Inspects the authenticated owner's connected social publishing channels in D1
 * (`publishing_channels`, with `youtube_channel_configs` fallback for YouTube
 * Shorts, and optional `channel_quotas` daily cap usage) and returns structured
 * readiness telemetry matching ZAi's `SophiaReadinessResponseSchema`.
 *
 * Layer: tree (imports seed + local MCP types only)
 * @module tree/mcp-video-agent/social-channel-readiness-mcp-tool
 */

import { z } from 'zod';
import { getD1, type D1Database } from '@/seed/db/client';
import type { McpToolCallContext, McpToolDescriptor } from './mcp-protocol-types';
import type { ToolExecutionResult } from './mcp-tool-handlers';

export const SOCIAL_READINESS_PLATFORMS = [
  'YOUTUBE_SHORTS',
  'TIKTOK_V2',
  'INSTAGRAM_REELS',
] as const;

export type SocialReadinessPlatform = (typeof SOCIAL_READINESS_PLATFORMS)[number];

export type SocialReadinessBlockingReason =
  | 'CHANNEL_NOT_CONNECTED'
  | 'OAUTH_TOKEN_EXPIRED_OR_EXPIRING_SOON'
  | 'KILL_SWITCH_ACTIVE'
  | 'DAILY_CAP_EXCEEDED';

export interface SocialChannelReadinessItem {
  readonly platform: SocialReadinessPlatform;
  readonly channelId: string;
  readonly connected: boolean;
  readonly tokenValid: boolean;
  readonly tokenExpiresAt: number | null;
  readonly killSwitchActive: boolean;
  readonly dailyCap: number;
  readonly remainingToday: number;
  readonly cooldownActive: boolean;
  readonly nextScheduledSlotMs: number | null;
  readonly readyForAtozPrepare: boolean;
  readonly blockingReasons: readonly SocialReadinessBlockingReason[];
}

export interface SocialChannelReadinessResult {
  readonly allReady: boolean;
  readonly channels: readonly SocialChannelReadinessItem[];
}

export interface CheckSocialChannelReadinessDeps {
  readonly getDb?: () => Promise<D1Database | null>;
}

const TOKEN_EXPIRY_SAFETY_BUFFER_MS = 15 * 60 * 1000;

const PLATFORM_CONFIG: Readonly<
  Record<
    SocialReadinessPlatform,
    { readonly provider: 'youtube' | 'tiktok' | 'instagram'; readonly dailyCap: number }
  >
> = {
  YOUTUBE_SHORTS: { provider: 'youtube', dailyCap: 6 },
  TIKTOK_V2: { provider: 'tiktok', dailyCap: 4 },
  INSTAGRAM_REELS: { provider: 'instagram', dailyCap: 4 },
};

const KILL_SWITCH_STATUSES: ReadonlySet<string> = new Set(['suspended', 'paused', 'revoked']);

export const CheckSocialChannelReadinessInputSchema = z.object({
  channels: z
    .array(
      z.object({
        platform: z.enum(SOCIAL_READINESS_PLATFORMS),
        channelId: z.string().trim().min(1).max(160),
      }),
    )
    .min(1)
    .max(20),
  nowMs: z.number().finite().positive().optional(),
});

export const CHECK_SOCIAL_CHANNEL_READINESS_TOOL_DESCRIPTOR: McpToolDescriptor = {
  name: 'sophia_check_social_channel_readiness',
  description:
    'Check OAuth token validity, kill-switch status, and remaining daily publish quota for the authenticated owner’s YouTube Shorts, TikTok v2, and Instagram Reels channels.',
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
    riskLevel: 'safe',
  },
  inputSchema: {
    type: 'object',
    required: ['channels'],
    properties: {
      channels: {
        type: 'array',
        minItems: 1,
        maxItems: 20,
        items: {
          type: 'object',
          required: ['platform', 'channelId'],
          properties: {
            platform: { type: 'string', enum: [...SOCIAL_READINESS_PLATFORMS] },
            channelId: { type: 'string', minLength: 1, maxLength: 160 },
          },
          additionalProperties: false,
        },
      },
      nowMs: { type: 'number', exclusiveMinimum: 0 },
    },
    additionalProperties: false,
  },
};

interface PublishingChannelRow {
  readonly id: string;
  readonly provider: string;
  readonly external_account_id: string;
  readonly status: string;
  readonly expires_at: number | string | null;
}

interface YoutubeChannelConfigRow {
  readonly id: string;
  readonly channel_id: string;
  readonly is_active: number | boolean | null;
}

interface ChannelQuotaRow {
  readonly channel_id: string;
  readonly daily_limit: number;
  readonly used_today: number;
}

function normalizeEpochMs(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed < 1e12 ? Math.round(parsed * 1000) : Math.round(parsed);
}

async function safeQueryAll<T>(
  db: D1Database,
  sql: string,
  ...bindings: readonly unknown[]
): Promise<readonly T[]> {
  try {
    const stmt = db.prepare(sql);
    const bound = bindings.length > 0 ? stmt.bind(...bindings) : stmt;
    const res = await bound.all<T>();
    return Array.isArray(res?.results) ? res.results : [];
  } catch {
    return [];
  }
}

function isWildcardChannelId(channelId: string): boolean {
  return channelId === '*' || channelId === 'default';
}

function findMatchingPublishingChannel(
  rows: readonly PublishingChannelRow[],
  provider: string,
  channelId: string,
): PublishingChannelRow | undefined {
  const providerRows = rows.filter((row) => (row.provider ?? '').toLowerCase() === provider);
  if (isWildcardChannelId(channelId)) {
    return (
      providerRows.find((row) => (row.status ?? '').toLowerCase() === 'active') ??
      providerRows[0]
    );
  }
  return providerRows.find(
    (row) => row.id === channelId || row.external_account_id === channelId,
  );
}

function findMatchingYoutubeConfig(
  rows: readonly YoutubeChannelConfigRow[],
  channelId: string,
): YoutubeChannelConfigRow | undefined {
  if (isWildcardChannelId(channelId)) {
    return rows.find((row) => Number(row.is_active ?? 1) !== 0) ?? rows[0];
  }
  return rows.find((row) => row.id === channelId || row.channel_id === channelId);
}

function resolveQuotaForChannel(
  quotaRows: readonly ChannelQuotaRow[],
  candidateIds: readonly string[],
  defaultDailyCap: number,
): { readonly dailyCap: number; readonly remainingToday: number } {
  const matched = quotaRows.find((q) => candidateIds.includes(q.channel_id));
  if (!matched) {
    return { dailyCap: defaultDailyCap, remainingToday: defaultDailyCap };
  }
  const dailyCap =
    Number.isFinite(matched.daily_limit) && matched.daily_limit >= 0
      ? Math.floor(matched.daily_limit)
      : defaultDailyCap;
  const usedToday =
    Number.isFinite(matched.used_today) && matched.used_today > 0
      ? Math.floor(matched.used_today)
      : 0;
  return {
    dailyCap,
    remainingToday: Math.max(0, dailyCap - usedToday),
  };
}

function evaluateSingleChannel(params: {
  readonly platform: SocialReadinessPlatform;
  readonly channelId: string;
  readonly nowMs: number;
  readonly publishingRows: readonly PublishingChannelRow[];
  readonly youtubeConfigRows: readonly YoutubeChannelConfigRow[];
  readonly quotaRows: readonly ChannelQuotaRow[];
}): SocialChannelReadinessItem {
  const { platform, channelId, nowMs, publishingRows, youtubeConfigRows, quotaRows } = params;
  const config = PLATFORM_CONFIG[platform];

  const pubRow = findMatchingPublishingChannel(publishingRows, config.provider, channelId);
  const ytConfigRow =
    !pubRow && platform === 'YOUTUBE_SHORTS'
      ? findMatchingYoutubeConfig(youtubeConfigRows, channelId)
      : undefined;

  if (!pubRow && !ytConfigRow) {
    return {
      platform,
      channelId,
      connected: false,
      tokenValid: false,
      tokenExpiresAt: null,
      killSwitchActive: false,
      dailyCap: config.dailyCap,
      remainingToday: config.dailyCap,
      cooldownActive: false,
      nextScheduledSlotMs: null,
      readyForAtozPrepare: false,
      blockingReasons: ['CHANNEL_NOT_CONNECTED'],
    };
  }

  let status: string;
  let tokenExpiresAt: number | null;
  let candidateQuotaIds: readonly string[];

  if (pubRow) {
    status = (pubRow.status ?? '').trim().toLowerCase();
    tokenExpiresAt = normalizeEpochMs(pubRow.expires_at);
    candidateQuotaIds = [pubRow.id, pubRow.external_account_id, channelId];
  } else {
    const isActive = Number(ytConfigRow!.is_active ?? 1) !== 0;
    status = isActive ? 'active' : 'paused';
    tokenExpiresAt = null;
    candidateQuotaIds = [ytConfigRow!.id, ytConfigRow!.channel_id, channelId];
  }

  const killSwitchActive = KILL_SWITCH_STATUSES.has(status);
  const tokenValid =
    status === 'active' &&
    (tokenExpiresAt === null || tokenExpiresAt > nowMs + TOKEN_EXPIRY_SAFETY_BUFFER_MS);
  const { dailyCap, remainingToday } = resolveQuotaForChannel(
    quotaRows,
    candidateQuotaIds,
    config.dailyCap,
  );

  const blockingReasons: SocialReadinessBlockingReason[] = [];
  if (killSwitchActive) {
    blockingReasons.push('KILL_SWITCH_ACTIVE');
  }
  if (!tokenValid) {
    blockingReasons.push('OAUTH_TOKEN_EXPIRED_OR_EXPIRING_SOON');
  }
  if (remainingToday <= 0) {
    blockingReasons.push('DAILY_CAP_EXCEEDED');
  }

  return {
    platform,
    channelId,
    connected: true,
    tokenValid,
    tokenExpiresAt,
    killSwitchActive,
    dailyCap,
    remainingToday,
    cooldownActive: false,
    nextScheduledSlotMs: null,
    readyForAtozPrepare: blockingReasons.length === 0,
    blockingReasons,
  };
}

export async function executeCheckSocialChannelReadinessTool(
  rawArgs: unknown,
  context: McpToolCallContext,
  deps?: CheckSocialChannelReadinessDeps,
): Promise<ToolExecutionResult> {
  const ownerId = context.ownerId?.trim() ?? '';
  if (!ownerId) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: 'Authenticated ownerId is required to check social channel readiness.',
    };
  }

  const parsed = CheckSocialChannelReadinessInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message:
        parsed.error.issues[0]?.message ?? 'Invalid social channel readiness parameters',
    };
  }

  const nowMs = parsed.data.nowMs ?? Date.now();
  const db = await (deps?.getDb ? deps.getDb() : getD1());

  const todayUtc = new Date(nowMs).toISOString().slice(0, 10);
  const needsYoutubeFallback = parsed.data.channels.some(
    (c) => c.platform === 'YOUTUBE_SHORTS',
  );

  const [publishingRows, youtubeConfigRows, quotaRows] = db
    ? await Promise.all([
        safeQueryAll<PublishingChannelRow>(
          db,
          'SELECT id, provider, external_account_id, status, expires_at FROM publishing_channels WHERE user_id = ?1',
          ownerId,
        ),
        needsYoutubeFallback
          ? safeQueryAll<YoutubeChannelConfigRow>(
              db,
              'SELECT id, channel_id, is_active FROM youtube_channel_configs WHERE user_id = ?1',
              ownerId,
            )
          : Promise.resolve<readonly YoutubeChannelConfigRow[]>([]),
        safeQueryAll<ChannelQuotaRow>(
          db,
          'SELECT channel_id, daily_limit, used_today FROM channel_quotas WHERE day = ?1',
          todayUtc,
        ),
      ])
    : [[], [], []];

  const channels = parsed.data.channels.map((target) =>
    evaluateSingleChannel({
      platform: target.platform,
      channelId: target.channelId,
      nowMs,
      publishingRows,
      youtubeConfigRows,
      quotaRows,
    }),
  );

  const result: SocialChannelReadinessResult = {
    allReady: channels.every((c) => c.readyForAtozPrepare),
    channels,
  };

  return {
    ok: true,
    data: result,
  };
}
