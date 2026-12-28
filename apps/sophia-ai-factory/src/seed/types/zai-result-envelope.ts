/**
 * Unified ZAi Agent Result Envelope & Deterministic Semantic Exit Codes
 *
 * Clean-room MIT port adapted from:
 * - mrgoonie/multix-cli@c3048e48 (v1.45.0, MIT License),
 *   `src/agent/result-envelope.ts` & `src/core/error-classify.ts`
 *
 * Preserves ZAi sacred Exit `7` (Human TTY Spend Approval Gate) while adding
 * deterministic exit codes `2, 3, 4, 5, 6, 130` and machine-actionable `next: string[]`
 * recovery commands.
 *
 * Layer: seed (foundational types — zero tree/forest/land imports)
 * @module seed/types/zai-result-envelope
 */

import type { ZaiCostReceipt } from '@/seed/config/cost-receipt';

export const ZAI_RESULT_ENVELOPE_SCHEMA = 'zai.result.v1' as const;

export const ZAI_EXIT_CODES = {
  OK: 0,
  INTERNAL_ERROR: 1,
  USAGE_OR_BUDGET_REFUSED: 2,
  CONFIG_OR_KEY_MISSING: 3,
  TRANSIENT_RETRYABLE: 4,
  PROVIDER_REJECTED_DO_NOT_RETRY: 5,
  IN_FLIGHT_RESUME_ONLY: 6,
  EXIT_7_HUMAN_SPEND_GATE: 7,
  SIGINT_INTERRUPTED: 130,
} as const;

export type ZaiExitCode = (typeof ZAI_EXIT_CODES)[keyof typeof ZAI_EXIT_CODES];

export type ZaiErrorCategory =
  | 'ok'
  | 'internal'
  | 'usage_or_budget'
  | 'config_or_auth'
  | 'transient_retryable'
  | 'provider_rejected'
  | 'in_flight_resume_only'
  | 'human_spend_gate'
  | 'interrupted';

export interface ZaiResultEnvelope<T = unknown> {
  readonly schema: typeof ZAI_RESULT_ENVELOPE_SCHEMA;
  readonly ok: boolean;
  readonly exitCode: ZaiExitCode;
  readonly code?: string;
  readonly category?: ZaiErrorCategory;
  readonly retryable?: boolean;
  readonly retryAfterSec?: number;
  readonly data?: T;
  readonly message?: string;
  readonly costReceipt?: ZaiCostReceipt;
  readonly next: readonly string[];
}

export interface ClassifyZaiErrorInput {
  readonly code?: string;
  readonly statusCode?: number;
  readonly outcomeUncertain?: boolean;
  readonly retryAfterSec?: number;
  readonly runId?: string;
}

export interface ClassifiedZaiError {
  readonly exitCode: ZaiExitCode;
  readonly category: ZaiErrorCategory;
  readonly retryable: boolean;
  readonly retryAfterSec?: number;
  readonly next: string[];
}

function buildResumeCommand(runId?: string): string {
  const cleanId = runId?.trim();
  return cleanId ? `zai atoz resume --run-id ${cleanId} --json` : 'zai atoz resume --json';
}

/**
 * Deterministically maps an error code / HTTP status / remote uncertainty flag
 * to a semantic ZAi CLI exit code and actionable `next` commands.
 */
