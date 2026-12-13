import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tierGuard } from './tier-guard';
import * as getUserTierLib from '@/seed/db/resolve-user-tier';
import { templateService } from './services/template-service';
import { getD1 } from '@/seed/db/client';

vi.mock('@/seed/db/resolve-user-tier');
vi.mock('./services/template-service');
vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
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
  });

  describe('checkLimit - trainingSessions', () => {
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
});
