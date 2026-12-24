/**
 * Sentry 404 Guard Tests for LandingPagesRepo.getBySlug, resolveNicheContent,
 * buildNicheMetadata, and NicheLandingPage.
 *
 * Verifies all 3 branches:
 * 1. Scanner/dotfile/invalid slugs -> null / notFound(), 0 D1 calls, 0 Sentry, 0 logger.error.
 * 2. Valid slug with 0 D1 rows -> null / notFound(), 0 Sentry, 0 logger.error.
 * 3. Real D1 runtime failure -> Sentry.captureException called ONCE with structured tags
 *    ({ component: 'LandingPagesRepo', failure_kind: 'd1_runtime' }), 0 logger.error, fail-closed throw.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const {
  mockGetD1,
  mockCaptureException,
  mockLoggerError,
  mockLoggerWarn,
  mockGenerateLandingPageContent,
  mockNotFound,
} = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockCaptureException: vi.fn(),
  mockLoggerError: vi.fn(),
  mockLoggerWarn: vi.fn(),
  mockGenerateLandingPageContent: vi.fn(),
  mockNotFound: vi.fn(() => {
    const err = new Error('NEXT_NOT_FOUND');
    throw err;
  }),
}));

vi.mock('@/seed/db/client', () => ({ getD1: mockGetD1 }));
vi.mock('@sentry/nextjs', () => ({ captureException: mockCaptureException }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: mockLoggerWarn,
    error: mockLoggerError,
    debug: vi.fn(),
  },
}));
vi.mock('@/tree/landing/llm-fallback-generator', () => ({
  generateLandingPageContent: (...args: unknown[]) => mockGenerateLandingPageContent(...args),
}));
vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
}));

import {
  getBySlug,
  isValidLandingPageSlug,
  MAX_LANDING_PAGE_SLUG_LENGTH,
} from '../read-ops';
import { resolveNicheContent } from '@/components/landing/niche-page/content-resolver';
import { buildNicheMetadata } from '@/app/[locale]/ai-video/[niche]/niche-seo-helpers';
import NicheLandingPage from '@/app/[locale]/ai-video/[niche]/page';

function makeD1Mock(firstImpl: () => Promise<unknown>) {
  const first = vi.fn(firstImpl);
  const bind = vi.fn().mockReturnValue({ first });
  const prepare = vi.fn().mockReturnValue({ bind });
  return { prepare, bind, first };
}

const INVALID_SCANNER_SLUGS = [
  '.env',
  '.env.local',
  '.git',
  '.git/HEAD',
  '../etc/passwd',
  'WP-Login.php',
  'wp-login.php',
  '-leading-hyphen',
  'trailing-hyphen-',
  'double--hyphen',
  'UpperCase',
  '',
  'a'.repeat(MAX_LANDING_PAGE_SLUG_LENGTH + 1),
];

describe('LandingPagesRepo & NicheLandingPage Sentry 404 Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateLandingPageContent.mockRejectedValue(
      new Error('No OpenRouter API key available for landing page generation'),
    );
  });

  describe('Branch 1: invalid/dotfile/scanner slugs (0 D1, 0 Sentry, 0 logger.error)', () => {
    it.each(INVALID_SCANNER_SLUGS)('rejects "%s" before touching D1 or Sentry', async (slug) => {
      expect(isValidLandingPageSlug(slug)).toBe(false);

      const repoResult = await getBySlug(slug);
      expect(repoResult).toBeNull();
      expect(mockGetD1).not.toHaveBeenCalled();
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();

      const resolved = await resolveNicheContent(slug, true);
      expect(resolved).toBeNull();
      expect(mockGetD1).not.toHaveBeenCalled();
      expect(mockGenerateLandingPageContent).not.toHaveBeenCalled();
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();

      const metadata = await buildNicheMetadata('vi', slug);
      expect(metadata.robots).toEqual({ index: false, follow: false });
      expect(mockGetD1).not.toHaveBeenCalled();

      await expect(
        NicheLandingPage({ params: Promise.resolve({ locale: 'vi', niche: slug }) }),
      ).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
      expect(mockGetD1).not.toHaveBeenCalled();
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();
    });
  });

  describe('Branch 2: valid slug with 0 D1 rows (clean 404, 0 Sentry, 0 logger.error)', () => {
    it('returns null from getBySlug & resolveNicheContent and triggers notFound() silently', async () => {
      const db = makeD1Mock(async () => null);
      mockGetD1.mockReturnValue(db);

      const slug = 'unknown-valid-saas-slug';
      expect(isValidLandingPageSlug(slug)).toBe(true);

      const row = await getBySlug(slug);
      expect(row).toBeNull();
      expect(mockGetD1).toHaveBeenCalledTimes(1);
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();

      const content = await resolveNicheContent(slug, false);
      expect(content).toBeNull();
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();

      await expect(
        NicheLandingPage({ params: Promise.resolve({ locale: 'en', niche: slug }) }),
      ).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalledTimes(1);
      expect(mockCaptureException).not.toHaveBeenCalled();
      expect(mockLoggerError).not.toHaveBeenCalled();
    });
  });

  describe('Branch 3: real D1 runtime failure (1 Sentry capture with tags, 0 logger.error, fail-closed)', () => {
    it('captures SQLITE_CORRUPT exactly once with structured tags and rethrows fail-closed', async () => {
      const d1Err = new Error('D1_ERROR: SQLITE_CORRUPT');
      const db = makeD1Mock(async () => {
        throw d1Err;
      });
      mockGetD1.mockReturnValue(db);

      await expect(
        NicheLandingPage({ params: Promise.resolve({ locale: 'vi', niche: 'real-estate' }) }),
      ).rejects.toThrow('D1_ERROR: SQLITE_CORRUPT');

      expect(mockCaptureException).toHaveBeenCalledTimes(1);
      expect(mockCaptureException).toHaveBeenCalledWith(d1Err, {
        tags: { component: 'LandingPagesRepo', failure_kind: 'd1_runtime' },
        extra: { slug: 'real-estate' },
      });
      expect(mockLoggerError).not.toHaveBeenCalled();
      expect(mockLoggerWarn).toHaveBeenCalledTimes(1);
      expect(mockNotFound).not.toHaveBeenCalled();
    });

    it('captures missing D1 binding exactly once with structured tags and rethrows fail-closed', async () => {
      mockGetD1.mockReturnValue(null);

      await expect(getBySlug('real-estate')).rejects.toThrow('D1 binding not available');

      expect(mockCaptureException).toHaveBeenCalledTimes(1);
      expect(mockCaptureException).toHaveBeenCalledWith(expect.any(Error), {
        tags: { component: 'LandingPagesRepo', failure_kind: 'd1_runtime' },
        extra: { slug: 'real-estate' },
      });
      expect(mockLoggerError).not.toHaveBeenCalled();
    });
  });
});
