import { describe, it, expect } from 'vitest';
import { evaluateTierLimitRule } from '../tier-guard-evaluator';
import type { LimitType } from '../tier-guard';

describe('tier-guard-evaluator', () => {
  it('evaluates feature-gated limits (adminDashboard, apiAccess, earlyAccess) across tiers', () => {
    const basicAdmin = evaluateTierLimitRule('BASIC', 'adminDashboard', 5);
    expect(basicAdmin.requiredTier).toBe('ENTERPRISE');
    expect(basicAdmin.effectiveUsage).toBe(0);
    expect(basicAdmin.limit).toBe(0);

    const masterEarly = evaluateTierLimitRule('MASTER', 'earlyAccess', 0);
    expect(masterEarly.requiredTier).toBe('MASTER');
    expect(masterEarly.limit).toBe(Infinity);

    const entApi = evaluateTierLimitRule('ENTERPRISE', 'apiAccess', 0);
    expect(entApi.requiredTier).toBe('ENTERPRISE');
  });

  it('evaluates numeric and boolean limits and nextUpgradeTier for BASIC vs PREMIUM', () => {
    const basicYt = evaluateTierLimitRule('BASIC', 'youtubeChannels', 1);
    expect(basicYt.requiredTier).toBe('PREMIUM');
    expect(basicYt.effectiveUsage).toBe(0);

    const premYt = evaluateTierLimitRule('PREMIUM', 'youtubeChannels', 1);
    expect(premYt.requiredTier).toBe('ENTERPRISE');

    const templates = evaluateTierLimitRule('BASIC', 'videoTemplates', 3);
    expect(templates.effectiveUsage).toBe(3);
    expect(templates.requiredTier).toBe('PREMIUM');

    const autoBasic = evaluateTierLimitRule('BASIC', 'automationScripts', 0);
    expect(autoBasic.requiredTier).toBe('PREMIUM');

    const autoPrem = evaluateTierLimitRule('PREMIUM', 'automationScripts', 0);
    expect(autoPrem.limit).toBe(Infinity);

    const affBasic = evaluateTierLimitRule('BASIC', 'affiliateDashboard', 0);
    expect(affBasic.requiredTier).toBe('PREMIUM');

    const affPrem = evaluateTierLimitRule('PREMIUM', 'affiliateDashboard', 0);
    expect(affPrem.limit).toBe(Infinity);

    const training = evaluateTierLimitRule('BASIC', 'trainingSessions', 2);
    expect(training.requiredTier).toBe('ENTERPRISE');
    expect(training.effectiveUsage).toBe(0);
  });

  it('returns default fallback rule for unknown limitType', () => {
    const fallback = evaluateTierLimitRule('BASIC', 'unknownLimit' as LimitType, 7);
    expect(fallback).toEqual({
      limit: 0,
      requiredTier: 'PREMIUM',
      effectiveUsage: 7,
    });
  });
});
