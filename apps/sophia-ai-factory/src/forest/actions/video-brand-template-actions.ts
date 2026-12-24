/**
 * Workspace Video Brand Template Server Actions
 *
 * Zero-migration persistence for workspace 1-click Video Brand Templates via
 * `platform-config-repo` (encrypted key-value store in D1 `platform_configs`).
 *
 * Layer: forest (imports seed + tree only)
 * @module forest/actions/video-brand-template-actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId } from '@/seed/auth/org-resolver';
import {
  getPlatformConfig,
  setPlatformConfig,
  type PlatformConfigKey,
} from '@/seed/db/platform-config-repo';
import { logger } from '@/seed/utils/logger-utility';
import {
  DEFAULT_VIDEO_BRAND_TEMPLATE,
  VideoBrandTemplateSchema,
  normalizeVideoBrandTemplate,
  type VideoBrandTemplate,
} from '@/tree/video/ai-producer';

export interface VideoBrandTemplateActionResult {
  readonly success: boolean;
  readonly template?: VideoBrandTemplate;
  readonly error?: string;
  readonly code?: 'UNAUTHORIZED' | 'VALIDATION_ERROR' | 'STORAGE_ERROR';
}

function buildBrandTemplateConfigKey(tenantId: string): PlatformConfigKey {
  // Stored in D1 `platform_configs` without SQL migrations or widening seed union outside Tree-15B.
  return `video_brand_template:${tenantId}` as PlatformConfigKey;
}

async function resolveTenantId(userId: string): Promise<string> {
  const orgId = await resolveOrgId(userId);
  return orgId && orgId.trim().length > 0 ? orgId.trim() : userId;
}

/**
 * Loads the active workspace Video Brand Template, falling back to the
 * built-in `sophia_emerald_founder` default when unset or unreadable.
 */
export async function getWorkspaceVideoBrandTemplateAction(): Promise<VideoBrandTemplateActionResult> {
  const user = await getCurrentUser();
  if (!user?.id) {
    return { success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' };
  }

  let tenantId = user.id;
  try {
    tenantId = await resolveTenantId(user.id);
    const key = buildBrandTemplateConfigKey(tenantId);
    const rawJson = await getPlatformConfig(key);
    if (!rawJson) {
      return { success: true, template: { ...DEFAULT_VIDEO_BRAND_TEMPLATE } };
    }
    const parsedJson: unknown = JSON.parse(rawJson);
    return { success: true, template: normalizeVideoBrandTemplate(parsedJson) };
  } catch (err) {
    logger.warn(
      'video_brand_template.read_fallback',
      err instanceof Error ? err : new Error(String(err)),
      { tenantId },
    );
    return { success: true, template: { ...DEFAULT_VIDEO_BRAND_TEMPLATE } };
  }
}

/**
 * Validates and persists the workspace Video Brand Template to
 * `platform_configs` encrypted at rest. Fails closed on org resolution error
 * so writes never split-brain across orgId and userId keys.
 */
export async function saveWorkspaceVideoBrandTemplateAction(
  rawInput: unknown,
): Promise<VideoBrandTemplateActionResult> {
  const user = await getCurrentUser();
  if (!user?.id) {
    return { success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' };
  }

  const parsed = VideoBrandTemplateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'INVALID_BRAND_TEMPLATE',
      code: 'VALIDATION_ERROR',
    };
  }

  let tenantId = user.id;
  try {
    tenantId = await resolveTenantId(user.id);
    const key = buildBrandTemplateConfigKey(tenantId);
    const saved = await setPlatformConfig(key, JSON.stringify(parsed.data), user.id);
    if (!saved) {
      return {
        success: false,
        error: 'STORAGE_UNAVAILABLE',
        code: 'STORAGE_ERROR',
      };
    }
    return { success: true, template: parsed.data };
  } catch (err) {
    logger.error(
      'video_brand_template.save_failed',
      err instanceof Error ? err : new Error(String(err)),
      { tenantId },
    );
    return {
      success: false,
      error: 'STORAGE_ERROR',
      code: 'STORAGE_ERROR',
    };
  }
}
