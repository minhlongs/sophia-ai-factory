import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildMissionScript, buildMissionDescription } from '../prompt-builder';
import { AutoVideoMissionError, type AutoVideoMissionInput } from '../types';

const mockGenerateSeoScript = vi.fn();
const mockTranslateScript = vi.fn();
const mockBuildVideoDescription = vi.fn();

vi.mock('@/land/scripts/generate-seo-script', () => {
  class MockSeoScriptConfigurationError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return {
    generateSeoScript: (...args: unknown[]) => mockGenerateSeoScript(...args),
    SeoScriptConfigurationError: MockSeoScriptConfigurationError,
  };
});

vi.mock('@/land/i18n/translate-script', () => {
  class MockTranslateConfigurationError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return {
    translateScript: (...args: unknown[]) => mockTranslateScript(...args),
    TranslateConfigurationError: MockTranslateConfigurationError,
  };
});

vi.mock('@/land/affiliates/video-description-injector', () => ({
  buildVideoDescription: (...args: unknown[]) => mockBuildVideoDescription(...args),
}));

import { SeoScriptConfigurationError } from '@/land/scripts/generate-seo-script';
import { TranslateConfigurationError } from '@/land/i18n/translate-script';

function makeInput(overrides: Partial<AutoVideoMissionInput> = {}): AutoVideoMissionInput {
  return {
    userId: 'user-1',
    topic: 'Affiliate Video AI',
    keywords: ['ai', 'video'],
    nicheHint: 'tech',
    maxAffiliateLinks: 3,
    ...overrides,
  };
}

describe('prompt-builder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('buildMissionScript', () => {
    it('generates primary script without translation when secondaryLanguage is omitted or matches primary', async () => {
      mockGenerateSeoScript.mockResolvedValue({
        script: 'Primary script body',
        seoScore: 92,
        suggestedTitles: ['Title 1'],
        wordCount: 150,
      });

      const res = await buildMissionScript(makeInput({ secondaryLanguage: 'en' }), 'm-1', 'en');
      expect(res.primary.body).toBe('Primary script body');
      expect(res.secondary).toBeUndefined();
      expect(mockTranslateScript).not.toHaveBeenCalled();
    });

    it('translates script when secondaryLanguage differs from primaryLanguage', async () => {
      mockGenerateSeoScript.mockResolvedValue({
        script: 'Hello world',
        seoScore: 88,
        suggestedTitles: ['T'],
        wordCount: 2,
      });
      mockTranslateScript.mockResolvedValue({ translated: 'Xin chao' });

      const res = await buildMissionScript(makeInput({ secondaryLanguage: 'vi' }), 'm-2', 'en');
      expect(res.secondary).toEqual({ language: 'vi', body: 'Xin chao' });
    });

    it('maps BYOK_REQUIRED and generic errors from generateSeoScript', async () => {
      const byokErr = new (SeoScriptConfigurationError as unknown as new (c: string, m: string) => Error)(
        'BYOK_REQUIRED',
        'missing key',
      );
      mockGenerateSeoScript.mockRejectedValueOnce(byokErr);

      await expect(buildMissionScript(makeInput(), 'm-3', 'en')).rejects.toMatchObject({
        name: 'AutoVideoMissionError',
        code: 'BYOK_REQUIRED',
        missionId: 'm-3',
      });

      mockGenerateSeoScript.mockRejectedValueOnce('raw failure');
      await expect(buildMissionScript(makeInput(), 'm-4', 'en')).rejects.toMatchObject({
        code: 'SCRIPT_FAILED',
        message: 'SEO script generation failed',
      });
    });

    it('maps BYOK_REQUIRED and TRANSLATE_FAILED from translateScript', async () => {
      mockGenerateSeoScript.mockResolvedValue({
        script: 'Hello',
        seoScore: 80,
        suggestedTitles: [],
        wordCount: 1,
      });

      const byokErr = new (TranslateConfigurationError as unknown as new (c: string, m: string) => Error)(
        'BYOK_REQUIRED',
        'need key',
      );
      mockTranslateScript.mockRejectedValueOnce(byokErr);

      await expect(buildMissionScript(makeInput({ secondaryLanguage: 'vi' }), 'm-5', 'en')).rejects.toMatchObject({
        code: 'BYOK_REQUIRED',
        missionId: 'm-5',
      });

      mockTranslateScript.mockRejectedValueOnce('translate raw fail');
      await expect(buildMissionScript(makeInput({ secondaryLanguage: 'vi' }), 'm-6', 'en')).rejects.toMatchObject({
        code: 'TRANSLATE_FAILED',
        message: 'translate step failed',
      });
    });
  });

  describe('buildMissionDescription', () => {
    it('builds affiliate-enriched description on success', async () => {
      mockBuildVideoDescription.mockResolvedValue({
        description: 'Enriched description',
        affiliateCount: 2,
      });

      const res = await buildMissionDescription(makeInput(), 'Base', 'm-7');
      expect(res).toEqual({ body: 'Enriched description', affiliateCount: 2 });
    });

    it('wraps description errors in AutoVideoMissionError', async () => {
      mockBuildVideoDescription.mockRejectedValueOnce(new Error('injector down'));
      await expect(buildMissionDescription(makeInput(), 'Base', 'm-8')).rejects.toBeInstanceOf(
        AutoVideoMissionError,
      );

      mockBuildVideoDescription.mockRejectedValueOnce('non-error');
      await expect(buildMissionDescription(makeInput(), 'Base', 'm-9')).rejects.toMatchObject({
        code: 'DESCRIPTION_FAILED',
        message: 'description build failed',
      });
    });
  });
});
