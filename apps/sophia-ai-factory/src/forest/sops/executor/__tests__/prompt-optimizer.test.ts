import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGetD1, mockLoggerInfo, mockLoggerWarn } = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
  mockLoggerInfo: vi.fn(),
  mockLoggerWarn: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: mockLoggerInfo,
    warn: mockLoggerWarn,
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { applyPromptOptimizations } from '../prompt-optimizer';
import type { SopStepDef } from '../types';

function makeD1Mock(allImpl: () => Promise<{ results?: Array<{ step_index: number; suggested_prompt: string }> }>) {
  const all = vi.fn(allImpl);
  const bind = vi.fn(() => ({ all }));
  const prepare = vi.fn(() => ({ bind }));
  return { prepare, bind, all };
}

const sampleSteps: SopStepDef[] = [
  { order: 1, name_en: 'Script', tool: 'ai-script', config: { prompt: 'old prompt 0', tone: 'bold' } },
  { order: 2, name_en: 'Voice', tool: 'ai-tts', config: { voice: 'nova' } },
];

describe('applyPromptOptimizations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns original steps unchanged when no optimizations exist', async () => {
    mockGetD1.mockResolvedValueOnce(makeD1Mock(async () => ({ results: [] })));

    const result = await applyPromptOptimizations('sop-1', sampleSteps);
    expect(result).toBe(sampleSteps);
    expect(mockLoggerInfo).not.toHaveBeenCalled();
  });

  it('merges latest optimization per step, preserves other config fields, and skips out-of-range indices', async () => {
    const longPrompt = 'Optimized prompt that is definitely longer than fifty characters for logging';
    mockGetD1.mockResolvedValueOnce(
      makeD1Mock(async () => ({
        results: [
          { step_index: 0, suggested_prompt: longPrompt },
          { step_index: 0, suggested_prompt: 'older prompt should be ignored' },
          { step_index: 99, suggested_prompt: 'out of range step' },
        ],
      })),
    );

    const result = await applyPromptOptimizations('sop-2', sampleSteps);

    expect(result).not.toBe(sampleSteps);
    expect(result[0]).toEqual({
      order: 1,
      name_en: 'Script',
      tool: 'ai-script',
      config: { prompt: longPrompt, tone: 'bold' },
    });
    expect(result[1]).toEqual(sampleSteps[1]);
    expect(sampleSteps[0].config?.prompt).toBe('old prompt 0');
    expect(mockLoggerInfo).toHaveBeenCalledTimes(1);
    expect(mockLoggerInfo).toHaveBeenCalledWith('[sopExecute] Applied optimized prompt for step', {
      sopTemplateId: 'sop-2',
      stepIndex: 0,
      prompt: longPrompt.substring(0, 50) + '...',
    });
  });

  it('logs warning and returns original steps when D1 binding is unavailable', async () => {
    mockGetD1.mockResolvedValueOnce(null);

    const result = await applyPromptOptimizations('sop-3', sampleSteps);
    expect(result).toBe(sampleSteps);
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '[sopExecute] Failed to check or apply optimized prompts (non-fatal)',
      { sopTemplateId: 'sop-3', error: 'D1 database binding not available' },
    );
  });

  it('logs warning and returns original steps when query throws Error or non-Error', async () => {
    mockGetD1.mockResolvedValueOnce(
      makeD1Mock(async () => {
        throw new Error('SQLITE_BUSY');
      }),
    );

    const res1 = await applyPromptOptimizations('sop-4', sampleSteps);
    expect(res1).toBe(sampleSteps);
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '[sopExecute] Failed to check or apply optimized prompts (non-fatal)',
      { sopTemplateId: 'sop-4', error: 'SQLITE_BUSY' },
    );

    mockGetD1.mockRejectedValueOnce('unexpected-string');
    const res2 = await applyPromptOptimizations('sop-5', sampleSteps);
    expect(res2).toBe(sampleSteps);
    expect(mockLoggerWarn).toHaveBeenLastCalledWith(
      '[sopExecute] Failed to check or apply optimized prompts (non-fatal)',
      { sopTemplateId: 'sop-5', error: 'unexpected-string' },
    );
  });
});
