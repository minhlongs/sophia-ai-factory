/**
 * Sophia MCP Tool: `sophia_sync_master_347_policy_ledger`
 *
 * Bidirectional ZAi <-> Sophia policy-change history ledger sync for the
 * MASTER 347 audited SaaS catalog. Ingests `incomingEvents` and optional
 * `incomingOverlays` pushed from `zai sentinel reaudit-347 --sync-sophia`
 * (idempotent by `dedupeKey`) and returns the merged D1 `policyHistory`,
 * `liveOverlays`, and `lastSweepAtIso`.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/master-347-policy-sync-mcp-tool
 */

import { z } from 'zod';
import { getD1, type D1Database } from '@/seed/db/client';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  ZAI_MASTER_347_CATALOG,
  getHydratedMaster347Catalog,
  ingestExternalPolicyHistoryEvents,
  type ZaiMaster347LiveOverlay,
  type ZaiPolicyChangeHistoryEvent,
} from '@/tree/affiliate/zai-radar';
import type { McpToolCallContext, McpToolDescriptor } from './mcp-protocol-types';
import type { ToolExecutionResult } from './mcp-tool-handlers';

export const SYNC_MASTER_347_ACTIONS = ['pull', 'push', 'bidirectional'] as const;
export type SyncMaster347Action = (typeof SYNC_MASTER_347_ACTIONS)[number];

const SOURCE_SHEETS = ['firstpromoter_top100', 'rewardful_top100', 'inhouse_top147'] as const;
const DECISION_BANDS = ['PRIORITY', 'TEST', 'RESEARCH', 'REJECT'] as const;
const AUDIT_BUCKETS = [
  'PRIORITY',
  'TEST',
  'RESEARCH',
  'REJECT',
  'POLICY_BLOCKED',
  'MANUAL_SNAPSHOT',
  'UNREACHABLE',
] as const;
const DETECTED_BY_VALUES = [
  'initial_347_audit',
  'sophia_edge_cron',
  'master_manual_reaudit',
  'zai_cli_sentinel',
] as const;
const VERDICT_VALUES = [
  'terms_cut',
  'terms_upgraded',
  'network_switched',
  'decision_changed',
  'cookie_shortened',
  'hold_extended',
  'terms_drift',
] as const;

const SafeHttpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafePublicHttpsUrl, 'Must be a safe public https:// URL');

export const IncomingPolicyHistoryEventSchema = z.object({
  id: z.string().trim().min(1).max(120),
  dedupeKey: z.string().trim().min(1).max(240),
  domain: z.string().trim().min(3).max(255),
  brandName: z.string().trim().min(1).max(160),
  sourceSheet: z.enum(SOURCE_SHEETS),
  detectedAtIso: z.string().trim().min(4).max(64),
  detectedBy: z.enum(DETECTED_BY_VALUES).default('zai_cli_sentinel'),
  verdict: z.enum(VERDICT_VALUES),
  isCritical: z.boolean(),
  previousDecision: z.enum(DECISION_BANDS).nullable().default(null),
  newDecision: z.enum(DECISION_BANDS),
  previousRatePct: z.number().min(0).max(100).nullable().default(null),
  newRatePct: z.number().min(0).max(100).nullable().default(null),
  previousCookieDays: z.number().int().min(0).max(3650).nullable().default(null),
  newCookieDays: z.number().int().min(0).max(3650).nullable().default(null),
  summaryVi: z.string().trim().min(1).max(600),
  summaryEn: z.string().trim().min(1).max(600),
  evidenceUrl: SafeHttpsUrlSchema,
  previousSha256: z.string().trim().max(128).nullable().default(null),
  currentSha256: z.string().trim().max(128).nullable().default(null),
});

export const IncomingLiveOverlaySchema = z.object({
  domain: z.string().trim().min(3).max(255),
  lastVerifiedAtIso: z.string().trim().min(4).max(64),
  commissionRatePct: z.number().min(0).max(100).nullable(),
  cookieDays: z.number().int().min(0).max(3650).nullable(),
  decision: z.enum(DECISION_BANDS),
  auditBucket: z.enum(AUDIT_BUCKETS),
  platform: z.string().trim().min(1).max(80),
  commissionSummary: z.string().trim().min(1).max(240),
  hasPolicyDrift: z.boolean(),
  driftSummary: z.string().trim().max(600).nullable(),
  evidenceUrl: SafeHttpsUrlSchema,
  evidenceSha256: z.string().trim().max(128).nullable(),
});

