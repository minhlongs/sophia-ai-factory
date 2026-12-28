/**
 * Honest FinOps Cost-Receipt Settlement & Idempotent Spend Ledger
 *
 * Clean-room MIT port adapted from:
 * - mrgoonie/multix-cli@c3048e48 (v1.45.0, MIT License), `src/budget/cost-receipt.ts`
 *
 * Invariants:
 * 1. Missing or uncertain costs remain `settledCents: null` — NEVER coerced to `0`.
 * 2. Logical `operationId` counts spend ONCE per operation across `1 submit` (`charge`)
 *    + `N status polls` (`observation`).
 * 3. Pre-work `4xx` provider refusals record `actualSource: 'refused'` with `0` cents charged.
 * 4. Uncertain remote states track `uncertainSpentCents` separately from `cumulativeSpentCents`.
 *
 * Layer: seed (foundational primitive — zero tree/forest/land imports)
 * @module seed/config/cost-receipt
 */

export const ZAI_COST_RECEIPT_SCHEMA = 'zai.cost_receipt.v1' as const;

export type ZaiCostStatus = 'settled' | 'computed' | 'uncertain' | 'unknown';
export type ZaiCostRole = 'charge' | 'observation' | 'none';
export type ZaiCostActualSource = 'catalog_rate' | 'settled_provider' | 'refused' | 'unknown';

export interface ZaiCostReceipt {
  readonly schema: typeof ZAI_COST_RECEIPT_SCHEMA;
  readonly operationId: string;
  readonly role: ZaiCostRole;
  readonly status: ZaiCostStatus;
  readonly actualSource: ZaiCostActualSource;
  readonly estimatedCents: number | null;
  readonly settledCents: number | null;
  readonly modelId?: string;
  readonly note?: string;
  readonly recordedAt: string;
}

export interface BuildZaiCostReceiptInput {
  readonly operationId: string;
  readonly role: ZaiCostRole;
  readonly status: ZaiCostStatus;
  readonly actualSource: ZaiCostActualSource;
  readonly estimatedCents?: number | null;
  readonly settledCents?: number | null;
  readonly modelId?: string;
  readonly note?: string;
  readonly recordedAt?: string;
}

export interface ZaiIdempotentSpendLedger {
  readonly chargedOpIds: readonly string[];
  readonly uncertainOpIds: readonly string[];
  readonly uncertainOpCents?: Readonly<Record<string, number>>;
  readonly cumulativeSpentCents: number;
  readonly uncertainSpentCents: number;
  readonly receipts: readonly ZaiCostReceipt[];
}

export interface ApplySpendOperationResult {
  readonly ledger: ZaiIdempotentSpendLedger;
  readonly applied: boolean;
  readonly deltaCents: number;
  readonly uncertainDeltaCents: number;
}

