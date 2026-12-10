import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFetchRelevantMemories, mockLoggerWarn } = vi.hoisted(() => ({
  mockFetchRelevantMemories: vi.fn(),
  mockLoggerWarn: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mockLoggerWarn,
    info: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock('../system-prompt-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../system-prompt-helpers')>();
  return {
    ...actual,
    fetchRelevantMemories: mockFetchRelevantMemories,
  };
});

import { buildSystemPrompt, buildSystemPromptSync } from '../system-prompt';
import { BASE_PROMPT_EN, BASE_PROMPT_VI } from '../system-prompt-helpers';

describe('system-prompt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('buildSystemPromptSync', () => {
    it('builds English prompt with page and installation context', () => {
      const prompt = buildSystemPromptSync({
        locale: 'en',
        currentPage: '/dashboard',
        installationId: 'inst-123',
      });

      expect(prompt).toContain(BASE_PROMPT_EN);
      expect(prompt).toContain('The user is currently on page: /dashboard.');
      expect(prompt).toContain('Active SOP installation ID: inst-123.');
      expect(prompt).toContain('Note: This conversation is session-only');
    });

    it('builds Vietnamese prompt when locale is vi', () => {
      const prompt = buildSystemPromptSync({
        locale: 'vi',
        currentPage: '/vi/campaigns',
      });

      expect(prompt).toContain(BASE_PROMPT_VI);
      expect(prompt).toContain('Người dùng hiện đang ở trang: /vi/campaigns.');
      expect(prompt).toContain('Lưu ý: Cuộc trò chuyện này chỉ lưu trong phiên làm việc');
    });
  });

  describe('buildSystemPrompt', () => {
    it('skips memory injection by default or when userId is missing', async () => {
      const promptNoOpts = await buildSystemPrompt({ locale: 'en' });
      expect(promptNoOpts).toContain(BASE_PROMPT_EN);
      expect(mockFetchRelevantMemories).not.toHaveBeenCalled();

      await buildSystemPrompt({ locale: 'en' }, { injectMemories: true });
      expect(mockFetchRelevantMemories).not.toHaveBeenCalled();
    });

    it('omits user context block when no memories are returned', async () => {
      mockFetchRelevantMemories.mockResolvedValueOnce([]);

      const prompt = await buildSystemPrompt(
        { locale: 'en' },
        { injectMemories: true, userId: 'user-1', maxMemories: 3 },
      );

      expect(mockFetchRelevantMemories).toHaveBeenCalledWith('user-1', 3);
      expect(prompt).not.toContain('Known user context');
    });

    it('injects English memories and truncates entries over 300 characters', async () => {
      const longText = 'A'.repeat(320);
      mockFetchRelevantMemories.mockResolvedValueOnce([
        { memoryType: 'preference', content: { text: 'Prefers dark mode' } },
        { memoryType: 'fact', content: { text: longText } },
      ]);

      const prompt = await buildSystemPrompt(
        { locale: 'en' },
        { injectMemories: true, userId: 'user-2' },
      );

      expect(mockFetchRelevantMemories).toHaveBeenCalledWith('user-2', 5);
      expect(prompt).toContain('--- Known user context ---');
      expect(prompt).toContain('[preference] Prefers dark mode');
      expect(prompt).toContain(`[fact] ${'A'.repeat(300)}...`);
      expect(prompt).toContain('--- End user context ---');
    });

    it('injects Vietnamese memory headers when locale is vi', async () => {
      mockFetchRelevantMemories.mockResolvedValueOnce([
        { memoryType: 'goal', content: { text: 'Tăng doanh thu affiliate' } },
      ]);

      const prompt = await buildSystemPrompt(
        { locale: 'vi' },
        { injectMemories: true, userId: 'user-vi' },
      );

      expect(prompt).toContain('--- Thông tin đã biết về người dùng ---');
      expect(prompt).toContain('[goal] Tăng doanh thu affiliate');
      expect(prompt).toContain('--- Kết thúc thông tin người dùng ---');
    });

    it('logs warning and proceeds without memories when memory lookup throws', async () => {
      mockFetchRelevantMemories.mockRejectedValueOnce(new Error('D1 unavailable'));

      const prompt = await buildSystemPrompt(
        { locale: 'en' },
        { injectMemories: true, userId: 'user-err' },
      );

      expect(mockLoggerWarn).toHaveBeenCalledWith(
        '[SystemPrompt] Memory injection failed, proceeding without',
        { userId: 'user-err', error: 'D1 unavailable' },
      );
      expect(prompt).toContain(BASE_PROMPT_EN);
      expect(prompt).not.toContain('Known user context');
    });
  });
});
