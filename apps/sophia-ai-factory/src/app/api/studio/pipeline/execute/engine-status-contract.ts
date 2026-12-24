import type { EngineLiveTelemetry } from '@/seed/ui/live-pipeline-runner';

export type EngineResultStatus =
  | 'calculated'
  | 'internal'
  | 'insufficient_data'
  | 'external_dependency_required'
  | 'authorization_required'
  | 'fixture_only'
  | 'failed';

export type EngineDataProvenance =
  | 'customer_input'
  | 'live_d1'
  | 'demo_fixture'
  | 'internal_boundary'
  | 'external_webhook_required'
  | 'insufficient_live_telemetry';

export type EngineCustomerEligibility =
  | 'customer_ready'
  | 'internal_only'
  | 'requires_live_data'
  | 'requires_external_integration'
  | 'requires_customer_authorization';

export type PipelineTelemetrySource = 'live_d1' | 'customer_input' | 'default_sample';

export interface CanonicalEngineTelemetry extends EngineLiveTelemetry {
  readonly resultStatus: EngineResultStatus;
  readonly dataProvenance: EngineDataProvenance;
  readonly customerEligibility: EngineCustomerEligibility;
  readonly workflowCompleted: boolean;
}

export interface PipelineExecutionSummary {
  readonly totalEngines: number;
  readonly workflowCompletedCount: number;
  readonly calculatedCount: number;
  readonly nonCalculatingCount: number;
  readonly passedCount: number;
  readonly warningCount: number;
  readonly blockedCount: number;
  readonly byResultStatus: Readonly<Record<EngineResultStatus, number>>;
}

interface NonCalculatingClassification {
  readonly resultStatus: Exclude<EngineResultStatus, 'calculated' | 'failed'>;
  readonly dataProvenance: EngineDataProvenance;
  readonly customerEligibility: EngineCustomerEligibility;
}

/**
 * Canonical classification of the 24 calculating evaluators.
 * Every engine in this set executes deterministic logic on pipeline input.
 */
export const CALCULATING_ENGINE_IDS = new Set<string>([
  'hook-beat-evaluator',
  'schema-aligned-repair',
  'policy-preflight-engine',
  'ftc-disclosure-injector',
  'youtube-preflight-validator',
  'landing-preflight-linter',
  'broll-scene-matcher',
  'frame1-hook-scorer',
  'timeline-isolated-srt',
  'kinetic-captions',
  'audio-loudness-normalizer',
  'webcodecs-timeline-spec',
  'carousel-svg-builder',
  'subid-watermark-encoder',
  'geo-failover-router',
  'content-atomizer',
  'autogeo-citation-rules',
  'optimal-publish-window',
  'account-warmup-fsm',
  'creator-cadence-engine',
  'cohort-ltv-forecaster',
  'integer-cent-waterfall',
  'cross-border-payout-tax',
  'affiliate-payout-reconciler',
]);

const FINANCIAL_ENGINE_IDS = new Set<string>([
  'integer-cent-waterfall',
  'cross-border-payout-tax',
  'affiliate-payout-reconciler',
]);

/**
 * Canonical classification of the 15 non-calculating engines.
 * These MUST NOT report state: 'passed' because they do not perform their
 * intended customer calculation during a stateless preview/pipeline call.
 */
export const NON_CALCULATING_ENGINE_CLASSIFICATIONS: Readonly<
  Record<string, NonCalculatingClassification>
