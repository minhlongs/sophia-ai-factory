import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ThumbnailClientError } from '@/land/video/templates/thumbnail-client';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockResolveOrgOwnerUserId = vi.fn();
const mockVerifyWorkspaceAccess = vi.fn();
const mockLookupUserApiKey = vi.fn();
const mockGenerateThumbnail = vi.fn();
const mockThumbnailClientCtor = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/auth/org-resolver', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
  resolveOrgOwnerUserId: (...args: unknown[]) => mockResolveOrgOwnerUserId(...args),
}));

vi.mock('@/seed/auth/workspace', () => ({
  verifyWorkspaceAccess: (...args: unknown[]) => mockVerifyWorkspaceAccess(...args),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: (...args: unknown[]) => mockLookupUserApiKey(...args),
}));

vi.mock('@/land/video/templates/thumbnail-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/land/video/templates/thumbnail-client')>();
  class MockThumbnailClient {
    constructor(config: unknown) {
      mockThumbnailClientCtor(config);
    }
    generateThumbnail(params: unknown) {
      return mockGenerateThumbnail(params);
    }
  }
  return {
    ...actual,
    ThumbnailClient: MockThumbnailClient,
  };
});

import { generateViralCoverThumbnailAction } from '../viral-thumbnail-actions';

describe('generateViralCoverThumbnailAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user_1', email: 'creator@example.com' });
    mockResolveOrgId.mockResolvedValue('org_1');
    mockResolveOrgOwnerUserId.mockResolvedValue(null);
    mockVerifyWorkspaceAccess.mockResolvedValue(true);
    mockLookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'fal-byok-key-123' });
    mockGenerateThumbnail.mockResolvedValue({
      imageUrl: 'https://v3.fal.media/files/cover/viral-9x16.png',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });
  });

  it('fails closed with UNAUTHORIZED when caller is unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });

    expect(res).toEqual({
      success: false,
      code: 'UNAUTHORIZED',
      error: 'Unauthorized: authentication required',
    });
    expect(mockLookupUserApiKey).not.toHaveBeenCalled();
  });

  it('validates input with Zod and rejects blank productName', async () => {
    const res = await generateViralCoverThumbnailAction({
      productName: '   ',
      locale: 'vi',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('INVALID_INPUT');
    }
    expect(mockLookupUserApiKey).not.toHaveBeenCalled();
  });

  it('returns BYOK_FAL_KEY_REQUIRED with bilingual message when fal-ai key is not configured', async () => {
    mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    const viRes = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'vi',
    });
    expect(viRes).toEqual({
      success: false,
      code: 'BYOK_FAL_KEY_REQUIRED',
      error: 'Vui lòng kết nối khóa BYOK fal.ai tại Cài đặt để tạo ảnh bìa 9:16.',
    });

    const enRes = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });
    expect(enRes).toEqual({
      success: false,
      code: 'BYOK_FAL_KEY_REQUIRED',
      error: 'Connect your fal.ai BYOK key in Settings to generate a 9:16 cover thumbnail.',
    });
  });

  it('falls back to org owner BYOK fal-ai key when member key is not configured', async () => {
    mockLookupUserApiKey
      .mockResolvedValueOnce({ status: 'NOT_CONFIGURED' })
      .mockResolvedValueOnce({ status: 'FOUND', key: 'owner-fal-key-999' });
    mockResolveOrgOwnerUserId.mockResolvedValueOnce('owner_user_9');

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      productDomain: 'linear.app',
      vanityCoupon: 'LINEAR30',
      locale: 'en',
    });

    expect(res).toEqual({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/viral-9x16.png',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });
    expect(mockLookupUserApiKey).toHaveBeenNthCalledWith(1, 'user_1', 'fal-ai', 'org_1');
    expect(mockLookupUserApiKey).toHaveBeenNthCalledWith(2, 'owner_user_9', 'fal-ai', 'org_1');
    expect(mockThumbnailClientCtor).toHaveBeenCalledWith({
      falApiKey: 'owner-fal-key-999',
      provider: 'fal-ai',
      falModel: 'fal-ai/flux/dev',
      userId: 'user_1',
    });
    expect(mockGenerateThumbnail).toHaveBeenCalledWith(
      expect.objectContaining({
        size: '1024x1792',
        quality: 'hd',
        prompt: expect.stringContaining('5400K'),
      }),
    );
  });

  it('fails closed with BYOK_STORE_UNAVAILABLE when BYOK store returns error status', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'STORE_UNAVAILABLE' });

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('BYOK_STORE_UNAVAILABLE');
    }
  });

  it('still resolves user fal-ai key when resolveOrgId throws', async () => {
    mockResolveOrgId.mockRejectedValueOnce(new Error('D1 timeout'));

    const res = await generateViralCoverThumbnailAction({
      productName: 'Notion',
      locale: 'vi',
    });

    expect(res.success).toBe(true);
    expect(mockLookupUserApiKey).toHaveBeenCalledWith('user_1', 'fal-ai');
  });

  it('rejects private/SSRF or non-HTTPS imageUrl returned by provider', async () => {
    mockGenerateThumbnail.mockResolvedValueOnce({
      imageUrl: 'http://169.254.169.254/latest/meta-data',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('UNSAFE_IMAGE_URL');
    }
  });

  it('maps HTTP 402 and 403 ThumbnailClientError to FAL_BALANCE_EXHAUSTED with bilingual top-up hint', async () => {
    mockGenerateThumbnail.mockRejectedValueOnce(
      new ThumbnailClientError(402, 'Payment required'),
    );

    const viRes = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'vi',
    });
    expect(viRes.success).toBe(false);
    if (!viRes.success) {
      expect(viRes.code).toBe('FAL_BALANCE_EXHAUSTED');
      expect(viRes.error).toContain('fal.ai');
    }

    mockGenerateThumbnail.mockRejectedValueOnce(
      new ThumbnailClientError(403, 'Forbidden'),
    );

    const enRes = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });
    expect(enRes.success).toBe(false);
    if (!enRes.success) {
      expect(enRes.code).toBe('FAL_BALANCE_EXHAUSTED');
      expect(enRes.error).toContain('top up credits');
    }
  });

  it('maps generic provider failures and unexpected errors to THUMBNAIL_GENERATION_FAILED', async () => {
    mockGenerateThumbnail.mockRejectedValueOnce(
      new ThumbnailClientError(502, 'Bad gateway'),
    );

    const httpErr = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });
    expect(httpErr.success).toBe(false);
    if (!httpErr.success) {
      expect(httpErr.code).toBe('THUMBNAIL_GENERATION_FAILED');
      expect(httpErr.error).toContain('502');
    }

    mockGenerateThumbnail.mockRejectedValueOnce(new Error('network reset'));
    const genericErr = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'vi',
    });
    expect(genericErr.success).toBe(false);
    if (!genericErr.success) {
      expect(genericErr.code).toBe('THUMBNAIL_GENERATION_FAILED');
    }

    mockGenerateThumbnail.mockRejectedValueOnce(
      new ThumbnailClientError(0, 'Circuit breaker open'),
    );
    const statusZeroErr = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });
    expect(statusZeroErr.success).toBe(false);
    if (!statusZeroErr.success) {
      expect(statusZeroErr.code).toBe('THUMBNAIL_GENERATION_FAILED');
      expect(statusZeroErr.error).not.toContain('HTTP 0');
    }
  });

  it('denies org-owner BYOK fallback when workspace membership was revoked on stale orgId cache', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    mockVerifyWorkspaceAccess.mockResolvedValueOnce(false);

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('BYOK_FAL_KEY_REQUIRED');
    }
    expect(mockVerifyWorkspaceAccess).toHaveBeenCalledWith('org_1', 'user_1');
    expect(mockResolveOrgOwnerUserId).not.toHaveBeenCalled();
  });

  it('fails closed with BYOK_STORE_UNAVAILABLE when verifyWorkspaceAccess throws', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    mockVerifyWorkspaceAccess.mockRejectedValueOnce(new Error('D1 unavailable'));

    const res = await generateViralCoverThumbnailAction({
      productName: 'Linear App',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('BYOK_STORE_UNAVAILABLE');
    }
    expect(mockResolveOrgOwnerUserId).not.toHaveBeenCalled();
  });

  it('generates YouTube 16:9 widescreen CTR thumbnail (1792x1024, natural) with Drop-a-Link hostname extraction and keeps ctrHeadline out of Flux prompt', async () => {
    mockGenerateThumbnail.mockResolvedValueOnce({
      imageUrl: 'https://v3.fal.media/files/cover/yt-16x9.png',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
    });

    const res = await generateViralCoverThumbnailAction({
      productName: 'Cursor IDE',
      productUrl: 'https://www.cursor.com/pricing?ref=affiliate',
      ctrHeadline: 'Save 3 Hours/Day With AI',
      format: 'youtube_16x9',
      locale: 'en',
    });

    expect(res).toEqual({
      success: true,
      imageUrl: 'https://v3.fal.media/files/cover/yt-16x9.png',
      provider: 'fal-ai',
      modelId: 'fal-ai/flux/dev',
      format: 'youtube_16x9',
      resolvedDomain: 'cursor.com',
      ctrHeadline: 'Save 3 Hours/Day With AI',
    });
    expect(mockGenerateThumbnail).toHaveBeenCalledWith({
      size: '1792x1024',
      quality: 'hd',
      style: 'natural',
      prompt: expect.stringContaining('Widescreen 16:9'),
    });
    const sentPrompt = (mockGenerateThumbnail.mock.calls[0]?.[0] as { prompt: string }).prompt;
    expect(sentPrompt).toContain('cursor.com');
    expect(sentPrompt).not.toContain('Save 3 Hours/Day With AI');
  });

  it('rejects unsafe or private productUrl (SSRF guard) before calling BYOK store', async () => {
    const res = await generateViralCoverThumbnailAction({
      productName: 'Cursor IDE',
      productUrl: 'http://127.0.0.1:8080/internal',
      format: 'youtube_16x9',
      locale: 'vi',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('INVALID_INPUT');
      expect(res.error).toContain('https://');
    }
    expect(mockLookupUserApiKey).not.toHaveBeenCalled();
  });

  it('returns YouTube 16:9 localized error messages when fal.ai key is missing or generation fails', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    const missingRes = await generateViralCoverThumbnailAction({
      productName: 'Cursor IDE',
      format: 'youtube_16x9',
      locale: 'vi',
    });
    expect(missingRes.success).toBe(false);
    if (!missingRes.success) {
      expect(missingRes.code).toBe('BYOK_FAL_KEY_REQUIRED');
      expect(missingRes.error).toContain('16:9');
    }

    mockGenerateThumbnail.mockRejectedValueOnce(new ThumbnailClientError(500, 'Upstream error'));
    const failRes = await generateViralCoverThumbnailAction({
      productName: 'Cursor IDE',
      format: 'youtube_16x9',
      locale: 'en',
    });
    expect(failRes.success).toBe(false);
    if (!failRes.success) {
      expect(failRes.code).toBe('THUMBNAIL_GENERATION_FAILED');
      expect(failRes.error).toContain('16:9 YouTube thumbnail');
    }
  });
});
