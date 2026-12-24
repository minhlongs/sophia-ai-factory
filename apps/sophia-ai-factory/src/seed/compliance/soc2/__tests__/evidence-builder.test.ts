import { describe, it, expect, vi, beforeEach } from 'vitest';
import { evaluateSOC2Readiness } from '../evidence-builder';

const mockControls: Array<{
  id: string;
  title: string;
  category: string;
  probe: (tier: string) => boolean;
  externalEvidenceRequired?: string;
  evidenceMissing?: string;
}> = [];

vi.mock('../audit-log-collector', () => ({
  get SOC2_CONTROLS() {
    return mockControls;
  },
}));

describe('soc2 evidence-builder', () => {
  beforeEach(() => {
    mockControls.length = 0;
  });

  it('returns high score (>=90) recommendation when all controls pass without external evidence', () => {
    mockControls.push(
      { id: 'CC1.1', title: 'Control 1', category: 'security', probe: () => true },
      { id: 'CC1.2', title: 'Control 2', category: 'security', probe: () => true },
    );

    const res = evaluateSOC2Readiness('ENTERPRISE');
    expect(res.score).toBe(100);
    expect(res.passed).toBe(2);
    expect(res.failed).toBe(0);
    expect(res.recommendation).toContain('Proceed with external auditor engagement');
  });

  it('returns medium score (60-89) recommendation and marks externalEvidenceRequired as fail', () => {
    mockControls.push(
      { id: 'CC1.1', title: 'C1', category: 'security', probe: () => true },
      { id: 'CC1.2', title: 'C2', category: 'security', probe: () => true },
      {
        id: 'CC1.3',
        title: 'C3',
        category: 'security',
        probe: () => true,
        externalEvidenceRequired: 'Signed pen-test',
      },
    );

    const res = evaluateSOC2Readiness('PREMIUM');
    expect(res.score).toBe(67);
    expect(res.passed).toBe(2);
    expect(res.failed).toBe(1);
    expect(res.findings[2]).toMatchObject({
      status: 'fail',
      note: 'External evidence required for CC1.3',
      evidenceMissing: 'Signed pen-test',
    });
    expect(res.recommendation).toContain('Address remaining failed controls');
  });

  it('returns low score (<60) recommendation when probes fail or throw', () => {
    mockControls.push(
      {
        id: 'CC6.2',
        title: 'MFA',
        category: 'security',
        probe: () => false,
        evidenceMissing: 'Enable MFA',
      },
      {
        id: 'CC6.6',
        title: 'Audit',
        category: 'security',
        probe: () => {
          throw new Error('probe error');
        },
        evidenceMissing: 'Add triggers',
      },
    );

    const res = evaluateSOC2Readiness('BASIC');
    expect(res.score).toBe(0);
    expect(res.failed).toBe(2);
    expect(res.findings[0].note).toBe('Implementation probe failed for CC6.2');
    expect(res.findings[1].status).toBe('fail');
    expect(res.recommendation).toContain('Remediate failed controls before external audit');
  });

  it('handles empty controls list with score 0', () => {
    const res = evaluateSOC2Readiness('BASIC');
    expect(res.score).toBe(0);
    expect(res.totalControls).toBe(0);
  });
});
