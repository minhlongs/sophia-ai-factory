/**
 * Server Action: 1-Click Viral Cover Thumbnail Generator (9:16 Shorts + 16:9 YouTube CTR).
 * Uses Flux BYOK (`fal.ai`), 0 Bytes stored on Sophia R2.
 * Layer: forest (Server Actions)
 * @module forest/actions/viral-thumbnail-actions
 */

'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveOrgId, resolveOrgOwnerUserId } from '@/seed/auth/org-resolver';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace';
import { assertSafePublicHttpsUrl, isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { lookupUserApiKey, type UserApiKeyLookupResult } from '@/tree/byok/user-api-key-store';

export type ViralCoverThumbnailFormat = 'shorts_9x16' | 'youtube_16x9';

const GenerateViralCoverThumbnailSchema = z.object({
  productName: z.string().trim().min(1).max(120),
  productDomain: z.string().trim().max(120).optional(),
  productUrl: z.string().trim().max(500).optional(),
  ctrHeadline: z.string().trim().max(64).optional(),
  vanityCoupon: z.string().trim().max(40).nullable().optional(),
  format: z.enum(['shorts_9x16', 'youtube_16x9']).default('shorts_9x16'),
  locale: z.enum(['vi', 'en']).default('vi'),
});

export type GenerateViralCoverThumbnailInput = z.input<typeof GenerateViralCoverThumbnailSchema>;

export type GenerateViralCoverThumbnailErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_INPUT'
  | 'BYOK_FAL_KEY_REQUIRED'
  | 'BYOK_STORE_UNAVAILABLE'
  | 'FAL_BALANCE_EXHAUSTED'
  | 'UNSAFE_IMAGE_URL'
  | 'THUMBNAIL_GENERATION_FAILED';

export type GenerateViralCoverThumbnailResult =
  | {
      readonly success: true;
      readonly imageUrl: string;
      readonly provider: 'fal-ai' | 'openai';
      readonly modelId?: string;
      readonly format?: ViralCoverThumbnailFormat;
      readonly resolvedDomain?: string;
      readonly ctrHeadline?: string;
    }
  | { readonly success: false; readonly code: GenerateViralCoverThumbnailErrorCode; readonly error: string };

function resolveProductDomainFromInput(
  productDomain?: string,
  productUrl?: string,
): { readonly ok: true; readonly domain?: string } | { readonly ok: false; readonly error: string } {
  const explicitDomain = productDomain?.trim();
  const rawUrl = productUrl?.trim();
  if (!rawUrl) {
    return { ok: true, ...(explicitDomain ? { domain: explicitDomain } : {}) };
  }
  try {
    const safeUrl = assertSafePublicHttpsUrl(rawUrl);
    const extracted = safeUrl.hostname.replace(/^www\./i, '');
    return { ok: true, domain: extracted || explicitDomain };
  } catch (err: unknown) {
    return { ok: false, error: toError(err).message };
  }
}

function buildDeAiViralCoverPrompt(
  productName: string,
  productDomain?: string,
  vanityCoupon?: string | null,
  format: ViralCoverThumbnailFormat = 'shorts_9x16',
): string {
  const domainHint = productDomain ? ` featuring clean editorial SaaS workspace context inspired by ${productDomain}` : '';
  const offerMood = vanityCoupon ? ', subtle creator launch-day excitement' : '';
  if (format === 'youtube_16x9') {
    return [
      `Widescreen 16:9 high-CTR YouTube editorial creator thumbnail photograph for ${productName}${domainHint}${offerMood}.`,
      'Shot on iPhone 16 Pro 24mm main lens in crisp 5400K natural window daylight.',
      'Rule-of-thirds composition with expressive founder-creator positioned on the right next to a sleek laptop and matte aluminum studio desk, leaving clean uncluttered negative space on the left for an optional headline badge, natural skin tones, realistic materials, high contrast focal clarity.',
      'Zero text overlays, zero embedded words, zero garbled letters, zero watermarks, zero neon purple lighting, zero plastic RGB keyboards, zero CGI gloss.',
    ].join(' ');
  }
  return [
    `Vertical 9:16 editorial creator cover photograph for ${productName}${domainHint}${offerMood}.`,
    'Shot on iPhone 16 Pro 24mm main lens in crisp 5400K natural window daylight.',
    'Authentic modern minimalist founder desk with a sleek laptop and matte aluminum studio accents, natural skin tones and realistic materials, shallow depth of field, high-contrast clean focal composition for YouTube Shorts and TikTok cover.',
    'Zero text overlays, zero garbled letters, zero watermarks, zero neon purple lighting, zero plastic RGB keyboards, zero CGI gloss.',
  ].join(' ');
}

async function resolveTenantFalApiKey(userId: string, orgId: string | null): Promise<UserApiKeyLookupResult> {
  const primary = orgId
    ? await lookupUserApiKey(userId, 'fal-ai', orgId)
    : await lookupUserApiKey(userId, 'fal-ai');
  if (primary.status !== 'NOT_CONFIGURED' || !orgId || orgId === userId) return primary;

  // Re-verify live workspace membership before org-owner BYOK fallback (guards stale L1/KV orgId cache).
  let hasAccess = false;
  try {
    hasAccess = await verifyWorkspaceAccess(orgId, userId);
  } catch {
    return { status: 'STORE_UNAVAILABLE' };
  }
  if (!hasAccess) return { status: 'NOT_CONFIGURED' };

  const ownerUserId = await resolveOrgOwnerUserId(orgId).catch(() => null);
  if (!ownerUserId || ownerUserId === userId) return primary;
  return lookupUserApiKey(ownerUserId, 'fal-ai', orgId);
}

function mapGenerationError(
  err: unknown,
  locale: 'vi' | 'en',
  format: ViralCoverThumbnailFormat = 'shorts_9x16',
): GenerateViralCoverThumbnailResult {
  const isVi = locale === 'vi';
  const formatLabelVi = format === 'youtube_16x9' ? 'thumbnail YouTube 16:9' : 'ảnh bìa 9:16';
  const formatLabelEn = format === 'youtube_16x9' ? '16:9 YouTube thumbnail' : '9:16 cover thumbnail';
  const statusCode =
    err instanceof Error &&
    err.name === 'ThumbnailClientError' &&
    'statusCode' in err &&
    typeof (err as { statusCode?: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : null;

  if (statusCode === 402 || statusCode === 403) {
    return {
      success: false,
      code: 'FAL_BALANCE_EXHAUSTED',
      error: isVi
        ? 'Tài khoản BYOK fal.ai hết số dư hoặc không có quyền gọi Flux (HTTP 402/403). Vui lòng nạp thêm credits tại fal.ai và thử lại.'
        : 'Your fal.ai BYOK account has insufficient balance or lacks Flux access (HTTP 402/403). Please top up credits on fal.ai and retry.',
    };
  }
  if (statusCode !== null && statusCode > 0) {
    return {
      success: false,
      code: 'THUMBNAIL_GENERATION_FAILED',
      error: isVi
        ? `Không thể tạo ${formatLabelVi} (HTTP ${statusCode}). Vui lòng thử lại sau.`
        : `Failed to generate ${formatLabelEn} (HTTP ${statusCode}). Please try again.`,
    };
  }
  return {
    success: false,
    code: 'THUMBNAIL_GENERATION_FAILED',
    error: isVi
      ? `Đã xảy ra lỗi khi tạo ${formatLabelVi}. Vui lòng thử lại.`
      : `An unexpected error occurred while generating the ${formatLabelEn}. Please try again.`,
  };
}

async function resolveFalApiKeyForAction(
  userId: string,
  locale: 'vi' | 'en',
  format: ViralCoverThumbnailFormat,
): Promise<{ readonly ok: true; readonly apiKey: string } | { readonly ok: false; readonly response: GenerateViralCoverThumbnailResult }> {
  const isVi = locale === 'vi';
  let orgId: string | null = null;
  try {
    orgId = await resolveOrgId(userId);
  } catch (err: unknown) {
    logger.warn('resolveOrgId failed in generateViralCoverThumbnailAction', {
      userId,
      error: toError(err).message,
    });
  }

  const keyLookup = await resolveTenantFalApiKey(userId, orgId);
  if (keyLookup.status === 'NOT_CONFIGURED') {
    const missingByFormat: Record<ViralCoverThumbnailFormat, Record<'vi' | 'en', string>> = {
      shorts_9x16: {
        vi: 'Vui lòng kết nối khóa BYOK fal.ai tại Cài đặt để tạo ảnh bìa 9:16.',
        en: 'Connect your fal.ai BYOK key in Settings to generate a 9:16 cover thumbnail.',
      },
      youtube_16x9: {
        vi: 'Vui lòng kết nối khóa BYOK fal.ai tại Cài đặt để tạo thumbnail YouTube 16:9.',
        en: 'Connect your fal.ai BYOK key in Settings to generate a 16:9 YouTube thumbnail.',
      },
    };
    return {
      ok: false,
      response: { success: false, code: 'BYOK_FAL_KEY_REQUIRED', error: missingByFormat[format][locale] },
    };
  }
  if (keyLookup.status !== 'FOUND' || !keyLookup.key.trim()) {
    return {
      ok: false,
      response: {
        success: false,
        code: 'BYOK_STORE_UNAVAILABLE',
        error: isVi
          ? 'Không thể đọc khóa BYOK fal.ai lúc này. Vui lòng thử lại sau.'
          : 'Unable to read your fal.ai BYOK key right now. Please try again shortly.',
      },
    };
  }
  return { ok: true, apiKey: keyLookup.key.trim() };
}

function buildSuccessThumbnailResponse(params: {
  result: { readonly imageUrl: string; readonly provider?: 'fal-ai' | 'openai'; readonly modelId?: string };
  includeExtendedMetadata: boolean;
  format: ViralCoverThumbnailFormat;
  resolvedDomain?: string;
  ctrHeadline?: string;
}): GenerateViralCoverThumbnailResult {
  const { result, includeExtendedMetadata, format, resolvedDomain, ctrHeadline } = params;
  const trimmedHeadline = ctrHeadline?.trim();
  const extended = includeExtendedMetadata
    ? {
        format,
        ...(resolvedDomain ? { resolvedDomain } : {}),
        ...(trimmedHeadline ? { ctrHeadline: trimmedHeadline } : {}),
      }
    : {};
  return {
    success: true,
    imageUrl: result.imageUrl,
    provider: result.provider ?? 'fal-ai',
    ...(result.modelId ? { modelId: result.modelId } : {}),
    ...extended,
  };
}

export async function generateViralCoverThumbnailAction(
  rawInput: GenerateViralCoverThumbnailInput,
): Promise<GenerateViralCoverThumbnailResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, code: 'UNAUTHORIZED', error: 'Unauthorized: authentication required' };
  }

  const parsed = GenerateViralCoverThumbnailSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      code: 'INVALID_INPUT',
      error: parsed.error.issues[0]?.message ?? 'Invalid thumbnail generation input',
    };
  }

  const { productName, productDomain, productUrl, ctrHeadline, vanityCoupon, format, locale } = parsed.data;
  const domainResolution = resolveProductDomainFromInput(productDomain, productUrl);
  if (!domainResolution.ok) {
    return {
      success: false,
      code: 'INVALID_INPUT',
      error:
        locale === 'vi'
          ? 'Link sản phẩm phải là URL https:// công khai hợp lệ.'
          : 'Product URL must be a valid public https:// URL.',
    };
  }

  const keyResult = await resolveFalApiKeyForAction(user.id, locale, format);
  if (!keyResult.ok) return keyResult.response;

  try {
    const { ThumbnailClient } = await import('@/land/video/templates/thumbnail-client');
    const client = new ThumbnailClient({
      falApiKey: keyResult.apiKey,
      provider: 'fal-ai',
      falModel: 'fal-ai/flux/dev',
      userId: user.id,
    });
    const prompt = buildDeAiViralCoverPrompt(productName, domainResolution.domain, vanityCoupon, format);
    const result = await client.generateThumbnail(
      format === 'youtube_16x9'
        ? { prompt, size: '1792x1024', quality: 'hd', style: 'natural' }
        : { prompt, size: '1024x1792', quality: 'hd' },
    );

    if (!isSafePublicHttpsUrl(result.imageUrl)) {
      logger.warn('Blocked unsafe thumbnail imageUrl from provider', { userId: user.id, provider: result.provider });
      return {
        success: false,
        code: 'UNSAFE_IMAGE_URL',
        error:
          locale === 'vi'
            ? 'URL ảnh bìa trả về không hợp lệ hoặc không an toàn.'
            : 'Returned cover thumbnail URL failed public HTTPS safety verification.',
      };
    }

    return buildSuccessThumbnailResponse({
      result,
      includeExtendedMetadata:
        rawInput.format !== undefined || Boolean(productUrl?.trim()) || Boolean(ctrHeadline?.trim()),
      format,
      resolvedDomain: domainResolution.domain,
      ctrHeadline,
    });
  } catch (err: unknown) {
    logger.error('generateViralCoverThumbnailAction failed', { userId: user.id, error: toError(err).message });
    return mapGenerationError(err, locale, format);
  }
}
