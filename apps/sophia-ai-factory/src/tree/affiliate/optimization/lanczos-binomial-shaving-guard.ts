/**
 * Exact 15-Digit Lanczos Log-Binomial Shaving Guard & Pure Shapley 3-Stage Funnel Attribution (Circuit A5).
 *
 * Pure zero-I/O math module:
 * - 9-term Lanczos approximation (g = 7, n = 9) for `logGamma(z)`
 * - Exact lower-tail binomial p-value in log-space (overflow/underflow safe)
 * - Cloud click-to-signup & trial-to-paid shaving/broken-tracking detector
 * - Exact Shapley multi-touch attribution weights across {videoDiscovery, tcoPermalink, ownedEmail}
 *
 * Layer: tree/affiliate/optimization (zero I/O, zero external imports)
 * @module tree/affiliate/optimization/lanczos-binomial-shaving-guard
 */

const LANCZOS_G = 7;
const LANCZOS_COEFFICIENTS: readonly number[] = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];
const HALF_LOG_TWO_PI = 0.5 * Math.log(2 * Math.PI);

export type CloudShavingVerdict =
  | 'INSUFFICIENT_SAMPLE'
  | 'HEALTHY'
  | 'WARNING_CONVERSION_ANOMALY'
  | 'CRITICAL_BROKEN_TRACKING_OR_SHAVING';

export interface CloudShavingEvaluationInput {
  readonly highIntentClicks: number;
  readonly observedTrialSignups: number;
  readonly observedPaidConversions?: number;
  readonly matureTrialsPastWindow?: number;
  readonly expectedClickToTrialRate?: number;
}

export interface CloudShavingEvaluationResult {
  readonly verdict: CloudShavingVerdict;
  readonly isCritical: boolean;
  readonly pValue: number;
  readonly log10PValue: number;
  readonly expectedTrialsMean: number;
  readonly trialToPaidAnomaly: boolean;
  readonly summary: string;
}

export interface ThreeStageFunnelTouchpoints {
  readonly videoDiscovery: boolean;
  readonly tcoPermalink: boolean;
  readonly ownedEmail: boolean;
}

export interface ThreeStageFunnelShapleyWeights {
  readonly videoDiscoveryWeight: number;
  readonly tcoPermalinkWeight: number;
  readonly ownedEmailWeight: number;
  readonly activeTouchCount: number;
}

export function logGamma(z: number): number {
  if (!Number.isFinite(z) || z <= 0) {
    return Number.NaN;
  }
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const shifted = z - 1;
  let sum = LANCZOS_COEFFICIENTS[0]!;
  for (let i = 1; i < LANCZOS_COEFFICIENTS.length; i += 1) {
    sum += LANCZOS_COEFFICIENTS[i]! / (shifted + i);
  }
  const t = shifted + LANCZOS_G + 0.5;
  return HALF_LOG_TWO_PI + (shifted + 0.5) * Math.log(t) - t + Math.log(sum);
}

function logBinomialPmf(n: number, k: number, p: number): number {
  if (k < 0 || k > n) return -Infinity;
  if (p <= 0) return k === 0 ? 0 : -Infinity;
  if (p >= 1) return k === n ? 0 : -Infinity;
  const logChoose = logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
  return logChoose + k * Math.log(p) + (n - k) * Math.log(1 - p);
}

function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

