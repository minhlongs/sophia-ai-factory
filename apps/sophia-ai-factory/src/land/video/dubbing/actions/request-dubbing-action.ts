'use server';

/**
 * Server Action: Request APAC Multi-Language Video Dubbing
 *
 * Layer: land (user-facing mutation / Server Action)
 *
 * @module land/video/dubbing/actions/request-dubbing-action
 */

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { ApacLocaleSchema, type ApacLocale } from '@/seed/types/dubbing';
import { createDubbingJob } from '../dubbing-service';

export interface RequestDubbingPayload {
  videoId: string;
  targetLocales: ApacLocale[];
  sourceLocale?: ApacLocale;
  sourceAudioR2Key?: string;
  sourceVideoUrl?: string;
  voiceIds?: Partial<Record<ApacLocale, string>>;
  generateSubtitles?: boolean;
}

export interface RequestDubbingResult {
  success: boolean;
  jobId?: string;
  error?: string;
}

function isSafeHttpsPublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal') ||
      host.endsWith('.local') ||
      host === '::' ||
      host === '::1' ||
      host.startsWith('0.') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('169.254.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(host) ||
      /^f[cd][0-9a-f]{2}:/.test(host) ||
      /^fe[89ab][0-9a-f]:/.test(host) ||
      host.includes('::ffff:')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const RequestDubbingSchema = z.object({
  videoId: z.string().min(1, 'videoId is required').max(128),
  targetLocales: z.array(ApacLocaleSchema).min(1, 'At least one target APAC locale is required'),
  sourceLocale: ApacLocaleSchema.optional().default('vi'),
  sourceAudioR2Key: z.string().max(512).optional(),
  sourceVideoUrl: z
    .string()
    .url()
    .refine(isSafeHttpsPublicUrl, 'sourceVideoUrl must be a public https URL')
    .optional(),
  voiceIds: z.record(ApacLocaleSchema, z.string()).optional(),
  generateSubtitles: z.boolean().optional().default(true),
});

/**
 * Server Action called by UI to request dubbing into target APAC locales.
 */
export async function requestDubbingAction(
  payload: RequestDubbingPayload,
): Promise<RequestDubbingResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'UNAUTHENTICATED' };
    }

    const validated = RequestDubbingSchema.safeParse(payload);
    if (!validated.success) {
      return {
        success: false,
        error: `INVALID_INPUT: ${validated.error.issues.map((i) => i.message).join(', ')}`,
      };
    }

    const { videoId, targetLocales, sourceLocale, sourceAudioR2Key, sourceVideoUrl, voiceIds, generateSubtitles } =
      validated.data;

    // Enforce tenant-scoped R2 key prefix and block path traversal
    if (sourceAudioR2Key !== undefined) {
      const expectedPrefix = `tenants/${user.id}/`;
      if (
        !sourceAudioR2Key.startsWith(expectedPrefix) ||
        sourceAudioR2Key.includes('..') ||
        sourceAudioR2Key.includes('\\') ||
        sourceAudioR2Key.includes('\0')
      ) {
        return { success: false, error: 'FORBIDDEN_R2_KEY' };
      }
    }

    // Fail closed: verify the caller owns videoId in D1
    const db = await getD1();
    if (!db) {
      return { success: false, error: 'DATABASE_UNAVAILABLE' };
    }

    const ownedVideo = await db
      .prepare('SELECT id FROM videos WHERE id = ?1 AND user_id = ?2 LIMIT 1')
      .bind(videoId, user.id)
      .first<{ id: string }>();

    if (!ownedVideo) {
      return { success: false, error: 'VIDEO_NOT_FOUND_OR_FORBIDDEN' };
    }

    const { jobId } = await createDubbingJob({
      videoId,
      targetLocales,
      sourceLocale,
      sourceAudioR2Key,
      sourceVideoUrl,
      voiceIds,
      generateSubtitles,
      userId: user.id,
      tenantId: user.id,
    });

    logger.info('[requestDubbingAction] Dubbing job registered', {
      jobId,
      videoId,
      userId: user.id,
      targetLocales,
    });

    return {
      success: true,
      jobId,
    };
  } catch (err) {
    logger.error('[requestDubbingAction] Unexpected error', { error: String(err) });
    return {
      success: false,
      error: 'INTERNAL_ERROR',
    };
  }
}