> = {
  // 7 internal boundary / vault / server-side engines
  'byok-fallback-router': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'creator-va-rbac': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'byok-key-rotation': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'bot-user-agent-filter': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'asn-click-fraud-shield': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'capi-webhook-verifier': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },
  'verified-media-kit': {
    resultStatus: 'internal',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
  },

  // 3 insufficient-data engines (require live D1 click/conversion records)
  'cookieless-attribution': {
    resultStatus: 'insufficient_data',
    dataProvenance: 'insufficient_live_telemetry',
    customerEligibility: 'requires_live_data',
  },
  'thompson-bandit-engine': {
    resultStatus: 'insufficient_data',
    dataProvenance: 'insufficient_live_telemetry',
    customerEligibility: 'requires_live_data',
  },
  'epc-anomaly-detector': {
    resultStatus: 'insufficient_data',
    dataProvenance: 'insufficient_live_telemetry',
    customerEligibility: 'requires_live_data',
  },

  // 3 external-dependency engines (require live webhook / affiliate snapshots)
  'comment-to-dm-fsm': {
    resultStatus: 'external_dependency_required',
    dataProvenance: 'external_webhook_required',
    customerEligibility: 'requires_external_integration',
  },
  'concierge-funnel-fsm': {
    resultStatus: 'external_dependency_required',
    dataProvenance: 'external_webhook_required',
    customerEligibility: 'requires_external_integration',
  },
  'offer-drift-detector': {
    resultStatus: 'external_dependency_required',
    dataProvenance: 'external_webhook_required',
    customerEligibility: 'requires_external_integration',
  },

  // 2 authorization-required engines (require explicit customer approval/data)
  'comment-pain-point-miner': {
    resultStatus: 'authorization_required',
    dataProvenance: 'external_webhook_required',
    customerEligibility: 'requires_customer_authorization',
  },
  'delayed-comment-plug': {
    resultStatus: 'authorization_required',
    dataProvenance: 'external_webhook_required',
    customerEligibility: 'requires_customer_authorization',
  },
};

function resolveCalculatingDataProvenance(
  engineId: string,
  telemetrySource: PipelineTelemetrySource,
  isDemoMode: boolean,
): EngineDataProvenance {
  if (!FINANCIAL_ENGINE_IDS.has(engineId)) {
    return isDemoMode ? 'demo_fixture' : 'customer_input';
  }
  if (telemetrySource === 'live_d1') return 'live_d1';
  if (telemetrySource === 'customer_input') return 'customer_input';
  return 'demo_fixture';
}

export function normalizeEngineTelemetry(
  item: EngineLiveTelemetry,
  telemetrySource: PipelineTelemetrySource,
  isDemoMode: boolean,
): CanonicalEngineTelemetry {
  const nonCalc = NON_CALCULATING_ENGINE_CLASSIFICATIONS[item.engineId];
  if (nonCalc) {
    const isBlocked = item.state === 'blocked';
    return {
      ...item,
      // Never report 'passed' for an engine that did not perform its intended calculation
      state: isBlocked ? 'blocked' : 'warning',
      resultStatus: isBlocked ? 'failed' : nonCalc.resultStatus,
      dataProvenance: nonCalc.dataProvenance,
      customerEligibility: nonCalc.customerEligibility,
      workflowCompleted: !isBlocked,
    };
  }

  if (CALCULATING_ENGINE_IDS.has(item.engineId)) {
    const isFailed = item.state === 'blocked';
    return {
      ...item,
      resultStatus: isFailed ? 'failed' : 'calculated',
      dataProvenance: resolveCalculatingDataProvenance(item.engineId, telemetrySource, isDemoMode),
      customerEligibility: 'customer_ready',
      workflowCompleted: !isFailed,
    };
  }

  return {
    ...item,
    state: 'blocked',
    resultStatus: 'failed',
    dataProvenance: 'internal_boundary',
    customerEligibility: 'internal_only',
    workflowCompleted: false,
  };
}

export function buildPipelineExecutionSummary(
  results: readonly CanonicalEngineTelemetry[],
): PipelineExecutionSummary {
  const byResultStatus: Record<EngineResultStatus, number> = {
    calculated: 0,
    internal: 0,
    insufficient_data: 0,
    external_dependency_required: 0,
    authorization_required: 0,
    fixture_only: 0,
    failed: 0,
  };

  let workflowCompletedCount = 0;
  let passedCount = 0;
  let warningCount = 0;
  let blockedCount = 0;

  for (const item of results) {
    byResultStatus[item.resultStatus] += 1;
    if (item.workflowCompleted) workflowCompletedCount += 1;
    if (item.state === 'passed') passedCount += 1;
    else if (item.state === 'warning') warningCount += 1;
    else if (item.state === 'blocked') blockedCount += 1;
  }

  const calculatedCount = byResultStatus.calculated;
  const nonCalculatingCount =
    byResultStatus.internal +
    byResultStatus.insufficient_data +
    byResultStatus.external_dependency_required +
    byResultStatus.authorization_required +
    byResultStatus.fixture_only;

  return {
    totalEngines: results.length,
    workflowCompletedCount,
    calculatedCount,
    nonCalculatingCount,
    passedCount,
    warningCount,
    blockedCount,
    byResultStatus,
  };
}