export function classifyZaiErrorToExitAndNext(input: ClassifyZaiErrorInput): ClassifiedZaiError {
  const code = (input.code ?? '').trim().toUpperCase();
  const status = input.statusCode;

  if (code === 'SIGINT' || code === 'SIGINT_INTERRUPTED' || code === 'INTERRUPTED') {
    return {
      exitCode: ZAI_EXIT_CODES.SIGINT_INTERRUPTED,
      category: 'interrupted',
      retryable: false,
      next: [buildResumeCommand(input.runId)],
    };
  }

  if (
    code === 'RE_SPEND_APPROVAL_REQUIRED' ||
    code === 'SPEND_APPROVAL_REQUIRED' ||
    code.startsWith('EXIT_7_')
  ) {
    const cleanId = input.runId?.trim();
    return {
      exitCode: ZAI_EXIT_CODES.EXIT_7_HUMAN_SPEND_GATE,
      category: 'human_spend_gate',
      retryable: false,
      next: [cleanId ? `zai atoz approve --run-id ${cleanId}` : 'zai atoz approve'],
    };
  }

  if (
    input.outcomeUncertain === true ||
    code === 'UNKNOWN_REMOTE_STATE' ||
    code === 'FAL_POLL_TIMEOUT' ||
    code === 'VIRAL_PACK_PENDING' ||
    code.startsWith('IN_FLIGHT_')
  ) {
    return {
      exitCode: ZAI_EXIT_CODES.IN_FLIGHT_RESUME_ONLY,
      category: 'in_flight_resume_only',
      retryable: false,
      next: [buildResumeCommand(input.runId)],
    };
  }

  if (
    code === 'CUMULATIVE_BUDGET_CAP_EXCEEDED' ||
    code === 'MAX_COST_EXCEEDED' ||
    code === 'BUDGET_CAP_EXCEEDED' ||
    code === 'INVALID_ARGS' ||
    code === 'USAGE_ERROR' ||
    code === 'INVALID_MODE'
  ) {
    return {
      exitCode: ZAI_EXIT_CODES.USAGE_OR_BUDGET_REFUSED,
      category: 'usage_or_budget',
      retryable: false,
      next: ['zai atoz estimate --dry-run --json'],
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    code === 'AUTH_FAILURE' ||
    code === 'MISSING_API_KEY' ||
    code === 'CONFIG_MISSING' ||
    code === 'KEY_MISSING' ||
    code === 'UNAUTHORIZED'
  ) {
    return {
      exitCode: ZAI_EXIT_CODES.CONFIG_OR_KEY_MISSING,
      category: 'config_or_auth',
      retryable: false,
      next: ['zai doctor --json'],
    };
  }

  if (
    status === 400 ||
    status === 422 ||
    code === 'HTTP_400' ||
    code === 'HTTP_422' ||
    code === 'PROVIDER_REJECTED' ||
    code === 'POLICY_REJECTED' ||
    code === 'INVALID_MEDIA_URL' ||
    code === 'INVALID_MODEL_ID' ||
    code === 'MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED' ||
    code === 'MUSE2_BIOMETRIC_CONSENT_REQUIRED'
  ) {
    return {
      exitCode: ZAI_EXIT_CODES.PROVIDER_REJECTED_DO_NOT_RETRY,
      category: 'provider_rejected',
      retryable: false,
      next: ['zai atoz estimate --dry-run --json'],
    };
  }

  if (
    status === 429 ||
    status === 503 ||
    code === 'HTTP_429' ||
    code === 'RATE_LIMIT' ||
    code === 'CIRCUIT_BREAKER_OPEN' ||
    code === 'NETWORK_ERROR' ||
    code.startsWith('TRANSIENT_')
  ) {
    const retryAfterSec =
      typeof input.retryAfterSec === 'number' && Number.isFinite(input.retryAfterSec) && input.retryAfterSec > 0
        ? Math.round(input.retryAfterSec)
        : undefined;
    return {
      exitCode: ZAI_EXIT_CODES.TRANSIENT_RETRYABLE,
      category: 'transient_retryable',
      retryable: true,
      ...(retryAfterSec !== undefined ? { retryAfterSec } : {}),
      next: ['zai doctor --json'],
    };
  }

  return {
    exitCode: ZAI_EXIT_CODES.INTERNAL_ERROR,
    category: 'internal',
    retryable: false,
    next: ['zai doctor --json'],
  };
}

export function buildZaiResultEnvelope<T>(params: {
  readonly ok: boolean;
  readonly exitCode: ZaiExitCode;
  readonly code?: string;
  readonly category?: ZaiErrorCategory;
  readonly retryable?: boolean;
  readonly retryAfterSec?: number;
  readonly data?: T;
  readonly message?: string;
  readonly costReceipt?: ZaiCostReceipt;
  readonly next?: readonly string[];
}): ZaiResultEnvelope<T> {
  return {
    schema: ZAI_RESULT_ENVELOPE_SCHEMA,
    ok: params.ok,
    exitCode: params.exitCode,
    ...(params.code ? { code: params.code } : {}),
    ...(params.category ? { category: params.category } : {}),
    ...(params.retryable !== undefined ? { retryable: params.retryable } : {}),
    ...(params.retryAfterSec !== undefined ? { retryAfterSec: params.retryAfterSec } : {}),
    ...(params.data !== undefined ? { data: params.data } : {}),
    ...(params.message ? { message: params.message } : {}),
    ...(params.costReceipt ? { costReceipt: params.costReceipt } : {}),
    next: params.next ? [...params.next] : [],
  };
}