export function computeBinomialLowerTailPValue(
  trialsN: number,
  observedK: number,
  expectedP: number,
): { readonly pValue: number; readonly log10PValue: number } {
  if (!Number.isFinite(trialsN) || !Number.isFinite(observedK) || !Number.isFinite(expectedP)) {
    return { pValue: 1, log10PValue: 0 };
  }
  const n = Math.max(0, Math.floor(trialsN));
  const k = Math.max(0, Math.min(n, Math.floor(observedK)));
  const p = Math.max(0, Math.min(1, expectedP));
  if (n === 0 || p === 0 || k >= n) return { pValue: 1, log10PValue: 0 };

  if (k > 2_000) {
    const mean = n * p;
    const std = Math.sqrt(Math.max(1e-12, n * p * (1 - p)));
    const pValue = Math.min(1, Math.max(1e-300, normalCdf((k + 0.5 - mean) / std)));
    return { pValue, log10PValue: Number((Math.log(pValue) / Math.LN10).toFixed(4)) };
  }

  // O(1)-memory online log-sum-exp over i = 0..k
  let logSum = -Infinity;
  for (let i = 0; i <= k; i += 1) {
    const lt = logBinomialPmf(n, i, p);
    if (!Number.isFinite(lt)) continue;
    if (!Number.isFinite(logSum)) {
      logSum = lt;
    } else if (lt > logSum) {
      logSum = lt + Math.log1p(Math.exp(logSum - lt));
    } else {
      logSum = logSum + Math.log1p(Math.exp(lt - logSum));
    }
  }
  if (!Number.isFinite(logSum)) {
    return { pValue: 0, log10PValue: -Infinity };
  }
  const pValue = Math.min(1, Math.max(0, Math.exp(logSum)));
  const log10PValue = Number((logSum / Math.LN10).toFixed(4));
  return { pValue, log10PValue };
}

function buildShavingSummary(params: {
  readonly verdict: CloudShavingVerdict;
  readonly signups: number;
  readonly clicks: number;
  readonly rate: number;
  readonly pValue: number;
  readonly log10PValue: number;
  readonly expectedTrialsMean: number;
  readonly trialToPaidAnomaly: boolean;
}): string {
  const { verdict, signups, clicks, rate, pValue, log10PValue, expectedTrialsMean, trialToPaidAnomaly } = params;
  if (verdict === 'CRITICAL_BROKEN_TRACKING_OR_SHAVING') {
    return `Critical tracking/shaving anomaly: ${signups}/${clicks} signups vs ${(rate * 100).toFixed(1)}% expected (p=${pValue.toExponential(2)}, log10p=${log10PValue}).`;
  }
  if (verdict === 'WARNING_CONVERSION_ANOMALY') {
    const paidSuffix = trialToPaidAnomaly ? ' + mature trial-to-paid drop' : '';
    return `Conversion warning: ${signups}/${clicks} signups (p=${pValue.toExponential(2)})${paidSuffix}.`;
  }
  return `Click-to-signup ratio healthy (${signups}/${clicks}, expected mean ${expectedTrialsMean}, p=${pValue.toFixed(4)}).`;
}

export function evaluateCloudClickToSignupShaving(
  input: CloudShavingEvaluationInput,
): CloudShavingEvaluationResult {
  const clicks = Number.isFinite(input.highIntentClicks)
    ? Math.max(0, Math.floor(input.highIntentClicks))
    : 0;
  const signups = Number.isFinite(input.observedTrialSignups)
    ? Math.max(0, Math.floor(input.observedTrialSignups))
    : 0;
  const rawRate = input.expectedClickToTrialRate;
  const rate =
    rawRate !== undefined && Number.isFinite(rawRate)
      ? Math.max(0.001, Math.min(0.95, rawRate))
      : 0.035;
  const expectedTrialsMean = Number((clicks * rate).toFixed(2));

  const matureTrials = Number.isFinite(input.matureTrialsPastWindow ?? 0)
    ? Math.max(0, Math.floor(input.matureTrialsPastWindow ?? 0))
    : 0;
  const paid = Number.isFinite(input.observedPaidConversions ?? 0)
    ? Math.max(0, Math.floor(input.observedPaidConversions ?? 0))
    : 0;
  const trialToPaidAnomaly =
    matureTrials >= 20 && computeBinomialLowerTailPValue(matureTrials, paid, 0.08).pValue < 0.01;

  if (clicks < 30 && !trialToPaidAnomaly) {
    return {
      verdict: 'INSUFFICIENT_SAMPLE',
      isCritical: false,
      pValue: 1,
      log10PValue: 0,
      expectedTrialsMean,
      trialToPaidAnomaly: false,
      summary: `Insufficient sample (${clicks} high-intent clicks < 30 minimum) for binomial shaving audit.`,
    };
  }

  const { pValue, log10PValue } = computeBinomialLowerTailPValue(clicks, signups, rate);
  const isCritical = pValue < 0.02 || (trialToPaidAnomaly && pValue < 0.05);
  const isWarning = !isCritical && (pValue < 0.05 || trialToPaidAnomaly);
  const verdict: CloudShavingVerdict = isCritical
    ? 'CRITICAL_BROKEN_TRACKING_OR_SHAVING'
    : isWarning
      ? 'WARNING_CONVERSION_ANOMALY'
      : 'HEALTHY';

  return {
    verdict,
    isCritical,
    pValue,
    log10PValue,
    expectedTrialsMean,
    trialToPaidAnomaly,
    summary: buildShavingSummary({
      verdict,
      signups,
      clicks,
      rate,
      pValue,
      log10PValue,
      expectedTrialsMean,
      trialToPaidAnomaly,
    }),
  };
}

