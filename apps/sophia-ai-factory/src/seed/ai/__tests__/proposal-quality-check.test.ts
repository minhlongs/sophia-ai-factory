import { describe, it, expect } from 'vitest';
import type { GeneratedProposal } from '../proposal-generator';
import { checkProposalQuality, extractQualitySignals } from '../proposal-quality-check';

function buildStrongProposal(overrides: Partial<GeneratedProposal> = {}): GeneratedProposal {
  return {
    executiveSummary:
      '## Executive Summary\n**Key Outcome**: We will increase revenue by 35% in 6 months through automated affiliate video production and measurable conversion tracking across three high-intent channels.',
    problemStatement:
      '## Problem Statement\n- Manual production slows campaign launches by 14 days.\n- Lack of attribution visibility causes a 20% decrease in ROI across paid and organic affiliate funnels.',
    proposedSolution:
      '## Proposed Solution\n- Deploy BYOK video factory workflows with **automated policy checks**.\n- Deliver 30 short-form videos per week with full conversion attribution and revenue ledger reporting.',
    timeline:
      '### Delivery Timeline\n- Week 1-2: Onboarding and setup in 10 days.\n- Week 3-6: Full rollout over 2 months with weekly KPI reviews.',
    investment:
      '### Investment\n- Total program investment is $4,500 with projected 3x ROI within 90 days based on similar client results.',
    caseStudies:
      '### Case Study\nA similar client result achieved a 42% growth in affiliate revenue within 4 weeks.',
    nextSteps:
      'Schedule a kickoff call with our team within 5 days to lock in onboarding slots and get started immediately.',
    metadata: {
      tokenCount: 400,
      generationTimeMs: 1200,
      model: 'openai/gpt-4o-mini',
    },
    ...overrides,
  };
}

describe('checkProposalQuality', () => {
  it('passes a complete, coherent, well-formatted proposal with deadline CTA', () => {
    const proposal = buildStrongProposal();
    const result = checkProposalQuality(proposal, 500);

    expect(result.passed).toBe(true);
    expect(result.scores.completeness).toBe(100);
    expect(result.scores.coherence).toBe(85);
    expect(result.scores.specificity).toBe(90);
    expect(result.scores.actionability).toBe(95);
    expect(result.scores.professionalism).toBe(90);
    expect(result.overallScore).toBeGreaterThanOrEqual(80);
    expect(result.feedback).toEqual([]);
  });

  it('scores actionability as 85 when CTA is present without a deadline', () => {
    const proposal = buildStrongProposal({
      nextSteps:
        'Please schedule a kickoff meeting with our onboarding team so we can align on deliverables and get started right away.',
    });

    const result = checkProposalQuality(proposal, 500);

    expect(result.scores.actionability).toBe(85);
    expect(result.passed).toBe(true);
  });

  it('penalizes short/incomplete proposals, weak coherence, and missing CTA', () => {
    const weakProposal: GeneratedProposal = {
      executiveSummary: 'Too short summary.',
      problemStatement: 'Short problem.',
      proposedSolution: 'Short solution.',
      timeline: 'Soon.',
      investment: 'TBD',
      caseStudies: '',
      nextSteps: '',
      metadata: {
        tokenCount: 20,
        generationTimeMs: 100,
        model: 'openai/gpt-4o-mini',
      },
    };

    const result = checkProposalQuality(weakProposal);

    expect(result.passed).toBe(false);
    expect(result.scores.completeness).toBe(0);
    expect(result.scores.coherence).toBe(50);
    expect(result.scores.actionability).toBe(50);
    expect(result.feedback).toContain('Missing or too short: executiveSummary');
    expect(result.feedback).toContain('Some sections lack sufficient content for coherent flow');
    expect(result.feedback).toContain('Next steps lack clear call-to-action or deadline');
    expect(result.feedback.some((f) => f.startsWith('Proposal too short'))).toBe(true);
  });

  it('caps completeness at 60 when total length is below minLength despite complete sections', () => {
    const proposal = buildStrongProposal();
    const result = checkProposalQuality(proposal, 10_000);

    expect(result.scores.completeness).toBe(60);
    expect(result.feedback.some((f) => f.includes('minimum 10000'))).toBe(true);
  });

  it('re-exports extractQualitySignals accurately', () => {
    const signals = extractQualitySignals(buildStrongProposal());

    expect(signals.wordCount).toBeGreaterThan(50);
    expect(signals.sectionCount).toBe(7);
    expect(signals.hasCaseStudies).toBe(true);
    expect(signals.hasNumbers).toBe(true);
    expect(signals.hasCallToAction).toBe(true);
  });
});
