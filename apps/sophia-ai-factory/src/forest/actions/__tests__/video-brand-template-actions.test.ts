/**
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetPlatformConfig = vi.fn();
const mockSetPlatformConfig = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/org-resolver', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/seed/db/platform-config-repo', () => ({
  getPlatformConfig: (...args: unknown[]) => mockGetPlatformConfig(...args),
  setPlatformConfig: (...args: unknown[]) => mockSetPlatformConfig(...args),
}));

import {
  getWorkspaceVideoBrandTemplateAction,
  saveWorkspaceVideoBrandTemplateAction,
} from '../video-brand-template-actions';
import {
  DEFAULT_VIDEO_BRAND_TEMPLATE,
  VIDEO_BRAND_TEMPLATE_PRESETS,
} from '@/tree/video/ai-producer';

describe('video-brand-template-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'usr_15b', email: 'founder@example.com' });
    mockResolveOrgId.mockResolvedValue('org_15b');
    mockGetPlatformConfig.mockResolvedValue(null);
    mockSetPlatformConfig.mockResolvedValue(true);
  });

  it('rejects unauthenticated requests for both get and save actions', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const getRes = await getWorkspaceVideoBrandTemplateAction();
    expect(getRes).toEqual({ success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' });

    mockGetCurrentUser.mockResolvedValueOnce(null);
    const saveRes = await saveWorkspaceVideoBrandTemplateAction(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(saveRes).toEqual({ success: false, error: 'UNAUTHORIZED', code: 'UNAUTHORIZED' });
  });

  it('returns default template when no persisted config exists and falls back to user.id when org is null', async () => {
    mockResolveOrgId.mockResolvedValueOnce(null);
    const res = await getWorkspaceVideoBrandTemplateAction();

    expect(res.success).toBe(true);
    expect(res.template).toEqual(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(mockGetPlatformConfig).toHaveBeenCalledWith('video_brand_template:usr_15b');
  });

  it('reads and normalizes persisted JSON brand template for resolved org', async () => {
    const persisted = VIDEO_BRAND_TEMPLATE_PRESETS.suntzu_imperial_gold;
    mockGetPlatformConfig.mockResolvedValueOnce(JSON.stringify(persisted));

    const res = await getWorkspaceVideoBrandTemplateAction();
    expect(res.success).toBe(true);
    expect(res.template).toEqual(persisted);
    expect(mockGetPlatformConfig).toHaveBeenCalledWith('video_brand_template:org_15b');
  });

  it('falls back safely to default template when stored JSON is corrupt', async () => {
    mockGetPlatformConfig.mockResolvedValueOnce('{broken-json');

    const res = await getWorkspaceVideoBrandTemplateAction();
    expect(res.success).toBe(true);
    expect(res.template).toEqual(DEFAULT_VIDEO_BRAND_TEMPLATE);
  });

  it('validates input with Zod and persists valid template via setPlatformConfig', async () => {
    const invalidRes = await saveWorkspaceVideoBrandTemplateAction({
      templateId: '',
      brandName: '',
    });
    expect(invalidRes.success).toBe(false);
    expect(invalidRes.code).toBe('VALIDATION_ERROR');
    expect(mockSetPlatformConfig).not.toHaveBeenCalled();

    const validTemplate = VIDEO_BRAND_TEMPLATE_PRESETS.clean_saas_slate;
    const saveRes = await saveWorkspaceVideoBrandTemplateAction(validTemplate);
    expect(saveRes.success).toBe(true);
    expect(saveRes.template).toEqual(validTemplate);
    expect(mockSetPlatformConfig).toHaveBeenCalledWith(
      'video_brand_template:org_15b',
      JSON.stringify(validTemplate),
      'usr_15b',
    );
  });

  it('returns STORAGE_ERROR when setPlatformConfig returns false or throws', async () => {
    mockSetPlatformConfig.mockResolvedValueOnce(false);
    const unavailable = await saveWorkspaceVideoBrandTemplateAction(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(unavailable.success).toBe(false);
    expect(unavailable.code).toBe('STORAGE_ERROR');

    mockSetPlatformConfig.mockClear();
    mockResolveOrgId.mockRejectedValueOnce(new Error('org lookup timeout'));
    const orgFailed = await saveWorkspaceVideoBrandTemplateAction(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(orgFailed.success).toBe(false);
    expect(orgFailed.code).toBe('STORAGE_ERROR');
    expect(mockSetPlatformConfig).not.toHaveBeenCalled();

    mockSetPlatformConfig.mockRejectedValueOnce(new Error('D1 write failed'));
    const failed = await saveWorkspaceVideoBrandTemplateAction(DEFAULT_VIDEO_BRAND_TEMPLATE);
    expect(failed.success).toBe(false);
    expect(failed.code).toBe('STORAGE_ERROR');
  });
});
