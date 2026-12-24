import { describe, it, expect, vi, beforeEach } from 'vitest';
import { executeStepTool, SopToolNotImplementedError } from '../tool-invoker';
import type { SopStepDef } from '../types';

const mockGetUserCredential = vi.hoisted(() => vi.fn());
const mockResilientChatCompletion = vi.hoisted(() => vi.fn());

vi.mock('@/tree/credentials/user-credentials-repo', () => ({
  getUserCredential: mockGetUserCredential,
}));

vi.mock('@/seed/inference/openrouter-client', () => ({
  resilientChatCompletion: mockResilientChatCompletion,
}));

function makeStep(tool: SopStepDef['tool']): SopStepDef {
  return {
    order: 1,
    name_en: `Step ${tool}`,
    tool,
    config: {},
  };
}

describe('executeStepTool (F24 fail-closed)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['ai-tts', 'ai-video', 'upload', 'analytics'] as const)(
    'throws SopToolNotImplementedError (501 NOT_IMPLEMENTED) for %s instead of placeholder stubs',
    async (tool) => {
      await expect(executeStepTool(makeStep(tool), '{}', [], 'user-1')).rejects.toMatchObject({
        name: 'SopToolNotImplementedError',
        statusCode: 501,
        code: 'NOT_IMPLEMENTED',
        tool,
      });
      await expect(executeStepTool(makeStep(tool), '{}', [], 'user-1')).rejects.toBeInstanceOf(
        SopToolNotImplementedError,
      );
    },
  );

  it('returns awaiting_user for manual step', async () => {
    const out = await executeStepTool(makeStep('manual'), '{}', [], 'user-1');
    expect(out).toEqual({
      status: 'awaiting_user',
      message: 'Manual step — operator action required',
    });
  });

  it('executes ai-script using BYOK OpenRouter credential', async () => {
    mockGetUserCredential.mockResolvedValue('sk-or-test');
    mockResilientChatCompletion.mockResolvedValue('Hello affiliate world');

    const out = await executeStepTool(makeStep('ai-script'), '{}', [], 'user-1');
    expect(out).toEqual({
      script: 'Hello affiliate world',
      word_count: 3,
      stub: false,
    });
  });
});
