import type { Tier } from '@/seed/types';
import type { SOC2Finding, SOC2ReadinessResult } from './types';
import { SOC2_CONTROLS } from './audit-log-collector';

function evaluateSingleControl(
  ctrl: (typeof SOC2_CONTROLS)[number],
  tier: Tier,
): SOC2Finding {
  let implementationPass: boolean;
  try {
    implementationPass = ctrl.probe(tier);
  } catch {
    implementationPass = false;
  }

  if (implementationPass && !ctrl.externalEvidenceRequired) {
    return {
      controlId: ctrl.id,
      title: ctrl.title,
      category: ctrl.category,
      status: 'pass',
      note: undefined,
      evidenceMissing: undefined,
    };
  }

  const needsExternalEvidence = implementationPass && Boolean(ctrl.externalEvidenceRequired);
  return {
    controlId: ctrl.id,
    title: ctrl.title,
    category: ctrl.category,
    status: 'fail',
    note: needsExternalEvidence
      ? `External evidence required for ${ctrl.id}`
      : `Implementation probe failed for ${ctrl.id}`,
    evidenceMissing: needsExternalEvidence ? ctrl.externalEvidenceRequired : ctrl.evidenceMissing,
  };
}

function resolveSOC2Recommendation(score: number): string {
  if (score < 60) {
    return (
      'Remediate failed controls before external audit. ' +
      'Priority: CC6.6 (immutable audit triggers), CC6.2 (MFA), A1.1 (backup).'
    );
  }
  if (score < 90) {
    return (
      'Address remaining failed controls. Obtain signed-off risk assessment from third-party assessor. ' +
      'Complete DR drill cadence and quarterly access review.'
    );
  }
  return 'All SOC 2 Type I controls passing. Proceed with external auditor engagement.';
}

export function evaluateSOC2Readiness(tier: Tier): SOC2ReadinessResult {
  const findings = SOC2_CONTROLS.map((ctrl) => evaluateSingleControl(ctrl, tier));
  const applicable = findings.filter((f) => f.status !== 'not_applicable');
  const passed = applicable.filter((f) => f.status === 'pass').length;
  const failed = applicable.filter((f) => f.status === 'fail').length;
  const score = applicable.length > 0 ? Math.round((passed / applicable.length) * 100) : 0;

  return {
    tier,
    timestamp: new Date().toISOString(),
    totalControls: SOC2_CONTROLS.length,
    passed,
    failed,
    notApplicable: findings.length - applicable.length,
    score,
    findings,
    recommendation: resolveSOC2Recommendation(score),
  };
}
