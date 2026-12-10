import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { SopStepDef } from './types';

interface PromptOptimizationRow {
  step_index: number;
  suggested_prompt: string;
}

function buildAppliedPromptsMap(rows: PromptOptimizationRow[]): Map<number, string> {
  const appliedPrompts = new Map<number, string>();
  for (const row of rows) {
    if (!appliedPrompts.has(row.step_index)) {
      appliedPrompts.set(row.step_index, row.suggested_prompt);
    }
  }
  return appliedPrompts;
}

function mergeAppliedPrompts(
  sopTemplateId: string,
  sopSteps: SopStepDef[],
  appliedPrompts: Map<number, string>,
): SopStepDef[] {
  const updatedSteps = [...sopSteps];
  for (const [stepIndex, optimizedPrompt] of appliedPrompts.entries()) {
    const targetStep = updatedSteps[stepIndex];
    if (!targetStep) continue;
    updatedSteps[stepIndex] = {
      ...targetStep,
      config: {
        ...targetStep.config,
        prompt: optimizedPrompt,
      },
    };
    logger.info('[sopExecute] Applied optimized prompt for step', {
      sopTemplateId,
      stepIndex,
      prompt: optimizedPrompt.substring(0, 50) + '...',
    });
  }
  return updatedSteps;
}

export async function applyPromptOptimizations(
  sopTemplateId: string,
  sopSteps: SopStepDef[],
): Promise<SopStepDef[]> {
  try {
    const db = await getD1();
    if (!db) throw new Error('D1 database binding not available');
    const { results } = await db
      .prepare(
        `SELECT step_index, suggested_prompt FROM prompt_optimization_log
         WHERE sop_id = ? AND applied = 1
         ORDER BY created_at DESC`,
      )
      .bind(sopTemplateId)
      .all<PromptOptimizationRow>();

    if (!results || results.length === 0) {
      return sopSteps;
    }

    const appliedPrompts = buildAppliedPromptsMap(results);
    return mergeAppliedPrompts(sopTemplateId, sopSteps, appliedPrompts);
  } catch (err) {
    logger.warn('[sopExecute] Failed to check or apply optimized prompts (non-fatal)', {
      sopTemplateId,
      error: err instanceof Error ? err.message : String(err),
    });
    return sopSteps;
  }
}
