/**
 * Channel resolution and validation helpers for POST /api/v1/videos/[id]/distribute
 *
 * @module app/api/v1/videos/[id]/distribute/distribute-helpers
 */

import { z } from 'zod';
import type { D1Database } from '@cloudflare/workers-types';
import type { ChannelProvider } from '@/forest/publishing/publisher-interface';

export const CHANNEL_PROVIDERS: [ChannelProvider, ...ChannelProvider[]] = [
  'tiktok', 'youtube', 'instagram', 'pinterest', 'linkedin', 'zalo',
  'facebook', 'twitter', 'threads', 'reddit', 'bluesky', 'mastodon', 'telegram',
];

/**
 * Providers backed by an actual executable adapter in `publisher-factory.ts`.
 * API-declared providers outside this set (`reddit`, `bluesky`, `mastodon`) are
 * rejected fail-closed so they cannot enqueue unexecutable publishing jobs.
 */
export const EXECUTABLE_CHANNEL_PROVIDERS: ReadonlySet<ChannelProvider> = new Set<ChannelProvider>([
  'tiktok',
  'youtube',
  'instagram',
  'facebook',
  'twitter',
  'pinterest',
  'linkedin',
  'zalo',
  'threads',
  'telegram',
]);

export function findUnsupportedChannelProviders(
  providers: readonly string[],
): string[] {
  return providers.filter((p) => !EXECUTABLE_CHANNEL_PROVIDERS.has(p as ChannelProvider));
}

export const distributeSchema = z
  .object({
    channelIds: z.array(z.string().min(1).max(128)).min(1).max(20).optional(),
    channelProviders: z.array(z.enum(CHANNEL_PROVIDERS)).min(1).max(CHANNEL_PROVIDERS.length).optional(),
    caption: z.string().max(2200).optional(),
    /** Unix epoch seconds; clamped to [now, now+30days] */
    scheduledAt: z.number().int().positive().optional(),
  })
  .refine(
    (data) => (data.channelIds && data.channelIds.length > 0) || (data.channelProviders && data.channelProviders.length > 0),
    { message: 'Either channelIds or channelProviders must be provided' },
  );

export type DistributeInput = z.infer<typeof distributeSchema>;

export interface ResolvedChannelTarget {
  channelId: string;
  provider: ChannelProvider;
}

export function clampDistributeScheduleTime(scheduledAt?: number): number {
  const now = Math.floor(Date.now() / 1000);
  const maxScheduled = now + 30 * 24 * 3600;
  return scheduledAt ? Math.min(Math.max(scheduledAt, now), maxScheduled) : now;
}

/**
 * Validate explicit `channelIds` against `publishing_channels` (and `telegram_paired_chats`)
 * scoped to `tenant_id = workspaceId` with `status = 'active'`.
 */
export async function resolveExplicitChannels(
  db: D1Database,
  workspaceId: string,
  userId: string,
  channelIds: readonly string[],
): Promise<{
  targets: ResolvedChannelTarget[];
  missingChannelIds: string[];
  unsupportedProviders: string[];
}> {
  const uniqueIds = Array.from(new Set(channelIds));
  const placeholders = uniqueIds.map(() => '?').join(',');

  const { results: channelRows } = await db
    .prepare(
      `SELECT id, provider FROM publishing_channels
       WHERE tenant_id = ? AND id IN (${placeholders}) AND status = 'active'`,
    )
    .bind(workspaceId, ...uniqueIds)
    .all<{ id: string; provider: string }>();

  const foundById = new Map<string, string>();
  for (const r of channelRows ?? []) {
    foundById.set(r.id, r.provider.toLowerCase());
  }

  const remainingIds = uniqueIds.filter((id) => !foundById.has(id));
  if (remainingIds.length > 0) {
    const tgPlaceholders = remainingIds.map(() => '?').join(',');
    const { results: tgRows } = await db
      .prepare(
        `SELECT chat_id FROM telegram_paired_chats
         WHERE (paired_by = ? OR paired_by = ?) AND chat_id IN (${tgPlaceholders})`,
      )
      .bind(workspaceId, userId, ...remainingIds)
      .all<{ chat_id: string }>();

    for (const r of tgRows ?? []) {
      foundById.set(r.chat_id, 'telegram');
    }
  }

  const missingChannelIds: string[] = [];
  const targets: ResolvedChannelTarget[] = [];
  const unsupportedProviders: string[] = [];

  for (const id of uniqueIds) {
    const provider = foundById.get(id);
    if (!provider) {
      missingChannelIds.push(id);
      continue;
    }
    if (!EXECUTABLE_CHANNEL_PROVIDERS.has(provider as ChannelProvider)) {
      unsupportedProviders.push(provider);
      continue;
    }
    targets.push({ channelId: id, provider: provider as ChannelProvider });
  }

  return { targets, missingChannelIds, unsupportedProviders };
}

/**
 * Legacy provider-based channel resolution.
 * Fails closed with `ambiguousProviders` if any requested provider has > 1 active channel
 * in `publishing_channels WHERE tenant_id = workspaceId`.
 */
export async function resolveConnectedChannels(
  db: D1Database,
  workspaceId: string,
  userId: string,
  channelProviders: readonly ChannelProvider[],
): Promise<{
  targets: ResolvedChannelTarget[];
  missingProviders: ChannelProvider[];
  ambiguousProviders: ChannelProvider[];
}> {
  const uniqueProviders = Array.from(new Set(channelProviders));
  const oauthProviders = uniqueProviders.filter((p) => p !== 'telegram');
  const hasTelegram = uniqueProviders.includes('telegram');

  const rowsByProvider = new Map<ChannelProvider, string[]>();

  if (oauthProviders.length > 0) {
    const placeholders = oauthProviders.map(() => '?').join(',');
    const { results: channelRows } = await db
      .prepare(
        `SELECT id, provider FROM publishing_channels
         WHERE tenant_id = ? AND provider IN (${placeholders}) AND status = 'active'
         ORDER BY provider ASC`,
      )
      .bind(workspaceId, ...oauthProviders)
      .all<{ id: string; provider: string }>();

    for (const r of channelRows ?? []) {
      const prov = r.provider.toLowerCase() as ChannelProvider;
      const list = rowsByProvider.get(prov) ?? [];
      list.push(r.id);
      rowsByProvider.set(prov, list);
    }
  }

  if (hasTelegram) {
    const { results: tgRows } = await db
      .prepare(
        `SELECT chat_id FROM telegram_paired_chats
         WHERE paired_by = ? OR paired_by = ?`,
      )
      .bind(workspaceId, userId)
      .all<{ chat_id: string }>();

    const chatIds = Array.from(new Set((tgRows ?? []).map((r) => r.chat_id)));
    if (chatIds.length > 0) {
      rowsByProvider.set('telegram', chatIds);
    }
  }

  const targets: ResolvedChannelTarget[] = [];
  const missingProviders: ChannelProvider[] = [];
  const ambiguousProviders: ChannelProvider[] = [];

  for (const provider of uniqueProviders) {
    const ids = rowsByProvider.get(provider) ?? [];
    if (ids.length === 0) {
      missingProviders.push(provider);
    } else if (ids.length > 1) {
      ambiguousProviders.push(provider);
    } else {
      targets.push({ channelId: ids[0], provider });
    }
  }

  return { targets, missingProviders, ambiguousProviders };
}
