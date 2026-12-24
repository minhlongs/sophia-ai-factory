/**
 * @vitest-environment node
 */
import { describe, it, expect } from 'vitest';
import {
  COUNTRY_TO_VIDEO_LOCALE,
  GLOBAL_VIDEO_LANGUAGE_LIST,
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  GLOBAL_VIDEO_LOCALES,
  getGlobalVideoLanguageSpec,
  isGlobalVideoLocale,
  normalizeGlobalVideoLocale,
  resolveVideoLanguageForCountry,
  type GlobalVideoLocale,
} from '../global-video-languages';

describe('global-video-languages — 12-language native video registry', () => {
  it('defines all 12 canonical locales with complete metadata and <= 44-char CTA copy', () => {
    expect(GLOBAL_VIDEO_LOCALES).toEqual([
      'en',
      'vi',
      'es',
      'pt',
      'de',
      'fr',
      'ja',
      'ko',
      'id',
      'th',
      'hi',
      'zh',
    ]);
    expect(GLOBAL_VIDEO_LANGUAGE_LIST).toHaveLength(12);

    for (const code of GLOBAL_VIDEO_LOCALES) {
      const spec = GLOBAL_VIDEO_LANGUAGE_SPECS[code];
      expect(spec.code).toBe(code);
      expect(spec.whisperLanguageCode).toBe(code);
      expect(spec.nativeName.length).toBeGreaterThan(0);
      expect(spec.labelVi.length).toBeGreaterThan(0);
      expect(spec.labelEn.length).toBeGreaterThan(0);
      expect(spec.flagEmoji.length).toBeGreaterThan(0);
      expect(spec.primaryCountries.length).toBeGreaterThan(0);
      expect(spec.minimaxLanguageBoost.length).toBeGreaterThan(0);
      expect(spec.directorPromptRule.length).toBeGreaterThan(20);
      expect(spec.kolRegionalDescriptor.male.length).toBeGreaterThan(10);
      expect(spec.kolRegionalDescriptor.female.length).toBeGreaterThan(10);
      expect(spec.spokenLinkPhrase.length).toBeGreaterThan(5);
      expect(spec.toastHeadline.length).toBeGreaterThan(0);
      expect(spec.toastHeadline.length).toBeLessThanOrEqual(44);
      expect(spec.toastSubline.length).toBeGreaterThan(0);
      expect(spec.toastSubline.length).toBeLessThanOrEqual(44);
    }
  });

  it('assigns accurate wordsPerSubtitle per script family (CJK/TH=1, VI=4, Latin/KO/ID/HI=3)', () => {
    expect(getGlobalVideoLanguageSpec('vi').wordsPerSubtitle).toBe(4);
    for (const code of ['ja', 'zh', 'th'] as const) {
      expect(getGlobalVideoLanguageSpec(code).wordsPerSubtitle).toBe(1);
    }
    for (const code of ['en', 'es', 'pt', 'de', 'fr', 'ko', 'id', 'hi'] as const) {
      expect(getGlobalVideoLanguageSpec(code).wordsPerSubtitle).toBe(3);
    }
  });

  it('preserves exact byte-for-byte EN and VI commercial CTA strings for backward compatibility', () => {
    const en = getGlobalVideoLanguageSpec('en');
    expect(en.spokenLinkPhrase).toBe('via the link in the pinned comment');
    expect(en.toastHeadline).toBe('Free Partner Trial');
    expect(en.toastSubline).toBe('Link pinned in first comment & bio');
    expect(en.minimaxLanguageBoost).toBe('English');

    const vi = getGlobalVideoLanguageSpec('vi');
    expect(vi.spokenLinkPhrase).toBe('qua link ghim ở bình luận đầu');
    expect(vi.toastHeadline).toBe('Dùng thử miễn phí qua đối tác');
    expect(vi.toastSubline).toBe('Link ghim ở bình luận đầu & bio');
    expect(vi.minimaxLanguageBoost).toBe('Vietnamese');
  });

  it('validates and normalizes BCP-47 locale tags cleanly', () => {
    expect(isGlobalVideoLocale('de')).toBe(true);
    expect(isGlobalVideoLocale('ja')).toBe(true);
    expect(isGlobalVideoLocale('xx')).toBe(false);
    expect(isGlobalVideoLocale(null)).toBe(false);

    expect(normalizeGlobalVideoLocale('en-US')).toBe('en');
    expect(normalizeGlobalVideoLocale('pt-BR')).toBe('pt');
    expect(normalizeGlobalVideoLocale('zh-TW')).toBe('zh');
    expect(normalizeGlobalVideoLocale('ja-JP')).toBe('ja');
    expect(normalizeGlobalVideoLocale('  VI_vn  ')).toBe('vi');
    expect(normalizeGlobalVideoLocale('de-AT')).toBe('de');
    expect(normalizeGlobalVideoLocale('unknown-XX', 'vi')).toBe('vi');
    expect(normalizeGlobalVideoLocale('', 'en')).toBe('en');
    expect(normalizeGlobalVideoLocale(undefined)).toBe('en');
  });

  it('deterministically maps 60+ ISO-3166-1 alpha-2 country codes to native video locales', () => {
    const mappedCountries = Object.keys(COUNTRY_TO_VIDEO_LOCALE);
    expect(mappedCountries.length).toBeGreaterThanOrEqual(60);

    const expectedSamples: ReadonlyArray<[string, GlobalVideoLocale]> = [
      ['US', 'en'],
      ['GB', 'en'],
      ['CA', 'en'],
      ['AU', 'en'],
      ['SG', 'en'],
      ['VN', 'vi'],
      ['ES', 'es'],
      ['MX', 'es'],
      ['CO', 'es'],
      ['AR', 'es'],
      ['BR', 'pt'],
      ['PT', 'pt'],
      ['DE', 'de'],
      ['AT', 'de'],
      ['CH', 'de'],
      ['FR', 'fr'],
      ['BE', 'fr'],
      ['JP', 'ja'],
      ['KR', 'ko'],
      ['ID', 'id'],
      ['TH', 'th'],
      ['IN', 'hi'],
      ['TW', 'zh'],
      ['HK', 'zh'],
      ['CN', 'zh'],
    ];

    for (const [country, expectedLocale] of expectedSamples) {
      expect(resolveVideoLanguageForCountry(country)).toBe(expectedLocale);
      expect(resolveVideoLanguageForCountry(`  ${country.toLowerCase()} `)).toBe(expectedLocale);
    }

    // Unknown or malformed codes fall back safely to 'en'
    expect(resolveVideoLanguageForCountry('XX')).toBe('en');
    expect(resolveVideoLanguageForCountry('ZZ')).toBe('en');
    expect(resolveVideoLanguageForCountry('USA')).toBe('en');
    expect(resolveVideoLanguageForCountry('')).toBe('en');
    expect(resolveVideoLanguageForCountry(null)).toBe('en');
    expect(resolveVideoLanguageForCountry(undefined)).toBe('en');
  });
});