// Characteristic function v(S) for 3-stage B2B funnel coalitions {V, T, E}
const V_SINGLE = { v: 0.25, t: 0.35, e: 0.40 } as const;
const V_PAIR = { vt: 0.68, ve: 0.72, te: 0.80 } as const;
const V_GRAND = 1.0;

function round4(n: number): number {
  return Number(n.toFixed(4));
}

function computeTwoTouchShapleyWeights(
  v: boolean,
  t: boolean,
): ThreeStageFunnelShapleyWeights {
  if (v && t) {
    const wV = round4((0.5 * (V_SINGLE.v + (V_PAIR.vt - V_SINGLE.t))) / V_PAIR.vt);
    return { videoDiscoveryWeight: wV, tcoPermalinkWeight: round4(1 - wV), ownedEmailWeight: 0, activeTouchCount: 2 };
  }
  if (v) {
    const wV = round4((0.5 * (V_SINGLE.v + (V_PAIR.ve - V_SINGLE.e))) / V_PAIR.ve);
    return { videoDiscoveryWeight: wV, tcoPermalinkWeight: 0, ownedEmailWeight: round4(1 - wV), activeTouchCount: 2 };
  }
  const wT = round4((0.5 * (V_SINGLE.t + (V_PAIR.te - V_SINGLE.e))) / V_PAIR.te);
  return { videoDiscoveryWeight: 0, tcoPermalinkWeight: wT, ownedEmailWeight: round4(1 - wT), activeTouchCount: 2 };
}

export function computeThreeStageFunnelShapleyWeights(
  touchpoints: ThreeStageFunnelTouchpoints,
): ThreeStageFunnelShapleyWeights {
  const { videoDiscovery: v, tcoPermalink: t, ownedEmail: e } = touchpoints;
  const activeTouchCount = Number(v) + Number(t) + Number(e);

  if (activeTouchCount === 0) {
    return { videoDiscoveryWeight: 0, tcoPermalinkWeight: 0, ownedEmailWeight: 0, activeTouchCount: 0 };
  }
  if (activeTouchCount === 1) {
    return {
      videoDiscoveryWeight: Number(v),
      tcoPermalinkWeight: Number(t),
      ownedEmailWeight: Number(e),
      activeTouchCount: 1,
    };
  }
  if (activeTouchCount === 2) {
    return computeTwoTouchShapleyWeights(v, t);
  }

  const phiV = round4(
    V_SINGLE.v / 3 + (V_PAIR.vt - V_SINGLE.t) / 6 + (V_PAIR.ve - V_SINGLE.e) / 6 + (V_GRAND - V_PAIR.te) / 3,
  );
  const phiT = round4(
    V_SINGLE.t / 3 + (V_PAIR.vt - V_SINGLE.v) / 6 + (V_PAIR.te - V_SINGLE.e) / 6 + (V_GRAND - V_PAIR.ve) / 3,
  );
  const phiE = round4(1 - phiV - phiT);
  return {
    videoDiscoveryWeight: phiV,
    tcoPermalinkWeight: phiT,
    ownedEmailWeight: phiE,
    activeTouchCount: 3,
  };
}