function normalizeNonNegativeInt(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

/**
 * Builds an auditable `zai.cost_receipt.v1` record.
 * Guarantees `settledCents` stays `null` whenever `status` is `'uncertain'` or `'unknown'`.
 */
export function buildZaiCostReceipt(input: BuildZaiCostReceiptInput): ZaiCostReceipt {
  const operationId = input.operationId.trim() || `op_${Date.now()}`;
  const estimatedCents = normalizeNonNegativeInt(input.estimatedCents);
  let settledCents: number | null;

  if (input.status === 'uncertain' || input.status === 'unknown') {
    settledCents = null;
  } else if (
    input.actualSource === 'refused' ||
    input.role === 'observation' ||
    input.role === 'none'
  ) {
    settledCents = 0;
  } else {
    const explicitSettled = normalizeNonNegativeInt(input.settledCents);
    settledCents = explicitSettled !== null ? explicitSettled : estimatedCents;
  }

  return {
    schema: ZAI_COST_RECEIPT_SCHEMA,
    operationId,
    role: input.role,
    status: input.status,
    actualSource: input.actualSource,
    estimatedCents,
    settledCents,
    ...(input.modelId ? { modelId: input.modelId } : {}),
    ...(input.note ? { note: input.note } : {}),
    recordedAt: input.recordedAt ?? new Date().toISOString(),
  };
}

export function createEmptySpendLedger(): ZaiIdempotentSpendLedger {
  return {
    chargedOpIds: [],
    uncertainOpIds: [],
    uncertainOpCents: {},
    cumulativeSpentCents: 0,
    uncertainSpentCents: 0,
    receipts: [],
  };
}

/**
 * Applies a cost receipt to an immutable spend ledger with idempotent `operationId` deduplication.
 * - `role: 'observation'` and `role: 'none'` (or `actualSource: 'refused'`) add 0 cents.
 * - `role: 'charge'` with `status: 'settled' | 'computed'` adds `settledCents` at most once per `operationId`
 *   and reconciles any prior uncertain exposure for that same `operationId`.
 * - `role: 'charge'` with `status: 'uncertain' | 'unknown'` tracks `estimatedCents` under
 *   `uncertainSpentCents` (at most once per `operationId`) without mutating `cumulativeSpentCents`.
 */
export function applyIdempotentSpendOperation(
  ledger: ZaiIdempotentSpendLedger,
  receipt: ZaiCostReceipt,
): ApplySpendOperationResult {
  const nextReceipts = [...ledger.receipts, receipt];
  const prevUncertainMap = ledger.uncertainOpCents ?? {};

  if (receipt.role === 'observation' || receipt.role === 'none' || receipt.actualSource === 'refused') {
    return {
      ledger: { ...ledger, receipts: nextReceipts },
      applied: false,
      deltaCents: 0,
      uncertainDeltaCents: 0,
    };
  }

  if (receipt.status === 'uncertain' || receipt.status === 'unknown') {
    if (
      ledger.chargedOpIds.includes(receipt.operationId) ||
      ledger.uncertainOpIds.includes(receipt.operationId)
    ) {
      return {
        ledger: { ...ledger, receipts: nextReceipts },
        applied: false,
        deltaCents: 0,
        uncertainDeltaCents: 0,
      };
    }
    const uncertainDelta = receipt.estimatedCents ?? 0;
    return {
      ledger: {
        ...ledger,
        uncertainOpIds: [...ledger.uncertainOpIds, receipt.operationId],
        uncertainOpCents: { ...prevUncertainMap, [receipt.operationId]: uncertainDelta },
        uncertainSpentCents: ledger.uncertainSpentCents + uncertainDelta,
        receipts: nextReceipts,
      },
      applied: true,
      deltaCents: 0,
      uncertainDeltaCents: uncertainDelta,
    };
  }

  if (ledger.chargedOpIds.includes(receipt.operationId)) {
    return {
      ledger: { ...ledger, receipts: nextReceipts },
      applied: false,
      deltaCents: 0,
      uncertainDeltaCents: 0,
    };
  }

  const deltaCents = receipt.settledCents ?? 0;
  const wasUncertain = ledger.uncertainOpIds.includes(receipt.operationId);
  const releasedUncertain = wasUncertain ? (prevUncertainMap[receipt.operationId] ?? 0) : 0;
  const nextUncertainOpIds = wasUncertain
    ? ledger.uncertainOpIds.filter((id) => id !== receipt.operationId)
    : ledger.uncertainOpIds;
  const nextUncertainMap = { ...prevUncertainMap };
  if (wasUncertain) delete nextUncertainMap[receipt.operationId];

  return {
    ledger: {
      ...ledger,
      chargedOpIds: [...ledger.chargedOpIds, receipt.operationId],
      uncertainOpIds: nextUncertainOpIds,
      uncertainOpCents: nextUncertainMap,
      cumulativeSpentCents: ledger.cumulativeSpentCents + deltaCents,
      uncertainSpentCents: Math.max(0, ledger.uncertainSpentCents - releasedUncertain),
      receipts: nextReceipts,
    },
    applied: true,
    deltaCents,
    uncertainDeltaCents: -releasedUncertain,
  };
}
