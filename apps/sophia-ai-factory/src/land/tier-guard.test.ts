import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tierGuard, enforceLimit, enforceLimitFromResult } from './tier-guard';
import * as getUserTierLib from '@/seed/db/resolve-user-tier';
import { templateService } from './services/template-service';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';

vi.mock('@/seed/db/resolve-user-tier');
vi.mock('./services/template-service');
vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

describe('tierGuard', () => {
  const userId = 'user-123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkMultiChannelAccess', () => {
    it('should deny BASIC users', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      const result = await tierGuard.checkMultiChannelAccess(userId);
      expect(result).toBe(false);
    });

    it('should allow PREMIUM users', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');
      const result = await tierGuard.checkMultiChannelAccess(userId);
      expect(result).toBe(true);
    });

    it('should allow ENTERPRISE users', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('ENTERPRISE');
      const result = await tierGuard.checkMultiChannelAccess(userId);
      expect(result).toBe(true);
    });
  });

  describe('checkLimit - videoTemplates', () => {
    it('should allow BASIC users within limit (limit 5)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(templateService.getTemplates).mockResolvedValue([]); // Usage 0

      const result = await tierGuard.checkLimit(userId, 'videoTemplates');
      expect(result.allowed).toBe(true);
    });

    it('should deny BASIC users exceeding limit', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      // Simulate 6 templates (limit 5)
      vi.mocked(templateService.getTemplates).mockResolvedValue(Array(6).fill({ is_predefined: false }));

      const result = await tierGuard.checkLimit(userId, 'videoTemplates');
      expect(result.allowed).toBe(false);
      expect(result.requiredTier).toBe('PREMIUM');
    });

    it('should allow PREMIUM users (limit 999)', async () => {
        vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');
        vi.mocked(templateService.getTemplates).mockResolvedValue(Array(10).fill({ is_predefined: false }));

        const result = await tierGuard.checkLimit(userId, 'videoTemplates');
        expect(result.allowed).toBe(true);
    });

    it('should allow ENTERPRISE users (limit 999)', async () => {
        vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('ENTERPRISE');
        vi.mocked(templateService.getTemplates).mockResolvedValue(Array(5).fill({ is_predefined: false }));

        const result = await tierGuard.checkLimit(userId, 'videoTemplates');
        expect(result.allowed).toBe(true);
    });
  });

  describe('checkLimit - youtubeChannels', () => {
    function mockChannelCounts(pubCount: number, configCount: number): void {
      vi.mocked(getD1).mockResolvedValue({
        prepare: vi.fn((sql: string) => ({
          bind: vi.fn(() => ({
            first: vi.fn(async () => ({
              cnt: sql.includes('publishing_channels') ? pubCount : configCount,
            })),
          })),
        })),
      } as never);
    }

    it('should allow BASIC user with 0 active YouTube channels (limit 1)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      mockChannelCounts(0, 0);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(true);
      expect(result.currentusage).toBe(0);
    });

    it('should deny BASIC user at YouTube channel limit (1 of 1)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      mockChannelCounts(1, 0);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(1);
      expect(result.requiredTier).toBe('PREMIUM');
    });

    it('should deny PREMIUM user at YouTube channel limit via youtube_channel_configs (3 of 3)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');
      mockChannelCounts(1, 3);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(3);
      expect(result.requiredTier).toBe('ENTERPRISE');
    });

    it('should treat null rows from both channel tables as 0 usage', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(getD1).mockResolvedValue({
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            first: vi.fn(async () => null),
          })),
        })),
      } as never);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(true);
      expect(result.currentusage).toBe(0);
    });

    it('should fail closed when D1 is unavailable (null)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(getD1).mockResolvedValue(null as never);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(Number.POSITIVE_INFINITY);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('D1 unavailable'),
        expect.objectContaining({ userId }),
      );
    });

    it('should fail closed when getD1 rejects', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');
      vi.mocked(getD1).mockRejectedValue(new Error('D1 binding error'));

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(Number.POSITIVE_INFINITY);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('failed to count YouTube channels'),
        expect.objectContaining({ userId, error: 'D1 binding error' }),
      );
    });

    it('should fail closed when publishing_channels query rejects', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(getD1).mockResolvedValue({
        prepare: vi.fn((sql: string) => ({
          bind: vi.fn(() => ({
            first: vi.fn(async () => {
              if (sql.includes('publishing_channels')) {
                throw new Error('publishing_channels query failed');
              }
              return { cnt: 0 };
            }),
          })),
        })),
      } as never);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(Number.POSITIVE_INFINITY);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('failed to count YouTube channels'),
        expect.objectContaining({ userId, error: 'publishing_channels query failed' }),
      );
    });

    it('should fail closed when youtube_channel_configs query rejects with non-Error', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(getD1).mockResolvedValue({
        prepare: vi.fn((sql: string) => ({
          bind: vi.fn(() => ({
            first: vi.fn(async () => {
              if (sql.includes('youtube_channel_configs')) {
                throw 'string-db-failure';
              }
              return { cnt: 0 };
            }),
          })),
        })),
      } as never);

      const result = await tierGuard.checkLimit(userId, 'youtubeChannels');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(Number.POSITIVE_INFINITY);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('failed to count YouTube channels'),
        expect.objectContaining({ userId, error: 'string-db-failure' }),
      );
    });
  });

  describe('checkLimit - trainingSessions', () => {
    it('should fail closed when overrideUsage is omitted', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');

      const result = await tierGuard.checkLimit(userId, 'trainingSessions');
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(Number.POSITIVE_INFINITY);
      expect(result.requiredTier).toBe('ENTERPRISE');
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('trainingSessions checked without overrideUsage'),
        expect.objectContaining({ userId }),
      );
    });

    it('should deny BASIC user when trainingSessions usage reaches limit (2 of 2)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');

      const result = await tierGuard.checkLimit(userId, 'trainingSessions', 2);
      expect(result.allowed).toBe(false);
      expect(result.currentusage).toBe(2);
      expect(result.requiredTier).toBe('ENTERPRISE');
    });

    it('should allow BASIC user below trainingSessions limit (1 of 2)', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');

      const result = await tierGuard.checkLimit(userId, 'trainingSessions', 1);
      expect(result.allowed).toBe(true);
      expect(result.currentusage).toBe(1);
    });
  });

  describe('checkLimit - boolean feature limits without overrideUsage', () => {
    it('should delegate non-counted limit types with usage 0', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');

      const result = await tierGuard.checkLimit(userId, 'automationScripts');
      expect(result.allowed).toBe(true);
    });
  });

  describe('checkCustomTemplateAccess', () => {
    it('should deny BASIC and PREMIUM users', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      expect(await tierGuard.checkCustomTemplateAccess(userId)).toBe(false);

      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('PREMIUM');
      expect(await tierGuard.checkCustomTemplateAccess(userId)).toBe(false);
    });

    it('should allow ENTERPRISE and MASTER users', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('ENTERPRISE');
      expect(await tierGuard.checkCustomTemplateAccess(userId)).toBe(true);

      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('MASTER');
      expect(await tierGuard.checkCustomTemplateAccess(userId)).toBe(true);
    });
  });

  describe('enforceLimit', () => {
    it('should resolve when limit check is allowed', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');
      vi.mocked(templateService.getTemplates).mockResolvedValue([]);

      await expect(enforceLimit(userId, 'videoTemplates')).resolves.toBeUndefined();
    });

    it('should throw when limit check is denied', async () => {
      vi.mocked(getUserTierLib.resolveUserTier).mockResolvedValue('BASIC');

      await expect(enforceLimit(userId, 'trainingSessions')).rejects.toThrow(
        'Access denied: requires trainingSessions tier, current: unknown',
      );
    });
  });

  describe('enforceLimitFromResult', () => {
    it('should not throw when result is allowed', () => {
      expect(() =>
        enforceLimitFromResult({
          allowed: true,
          limit: 5,
          currentusage: 1,
          requiredTier: 'PREMIUM',
        }),
      ).not.toThrow();
    });

    it('should throw with currentTier when result is denied and currentTier is set', () => {
      expect(() =>
        enforceLimitFromResult({
          allowed: false,
          limit: 1,
          currentusage: 1,
          requiredTier: 'PREMIUM',
          currentTier: 'BASIC',
        }),
      ).toThrow('Access denied: requires PREMIUM tier, current: BASIC');
    });

    it('should throw with unknown when result is denied and currentTier is omitted', () => {
      expect(() =>
        enforceLimitFromResult({
          allowed: false,
          limit: 1,
          currentusage: 1,
          requiredTier: 'ENTERPRISE',
        }),
      ).toThrow('Access denied: requires ENTERPRISE tier, current: unknown');
    });
  });
});