export const SyncMaster347PolicyLedgerInputSchema = z.object({
  action: z.enum(SYNC_MASTER_347_ACTIONS).default('bidirectional'),
  incomingEvents: z.array(IncomingPolicyHistoryEventSchema).max(200).optional(),
  incomingOverlays: z.array(IncomingLiveOverlaySchema).max(200).optional(),
  sinceIso: z.string().trim().min(4).max(64).optional(),
  limit: z.number().int().min(1).max(500).default(200),
});

export interface SyncMaster347PolicyLedgerResult {
  readonly action: SyncMaster347Action;
  readonly totalCatalogItems: number;
  readonly ingestedCount: number;
  readonly skippedDuplicates: number;
  readonly totalHistoryEvents: number;
  readonly lastSweepAtIso: string | null;
  readonly policyHistory: readonly ZaiPolicyChangeHistoryEvent[];
  readonly liveOverlays: Readonly<Record<string, ZaiMaster347LiveOverlay>>;
}

export interface SyncMaster347PolicyLedgerDeps {
  readonly getDb?: () => Promise<D1Database | null>;
}

export const SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR: McpToolDescriptor = {
  name: 'sophia_sync_master_347_policy_ledger',
  description:
    'Bidirectionally sync the MASTER 347 audited SaaS catalog policy-change history ledger and live overlays between ZAi CLI sentinel and Sophia Cloud D1.',
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
    riskLevel: 'mutating',
  },
  inputSchema: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: [...SYNC_MASTER_347_ACTIONS],
        default: 'bidirectional',
      },
      incomingEvents: {
        type: 'array',
        maxItems: 200,
        items: { type: 'object' },
      },
      incomingOverlays: {
        type: 'array',
        maxItems: 200,
        items: { type: 'object' },
      },
      sinceIso: { type: 'string' },
      limit: { type: 'integer', minimum: 1, maximum: 500, default: 200 },
    },
    additionalProperties: false,
  },
};

export async function executeSyncMaster347PolicyLedgerTool(
  rawArgs: unknown,
  context: McpToolCallContext,
  deps?: SyncMaster347PolicyLedgerDeps,
): Promise<ToolExecutionResult> {
  const ownerId = context.ownerId?.trim() ?? '';
  if (!ownerId) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: 'Authenticated ownerId is required to sync the MASTER 347 policy ledger.',
    };
  }

  const parsed = SyncMaster347PolicyLedgerInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message:
        parsed.error.issues[0]?.message ?? 'Invalid MASTER 347 policy ledger sync parameters',
    };
  }

  const { action, incomingEvents, incomingOverlays, sinceIso, limit } = parsed.data;
  const db = await (deps?.getDb ? deps.getDb() : getD1());

  let ingestedCount = 0;
  let skippedDuplicates = 0;

  if (
    (action === 'push' || action === 'bidirectional') &&
    ((incomingEvents && incomingEvents.length > 0) ||
      (incomingOverlays && incomingOverlays.length > 0))
  ) {
    const ingestRes = await ingestExternalPolicyHistoryEvents(
      db,
      incomingEvents ?? [],
      incomingOverlays,
    );
    ingestedCount = ingestRes.ingestedCount;
    skippedDuplicates = ingestRes.skippedDuplicates;
  }

  const hydrated = await getHydratedMaster347Catalog(db);
  const filteredHistory = sinceIso
    ? hydrated.policyHistory.filter((evt) => evt.detectedAtIso >= sinceIso)
    : hydrated.policyHistory;

  const result: SyncMaster347PolicyLedgerResult = {
    action,
    totalCatalogItems: ZAI_MASTER_347_CATALOG.length,
    ingestedCount,
    skippedDuplicates,
    totalHistoryEvents: hydrated.policyHistory.length,
    lastSweepAtIso: hydrated.lastSweepAtIso,
    policyHistory: filteredHistory.slice(0, limit),
    liveOverlays: hydrated.liveOverlays,
  };

  return {
    ok: true,
    data: result,
  };
}
